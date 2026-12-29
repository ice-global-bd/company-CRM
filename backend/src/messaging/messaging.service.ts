/**
 * WhatsApp, Messenger and Instagram, all through Meta's Graph API. Instagram
 * messages use the Messenger Platform with the linked Facebook Page's key.
 *
 * Meta posts every message to the webhook as it happens; this service saves it
 * (nothing is read back from Meta later) and sends staff replies. Only replies to
 * a person who wrote first are sent, inside the 24 hours Meta allows without a
 * paid template. Message templates are not supported yet.
 */
import { randomUUID } from "node:crypto";
import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { sha256 } from "../auth/crypto.js";
import { ENV, Env } from "../config/env.js";
import { maxFileBytes } from "../config/lists.js";
import { DB, Db, Executor } from "../database/db.js";
import {
  activities,
  contacts,
  conversations,
  documentLog,
  documents,
  documentVersions,
  events,
  leads,
  messages,
  notifications,
  users,
} from "../database/schema.js";
import { inspect } from "../documents/file-types.js";
import { STORAGE, Storage } from "../documents/storage.js";
import { AiService } from "../ai/ai.service.js";
import { Account, ChannelKind, ChannelsService } from "./channels.service.js";

export type MessagingChannel = ChannelKind;

// biome-ignore lint/suspicious/noExplicitAny: Meta's payloads are read defensively.
type Obj = Record<string, any>;

const channelName = {
  whatsapp: "WhatsApp",
  messenger: "Messenger",
  instagram: "Instagram",
} as const;
const windowMs = 24 * 60 * 60 * 1000;
/** Longest text each channel accepts in one message. */
const maxLength = {
  whatsapp: 4096,
  messenger: 2000,
  instagram: 1000,
} as const;
/** Instagram counts bytes, so Bangla text reaches its limit sooner. */
const tooLong = (channel: MessagingChannel, text: string) =>
  (channel === "instagram" ? Buffer.byteLength(text) : text.length) >
  maxLength[channel];

/** What staff see for the kinds of attachment that are not saved as files. */
const attachmentLabels: Record<string, string> = {
  audio: "Voice message",
  video: "Video",
  share: "Shared a post",
  story_mention: "Mentioned you in their story",
  ig_reel: "Shared a reel",
  reel: "Shared a reel",
  ephemeral: "Disappearing photo or video",
};

const asObject = (value: unknown): Obj =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Obj)
    : {};
const asList = (value: unknown): Obj[] =>
  Array.isArray(value) ? value.map(asObject) : [];

const clock = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));

const windowNote = (channel: MessagingChannel, lastAt: string) =>
  `${channelName[channel]}: replies are free until ${clock(
    new Date(Date.parse(lastAt) + windowMs).toISOString(),
  )} (24 hours after their last message).`;

/** Read from the start of the word list, so a message never moves backwards. */
const deliveryOrder = ["sending", "sent", "delivered", "read"];

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
};

interface Attachment {
  /** WhatsApp media id, or a Messenger or Instagram file address. */
  source: string;
  mime?: string;
  fileName?: string;
}

interface Inbound {
  channel: MessagingChannel;
  /** Our number or page the person wrote to. */
  account: Account;
  /** Phone number (digits only), or the id Meta gives them for this page or account. */
  ref: string;
  name?: string;
  externalId: string;
  at: string;
  text: string;
  attachments: Attachment[];
  /** Sent from the page or account itself, not from the CRM. */
  echo?: boolean;
}

class GraphError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number,
  ) {
    super(message);
  }
}

const PAGE_FIELDS =
  "?subscribed_fields=messages,messaging_postbacks,message_echoes,message_deliveries,message_reads";

@Injectable()
export class MessagingService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    @Inject(STORAGE) private readonly storage: Storage,
    private readonly channels: ChannelsService,
    private readonly ai: AiService,
  ) {}

  // --- What is switched on ----------------------------------------------------

  /** Receiving needs the app secret, so nobody can post a made-up message. */
  get receiving() {
    return Boolean(this.channels.appSecret);
  }

  /** For the Connections page. */
  async status(channel: MessagingChannel) {
    const active = (await this.channels.list()).filter(
      (a) => a.channel === channel && a.status === "Active",
    );
    const configured = this.receiving && active.length > 0;
    const [last] = await this.db
      .select()
      .from(events)
      .where(eq(events.source, channel))
      .orderBy(desc(events.at))
      .limit(1);
    const [failed] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(events)
      .where(and(eq(events.source, channel), eq(events.result, "Failed")));
    return {
      status: configured ? "Connected" : "Not configured",
      lastEventAt: last?.at,
      errors: failed?.n ?? 0,
    };
  }

  /**
   * Asks Meta whether the id and key work together, before they are saved.
   * Returns what Meta calls the number or page.
   */
  async check(channel: MessagingChannel, externalId: string, token: string) {
    try {
      const found = await this.graph(
        `${encodeURIComponent(externalId)}?fields=${
          {
            whatsapp: "display_phone_number,verified_name",
            messenger: "name",
            instagram: "username,name",
          }[channel]
        }`,
        token,
      );
      const display = (
        {
          whatsapp: [found.display_phone_number, found.verified_name],
          messenger: [found.name],
          instagram: [found.username && `@${found.username}`, found.name],
        }[channel] as unknown[]
      )
        .filter(Boolean)
        .join(", ");
      return display || externalId;
    } catch (error) {
      throw new BadRequestException(
        error instanceof GraphError
          ? `Meta did not accept this id and key: ${error.message}`
          : "Meta could not be checked. Try again.",
      );
    }
  }

  /**
   * Tells Meta to send this page's or number's messages to our app. Without it
   * the key works but no message ever arrives. Asking twice does no harm.
   */
  async subscribe(
    channel: MessagingChannel,
    externalId: string,
    token: string,
    businessAccountId?: string,
  ) {
    // WhatsApp subscribes the business account, not the single number.
    if (channel === "whatsapp" && !businessAccountId) return;
    const path = {
      whatsapp: `${businessAccountId}/subscribed_apps`,
      messenger: `${encodeURIComponent(externalId)}/subscribed_apps${PAGE_FIELDS}`,
      // The key is the linked Page's, so "me" is that Page. Same fields as
      // Messenger: Meta replaces the list, and both may share one Page.
      instagram: `me/subscribed_apps${PAGE_FIELDS}`,
    }[channel];
    try {
      const done = await this.graph(path, token, { method: "POST" });
      if (done.success === false) throw new GraphError("It gave no reason.", 0);
    } catch (error) {
      throw new BadRequestException(
        `The key is right, but Meta would not send messages to the CRM: ${
          error instanceof GraphError ? error.message : "try again."
        }`,
      );
    }
  }

  // --- Graph API --------------------------------------------------------------

  private async graph(path: string, token: string, init: RequestInit = {}) {
    const { graphUrl, graphVersion } = this.env.meta;
    const response = await fetch(`${graphUrl}/${graphVersion}/${path}`, {
      ...init,
      headers: {
        ...init.headers,
        authorization: `Bearer ${token}`,
        ...(init.body ? { "content-type": "application/json" } : {}),
      },
      signal: AbortSignal.timeout(20_000),
    }).catch(() => {
      throw new GraphError("Meta could not be reached.", 0);
    });
    const body = asObject(await response.json().catch(() => ({})));
    if (!response.ok) {
      const error = asObject(body.error);
      throw new GraphError(
        String(error.message ?? "Meta refused the request.").slice(0, 200),
        response.status,
        typeof error.code === "number" ? error.code : undefined,
      );
    }
    return body;
  }

  private async download(url: string, token?: string) {
    const parsed = new URL(url);
    // Meta serves files over https. Plain http is only for a local test server.
    if (
      parsed.protocol !== "https:" &&
      !this.env.meta.graphUrl.startsWith("http:")
    )
      throw new GraphError("The file address is not secure.", 0);
    const response = await fetch(parsed, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(30_000),
    }).catch(() => {
      throw new GraphError("The file could not be downloaded.", 0);
    });
    if (!response.ok)
      throw new GraphError("The file could not be downloaded.", response.status);
    const length = Number(response.headers.get("content-length") ?? 0);
    if (length > maxFileBytes) throw new GraphError("The file is too large.", 0);
    const data = Buffer.from(await response.arrayBuffer());
    if (data.length > maxFileBytes)
      throw new GraphError("The file is too large.", 0);
    return { data, mime: response.headers.get("content-type") ?? undefined };
  }

  // --- Receiving --------------------------------------------------------------

  /** Reads one webhook delivery. Every message is saved once, however often Meta repeats it. */
  async handle(payload: unknown) {
    const body = asObject(payload);
    const tally = { saved: 0, duplicates: 0, updates: 0 };
    const count = (result: "saved" | "duplicate") => {
      if (result === "saved") tally.saved++;
      else tally.duplicates++;
    };
    if (body.object === "whatsapp_business_account") {
      for (const entry of asList(body.entry))
        for (const change of asList(entry.changes)) {
          if (change.field !== "messages") continue;
          const value = asObject(change.value);
          const account = await this.channels.byExternal(
            "whatsapp",
            String(asObject(value.metadata).phone_number_id ?? ""),
          );
          // A number that is not ours, or is paused, is ignored.
          if (!account) continue;
          const names = new Map(
            asList(value.contacts).map((c) => [
              String(c.wa_id),
              asObject(c.profile).name as string | undefined,
            ]),
          );
          for (const message of asList(value.messages)) {
            const item = this.fromWhatsApp(message, names, account);
            if (item) count(await this.receive(item));
          }
          for (const status of asList(value.statuses)) {
            await this.whatsappStatus(status);
            tally.updates++;
          }
        }
    } else if (body.object === "page" || body.object === "instagram") {
      const channel = body.object === "page" ? "messenger" : "instagram";
      for (const entry of asList(body.entry)) {
        const account = await this.channels.byExternal(
          channel,
          String(entry.id ?? ""),
        );
        if (!account) continue;
        for (const event of asList(entry.messaging)) {
          const message = asObject(event.message);
          if (message.is_deleted === true) {
            await this.deleted(String(message.mid ?? ""));
            tally.updates++;
            continue;
          }
          const item = this.fromPage(event, account, channel);
          if (item) count(await this.receive(item));
          else if (event.delivery || event.read) {
            await this.pageStatus(event, account, channel);
            tally.updates++;
          }
        }
      }
    }
    return tally;
  }

  private fromWhatsApp(
    message: Obj,
    names: Map<string, string | undefined>,
    account: Account,
  ): Inbound | undefined {
    const ref = String(message.from ?? "").replace(/\D/g, "");
    if (!ref || !message.id || message.type === "reaction") return undefined;
    const type = String(message.type);
    const part = asObject(message[type]);
    const attachments: Attachment[] = [];
    let text = "";
    switch (type) {
      case "text":
        text = String(part.body ?? "");
        break;
      case "image":
        text = String(part.caption ?? "") || "[Photo]";
        if (part.id)
          attachments.push({ source: String(part.id), mime: part.mime_type });
        break;
      case "document":
        text = String(part.caption ?? "") || `[Document: ${part.filename ?? "file"}]`;
        if (part.id)
          attachments.push({
            source: String(part.id),
            mime: part.mime_type,
            fileName: part.filename,
          });
        break;
      case "audio":
        text = "[Voice message]";
        break;
      case "video":
        text = String(part.caption ?? "") || "[Video]";
        break;
      case "sticker":
        text = "[Sticker]";
        break;
      case "location":
        text = `[Location: ${part.latitude}, ${part.longitude}${part.name ? `, ${part.name}` : ""}]`;
        break;
      case "contacts":
        text = "[Shared a contact]";
        break;
      case "button":
        text = String(part.text ?? "") || "[Button reply]";
        break;
      case "interactive": {
        const reply = asObject(part.button_reply ?? part.list_reply);
        text = String(reply.title ?? "") || "[Selection]";
        break;
      }
      default:
        text = `[Message type not supported: ${type}]`;
    }
    const seconds = Number(message.timestamp);
    return {
      channel: "whatsapp",
      account,
      ref,
      name: names.get(ref),
      externalId: String(message.id),
      at: new Date(seconds > 0 ? seconds * 1000 : Date.now()).toISOString(),
      text: text.slice(0, 10_000),
      attachments,
    };
  }

  /** A Messenger or Instagram event; the two have the same shape. */
  private fromPage(
    event: Obj,
    account: Account,
    channel: "messenger" | "instagram",
  ): Inbound | undefined {
    const message = asObject(event.message);
    const postback = asObject(event.postback);
    const echo = message.is_echo === true;
    const ref = String(
      echo ? asObject(event.recipient).id : asObject(event.sender).id,
    );
    const id = message.mid ?? postback.mid;
    if (!ref || ref === "undefined" || !id) return undefined;
    const attachments: Attachment[] = [];
    let text = String(message.text ?? postback.title ?? "");
    for (const item of asList(message.attachments)) {
      const payload = asObject(item.payload);
      if (item.type === "location") {
        const point = asObject(payload.coordinates);
        text = `${text}\n[Location: ${point.lat}, ${point.long}]`.trim();
      } else if (payload.url && (item.type === "image" || item.type === "file"))
        attachments.push({ source: String(payload.url) });
      else if (!text)
        text = `[${attachmentLabels[String(item.type)] ?? "Attachment"}]`;
    }
    if (!text && message.is_unsupported) text = "[Message type not supported]";
    if (!text && attachments.length)
      text = attachments.length > 1 ? "[Files]" : "[File]";
    if (!text) return undefined;
    const at = Number(event.timestamp);
    return {
      channel,
      account,
      ref,
      externalId: String(id),
      at: new Date(at > 0 ? at : Date.now()).toISOString(),
      text: text.slice(0, 10_000),
      attachments,
      echo,
    };
  }

  /** The person's profile name, if Meta will tell us. Never stops a message being saved. */
  private async profileName(ref: string, account: Account) {
    const profile: Obj = await this.graph(
      `${encodeURIComponent(ref)}?fields=${account.channel === "instagram" ? "name,username" : "name"}`,
      this.channels.token(account),
    ).catch(() => ({}));
    if (typeof profile.name === "string" && profile.name) return profile.name;
    return typeof profile.username === "string"
      ? `@${profile.username}`
      : undefined;
  }

  private async fetchAttachment(item: Inbound, attachment: Attachment) {
    let url = attachment.source;
    let mime = attachment.mime;
    let token: string | undefined;
    if (item.channel === "whatsapp") {
      token = this.channels.token(item.account);
      const info = await this.graph(attachment.source, token);
      url = String(info.url ?? "");
      mime = String(info.mime_type ?? mime ?? "");
    }
    const file = await this.download(url, token);
    const data = file.data;
    // Messenger and Instagram only say what a file is when it is fetched.
    mime ||= file.mime;
    const fromName = attachment.fileName?.split(".").pop()?.toLowerCase();
    const extension =
      fromName && ["pdf", "png", "jpg", "jpeg", "docx"].includes(fromName)
        ? fromName
        : (extensions[mime?.split(";")[0]?.trim() ?? ""] ?? "bin");
    const fileName =
      attachment.fileName && fromName === extension
        ? attachment.fileName
        : `${channelName[item.channel].toLowerCase()}-${item.externalId.slice(-8)}.${extension}`;
    // Content is checked as for any upload: PDF, JPG, PNG and DOCX only.
    const found = inspect({
      originalname: Buffer.from(fileName, "utf8").toString("latin1"),
      buffer: data,
      size: data.length,
    });
    return { data, found };
  }

  async receive(item: Inbound): Promise<"saved" | "duplicate"> {
    const [seen] = await this.db
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.externalId, item.externalId));
    if (seen) return this.logEvent(item, "Duplicate ignored");
    if (item.echo && (await this.sentFromHere(item))) return "duplicate";

    // Files are fetched first: Meta's links expire within minutes.
    const files: {
      data: Buffer;
      found: ReturnType<typeof inspect>;
      id: string;
      key: string;
    }[] = [];
    const notes: string[] = [];
    for (const attachment of item.attachments) {
      try {
        const { data, found } = await this.fetchAttachment(item, attachment);
        const id = randomUUID();
        const key = `${id}/${randomUUID()}.${found.extension}`;
        await this.storage.put(key, data, found.mimeType);
        files.push({ data, found, id, key });
      } catch (error) {
        notes.push(
          error instanceof GraphError
            ? error.message
            : "Only PDF, JPG, PNG and DOCX files can be saved.",
        );
      }
    }
    const name =
      item.name ??
      (item.channel === "whatsapp"
        ? undefined
        : await this.profileName(item.ref, item.account));

    // Read before the transaction: the embedded database has one connection.
    const aiOn = await this.ai.isEnabled();
    let conversationId = "";
    const result = await this.db.transaction(async (db) => {
      const place = await this.place(db, item, name, aiOn);
      conversationId = place.conversation.id;
      const saved = [
        item.text,
        ...files.map((f) => `[Saved to Documents: ${f.found.fileName}]`),
        ...notes.map((n) => `[File not saved: ${n}]`),
      ].join("\n");
      const [row] = await db
        .insert(messages)
        .values({
          conversationId: place.conversation.id,
          author: item.echo ? "staff" : "visitor",
          authorName: item.echo
            ? `Sent from the ${channelName[item.channel]} page`
            : place.name,
          text: saved,
          at: item.at,
          delivery: item.echo ? "sent" : null,
          externalId: item.externalId,
        })
        .onConflictDoNothing()
        .returning({ id: messages.id });
      if (!row) return "duplicate" as const;

      for (const file of files) {
        await db.insert(documents).values({
          id: file.id,
          leadId: place.lead.id,
          clientId: place.lead.clientId,
          name: file.found.fileName,
          category: "Chat attachment",
          type: file.found.type,
          sizeKb: Math.max(1, Math.round(file.data.length / 1024)),
          uploadedBy: place.name,
          uploadedVia: channelName[item.channel],
        });
        await db.insert(documentVersions).values({
          documentId: file.id,
          n: 1,
          fileName: file.found.fileName,
          mimeType: file.found.mimeType,
          sizeKb: Math.max(1, Math.round(file.data.length / 1024)),
          storageKey: file.key,
          sha256: sha256(file.data),
          by: place.name,
        });
        await db.insert(documentLog).values({
          documentId: file.id,
          by: place.name,
          action: `Received on ${channelName[item.channel]}`,
        });
      }
      if (files.length)
        await this.activity(
          db,
          place.lead.id,
          channelName[item.channel],
          `Sent ${files.length} file${files.length > 1 ? "s" : ""}`,
        );

      const wasWaiting = place.conversation.needsReply;
      if (item.echo)
        await db
          .update(conversations)
          // A reply typed on the page itself is a person taking over.
          .set({ lastAt: item.at, needsReply: false, unread: 0, aiState: "paused" })
          .where(eq(conversations.id, place.conversation.id));
      else {
        await db
          .update(conversations)
          .set({
            unread: sql`${conversations.unread} + 1`,
            needsReply: true,
            lastAt: item.at,
            customerLastAt: item.at,
            windowNote: windowNote(item.channel, item.at),
          })
          .where(eq(conversations.id, place.conversation.id));
        await db
          .update(leads)
          .set({ lastActivityAt: item.at })
          .where(eq(leads.id, place.lead.id));
        if (!wasWaiting)
          await this.alert(
            db,
            `New ${channelName[item.channel]} message: ${item.account.name}`,
            item.account.memberIds,
          );
      }
      await db.insert(events).values({
        operation: `${channelName[item.channel]} message`,
        source: item.channel,
        result: "Processed",
        idempotencyRef: item.externalId,
        leadId: place.lead.id,
      });
      return "saved" as const;
    });
    // Customer messages only: the AI may answer, if every rule allows it.
    if (result === "saved" && !item.echo)
      this.ai.schedule(conversationId, (id) => this.deliver(id));
    return result;
  }

  private async logEvent(item: Inbound, result: string) {
    await this.db.insert(events).values({
      operation: `${channelName[item.channel]} message`,
      source: item.channel,
      result,
      idempotencyRef: item.externalId,
    });
    return "duplicate" as const;
  }

  /** A page echo of something the CRM just sent is not a new message. */
  private async sentFromHere(item: Inbound) {
    const [conversation] = await this.db
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.channel, item.channel),
          eq(conversations.accountId, item.account.id),
          eq(conversations.externalRef, item.ref),
        ),
      );
    if (!conversation) return false;
    const since = new Date(Date.parse(item.at) - 2 * 60_000).toISOString();
    const [match] = await this.db
      .select({ id: messages.id })
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, conversation.id),
          inArray(messages.author, ["staff", "ai"]),
          eq(messages.text, item.text),
          sql`${messages.at} >= ${since}`,
        ),
      )
      .limit(1);
    return Boolean(match);
  }

  /** Finds or starts the person, their lead and their conversation. */
  private async place(
    db: Executor,
    item: Inbound,
    profileName: string | undefined,
    aiOn: boolean,
  ) {
    let [conversation] = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.channel, item.channel),
          eq(conversations.accountId, item.account.id),
          eq(conversations.externalRef, item.ref),
        ),
      );
    let lead = conversation?.leadId
      ? (await db.select().from(leads).where(eq(leads.id, conversation.leadId)))[0]
      : undefined;
    if (!lead) lead = await this.matchLead(db, item);
    if (!lead) {
      const fullName =
        profileName ??
        (item.channel === "whatsapp"
          ? `+${item.ref}`
          : `${channelName[item.channel]} visitor`);
      const [contact] = await db
        .insert(contacts)
        .values({
          fullName,
          phone: item.channel === "whatsapp" ? `+${item.ref}` : undefined,
          channelIdentities: [
            {
              channel: item.channel,
              handle: item.ref,
              verified: item.channel === "whatsapp",
            },
          ],
        })
        .returning();
      [lead] = await db
        .insert(leads)
        .values({
          contactId: contact!.id,
          fullName,
          phone: contact!.phone,
          type: "general",
          source: item.channel,
        })
        .returning();
      await this.activity(
        db,
        lead!.id,
        channelName[item.channel],
        `Enquiry received on ${channelName[item.channel]}`,
      );
    }
    if (!conversation) {
      [conversation] = await db
        .insert(conversations)
        .values({
          leadId: lead!.id,
          name: lead!.fullName,
          channel: item.channel,
          accountId: item.account.id,
          externalRef: item.ref,
          lastAt: item.at,
          aiState: aiOn ? "active" : "paused",
        })
        .returning();
    } else if (!conversation.leadId) {
      await db
        .update(conversations)
        .set({ leadId: lead!.id })
        .where(eq(conversations.id, conversation.id));
    }
    return {
      conversation: conversation!,
      lead: lead!,
      name: lead!.fullName,
    };
  }

  private async matchLead(db: Executor, item: Inbound) {
    if (item.channel === "whatsapp") {
      const digits = item.ref.slice(-10);
      if (digits.length < 7) return undefined;
      const [row] = await db
        .select()
        .from(leads)
        .where(
          sql`right(regexp_replace(coalesce(${leads.phone}, ''), '[^0-9]', '', 'g'), 10) = ${digits}`,
        )
        .orderBy(desc(leads.createdAt))
        .limit(1);
      return row;
    }
    const [row] = await db
      .select({ lead: leads })
      .from(contacts)
      .innerJoin(leads, eq(leads.contactId, contacts.id))
      .where(
        sql`${contacts.channelIdentities} @> ${JSON.stringify([
          { channel: item.channel, handle: item.ref },
        ])}::jsonb`,
      )
      .orderBy(desc(leads.createdAt))
      .limit(1);
    return row?.lead;
  }

  private async activity(
    db: Executor,
    leadId: string,
    actor: string,
    text: string,
  ) {
    const at = new Date().toISOString();
    await db
      .insert(activities)
      .values({ leadId, kind: "integration", text, actor, at });
    await db.update(leads).set({ lastActivityAt: at }).where(eq(leads.id, leadId));
  }

  /**
   * Goes to the staff on that number or page, or to the owner and operations
   * if nobody is. Alerts carry no names or message text.
   */
  private async alert(db: Executor, title: string, memberIds: string[]) {
    const recipients = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.status, "Active"),
          memberIds.length
            ? inArray(users.id, memberIds)
            : inArray(users.role, ["owner", "ops"]),
        ),
      );
    if (recipients.length)
      await db.insert(notifications).values(
        recipients.map((r) => ({
          userId: r.id,
          title,
          href: "/inbox",
          priority: "Immediate",
        })),
      );
  }

  // --- Delivery reports -------------------------------------------------------

  private async setDelivery(externalId: string, next: string, reason?: string) {
    const [row] = await this.db
      .select()
      .from(messages)
      .where(eq(messages.externalId, externalId));
    if (row?.author !== "staff") return;
    const rank = (value: string | null) => deliveryOrder.indexOf(value ?? "");
    if (next !== "failed" && rank(next) <= rank(row.delivery)) return;
    await this.db
      .update(messages)
      .set({ delivery: next })
      .where(eq(messages.id, row.id));
    if (next === "failed")
      await this.db
        .update(conversations)
        .set({
          windowNote: `Not delivered: ${reason ?? "the channel could not deliver it."}`,
        })
        .where(eq(conversations.id, row.conversationId));
  }

  private async whatsappStatus(status: Obj) {
    const next = { sent: "sent", delivered: "delivered", read: "read", failed: "failed" }[
      String(status.status) as "sent"
    ];
    if (!status.id || !next) return;
    const reason = asObject(asList(status.errors)[0]);
    await this.setDelivery(
      String(status.id),
      next,
      reason.title ? String(reason.title).slice(0, 200) : undefined,
    );
  }

  /** The sender took a message back: its words are no longer shown. */
  private async deleted(externalId: string) {
    if (!externalId) return;
    await this.db
      .update(messages)
      .set({ text: "[Deleted by the sender]" })
      .where(
        and(
          eq(messages.externalId, externalId),
          eq(messages.author, "visitor"),
        ),
      );
  }

  private async pageStatus(
    event: Obj,
    account: Account,
    channel: "messenger" | "instagram",
  ) {
    const delivery = asObject(event.delivery);
    for (const id of Array.isArray(delivery.mids) ? delivery.mids : [])
      await this.setDelivery(String(id), "delivered");
    const read = asObject(event.read);
    let watermark = Number(read.watermark);
    // Instagram names the message that was read instead of a time.
    if (!watermark && read.mid) {
      const [seen] = await this.db
        .select({ at: messages.at })
        .from(messages)
        .where(eq(messages.externalId, String(read.mid)));
      watermark = seen ? Date.parse(seen.at) : 0;
    }
    const ref = String(asObject(event.sender).id);
    if (!watermark || !ref) return;
    const [conversation] = await this.db
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.channel, channel),
          eq(conversations.accountId, account.id),
          eq(conversations.externalRef, ref),
        ),
      );
    if (conversation)
      await this.db
        .update(messages)
        .set({ delivery: "read" })
        .where(
          and(
            eq(messages.conversationId, conversation.id),
            eq(messages.author, "staff"),
            inArray(messages.delivery, ["sent", "delivered"]),
            lte(messages.at, new Date(watermark).toISOString()),
          ),
        );
  }

  // --- Sending ----------------------------------------------------------------

  /** Sends a saved staff reply, then records what happened to it. */
  async deliver(messageId: string) {
    const [message] = await this.db
      .select()
      .from(messages)
      .where(eq(messages.id, messageId));
    if (!message) return;
    const [conversation] = await this.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, message.conversationId));
    if (!conversation?.externalRef) return;
    const channel = conversation.channel as MessagingChannel;
    const fail = async (reason: string, templateOnly = false) => {
      await this.db
        .update(messages)
        .set({ delivery: "failed" })
        .where(eq(messages.id, messageId));
      await this.db
        .update(conversations)
        .set({
          windowNote: templateOnly
            ? `Template only: ${reason}`
            : `Not delivered: ${reason}`,
        })
        .where(eq(conversations.id, conversation.id));
      await this.db.insert(events).values({
        operation: `${channelName[channel]} reply`,
        source: channel,
        result: "Failed",
        idempotencyRef: messageId,
        error: reason,
      });
    };

    const account = conversation.accountId
      ? await this.channels.get(conversation.accountId).catch(() => undefined)
      : undefined;
    if (account?.status !== "Active")
      return fail(
        "this number or page is paused. Ask the owner to turn it back on.",
      );
    const last = conversation.customerLastAt;
    if (!last || Date.now() - Date.parse(last) > windowMs)
      return fail(
        "the 24-hour reply window has closed, and message templates are not set up yet, so this reply was not sent.",
        true,
      );
    if (tooLong(channel, message.text))
      return fail(
        `${channelName[channel]} accepts up to ${maxLength[channel]} ${channel === "instagram" ? "bytes (fewer letters in Bangla)" : "characters"} in one message. Split the reply.`,
      );
    try {
      const token = this.channels.token(account);
      const sent =
        channel === "whatsapp"
          ? await this.graph(`${account.externalId}/messages`, token, {
              method: "POST",
              body: JSON.stringify({
                messaging_product: "whatsapp",
                to: conversation.externalRef,
                type: "text",
                text: { body: message.text },
              }),
            })
          : await this.graph("me/messages", token, {
              method: "POST",
              body: JSON.stringify({
                recipient: { id: conversation.externalRef },
                ...(channel === "messenger"
                  ? { messaging_type: "RESPONSE" }
                  : {}),
                message: { text: message.text },
              }),
            });
      const externalId = String(
        channel === "whatsapp"
          ? asObject(asList(sent.messages)[0]).id
          : sent.message_id,
      );
      await this.db
        .update(messages)
        .set({ delivery: "sent", externalId })
        .where(eq(messages.id, messageId));
      await this.db
        .update(conversations)
        .set(
          // An AI answer does not finish the job: a counsellor still follows up.
          message.author === "ai"
            ? { windowNote: windowNote(channel, last) }
            : { needsReply: false, unread: 0, windowNote: windowNote(channel, last) },
        )
        .where(eq(conversations.id, conversation.id));
    } catch (error) {
      if (!(error instanceof GraphError))
        return fail("something went wrong on the server. Try sending again.");
      if (error.code === 131047 || error.code === 10)
        return fail(
          "the 24-hour reply window has closed, and message templates are not set up yet, so this reply was not sent.",
          true,
        );
      if (error.code === 190 || error.status === 401)
        return fail(
          `Meta rejected the access key for ${account.name}. The owner needs to replace it under Configuration.`,
        );
      return fail(`Meta said: ${error.message}`);
    }
  }
}
