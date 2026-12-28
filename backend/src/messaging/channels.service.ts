/**
 * The company's WhatsApp numbers, Facebook pages and Instagram accounts, each
 * with its own access key and its own staff. Keys are encrypted with ENCRYPTION_KEY and never leave
 * the server.
 */
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, eq, inArray, sql } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import type { Principal } from "../auth/principal.js";
import { decrypt, encrypt } from "../auth/crypto.js";
import { ENV, Env } from "../config/env.js";
import { DB, Db, Executor } from "../database/db.js";
import { channelAccounts, settings, users } from "../database/schema.js";

export const channelKinds = ["whatsapp", "messenger", "instagram"] as const;
export type ChannelKind = (typeof channelKinds)[number];

const kindName: Record<ChannelKind, string> = {
  whatsapp: "WhatsApp number",
  messenger: "Facebook page",
  instagram: "Instagram account",
};
export type Account = typeof channelAccounts.$inferSelect;

/** Settings key for the Meta app values entered on the Configuration page. */
export const META_APP_KEY = "meta-app";

/** Roles that see and answer every conversation, on any number or page. */
export const seesAllChannels = (role: string) =>
  role === "owner" || role === "ops";

/** Roles that add numbers, change keys and decide who uses them. */
export const managesChannels = (role: string) =>
  role === "owner" || role === "sysadmin";

const hint = (token: string) => `••••${token.slice(-4)}`;

export function publicAccount(account: Account) {
  const { tokenEncrypted: _, ...rest } = account;
  return rest;
}

@Injectable()
export class ChannelsService {
  private meta: { appSecret?: string; verifyToken?: string } = {};

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly audit: AuditService,
  ) {}

  // --- The Meta app ----------------------------------------------------------

  /** Loads the values saved on the Configuration page. */
  async load() {
    const [row] = await this.db
      .select()
      .from(settings)
      .where(eq(settings.key, META_APP_KEY));
    const value = (row?.value ?? {}) as Record<string, string>;
    const open = (v?: string) =>
      v ? decrypt(v, this.env.encryptionKey) : undefined;
    this.meta = {
      appSecret: open(value.appSecret),
      verifyToken: open(value.verifyToken),
    };
  }

  get appSecret() {
    return this.env.meta.appSecret || this.meta.appSecret || "";
  }

  get verifyToken() {
    return this.env.meta.verifyToken || this.meta.verifyToken || "";
  }

  metaStatus() {
    const source = (fromEnv: string, saved?: string) =>
      fromEnv ? "server" : saved ? "saved" : "missing";
    return {
      appSecret: source(this.env.meta.appSecret, this.meta.appSecret),
      verifyToken: source(this.env.meta.verifyToken, this.meta.verifyToken),
      webhookPath: "/api/v1/webhooks/meta",
    };
  }

  async saveMeta(
    input: { appSecret?: string; verifyToken?: string },
    user: Principal,
  ) {
    const [row] = await this.db
      .select()
      .from(settings)
      .where(eq(settings.key, META_APP_KEY));
    const value = { ...((row?.value ?? {}) as Record<string, string>) };
    const changed: string[] = [];
    for (const key of ["appSecret", "verifyToken"] as const)
      if (input[key]) {
        value[key] = encrypt(input[key]!, this.env.encryptionKey);
        changed.push(key === "appSecret" ? "app secret" : "verify token");
      }
    if (!changed.length) throw new BadRequestException("Nothing to save.");
    await this.db.transaction(async (db) => {
      await db
        .insert(settings)
        .values({ key: META_APP_KEY, value, updatedBy: user.name })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value, updatedBy: user.name, updatedAt: new Date().toISOString() },
        });
      await this.audit.record(db, {
        actor: user.name,
        action: `Changed the Meta ${changed.join(" and ")}`,
        object: `settings/${META_APP_KEY}`,
        module: "settings",
        sensitive: true,
      });
    });
    await this.load();
    return this.metaStatus();
  }

  // --- Numbers and pages -----------------------------------------------------

  list() {
    return this.db
      .select()
      .from(channelAccounts)
      .orderBy(channelAccounts.channel, channelAccounts.name)
      .then((rows) => rows.map(publicAccount));
  }

  /** The numbers and pages this person works on. */
  async mine(user: Principal) {
    const rows = await this.db
      .select()
      .from(channelAccounts)
      .where(
        seesAllChannels(user.role)
          ? undefined
          : sql`${channelAccounts.memberIds} @> ${JSON.stringify([user.id])}::jsonb`,
      );
    return rows.map(({ id, channel, name, display, status }) => ({
      id,
      channel,
      name,
      display,
      status,
    }));
  }

  async get(id: string) {
    const [row] = await this.db
      .select()
      .from(channelAccounts)
      .where(eq(channelAccounts.id, id));
    if (!row) throw new NotFoundException("No such number or page.");
    return row;
  }

  /** The active number or page Meta is writing to, if it is one of ours. */
  async byExternal(channel: ChannelKind, externalId: string) {
    const [row] = await this.db
      .select()
      .from(channelAccounts)
      .where(
        and(
          eq(channelAccounts.channel, channel),
          eq(channelAccounts.externalId, externalId),
          eq(channelAccounts.status, "Active"),
        ),
      );
    return row;
  }

  token(account: Account) {
    return decrypt(account.tokenEncrypted, this.env.encryptionKey);
  }

  /** Only staff who exist, are active and may use the inbox. */
  private async checkMembers(db: Executor, ids: string[]) {
    const unique = [...new Set(ids)];
    if (!unique.length) return unique;
    const found = await db
      .select({ id: users.id, role: users.role, status: users.status })
      .from(users)
      .where(inArray(users.id, unique));
    const allowed = new Set(
      found
        .filter(
          (u) =>
            u.status === "Active" &&
            ["owner", "ops", "counsellor"].includes(u.role),
        )
        .map((u) => u.id),
    );
    const refused = unique.filter((id) => !allowed.has(id));
    if (refused.length)
      throw new BadRequestException(
        "Only active staff who use the Inbox can be given a number or page.",
      );
    return unique;
  }

  async create(
    input: {
      channel: ChannelKind;
      name: string;
      externalId: string;
      token: string;
      memberIds?: string[];
      display?: string;
    },
    user: Principal,
  ) {
    const externalId = input.externalId.trim();
    const [taken] = await this.db
      .select({ id: channelAccounts.id })
      .from(channelAccounts)
      .where(
        and(
          eq(channelAccounts.channel, input.channel),
          eq(channelAccounts.externalId, externalId),
        ),
      );
    if (taken)
      throw new BadRequestException(
        `This ${kindName[input.channel]} is already added.`,
      );
    return this.db.transaction(async (db) => {
      const memberIds = await this.checkMembers(db, input.memberIds ?? []);
      const [row] = await db
        .insert(channelAccounts)
        .values({
          channel: input.channel,
          name: input.name.trim(),
          externalId,
          display: input.display,
          tokenEncrypted: encrypt(input.token.trim(), this.env.encryptionKey),
          tokenHint: hint(input.token.trim()),
          memberIds,
          checkedAt: input.display ? new Date().toISOString() : null,
          createdBy: user.name,
        })
        .returning();
      await this.audit.record(db, {
        actor: user.name,
        action: `Added ${kindName[input.channel]}: ${row!.name}`,
        object: `channels/${row!.id}`,
        module: "integrations",
        sensitive: true,
      });
      return publicAccount(row!);
    });
  }

  async update(
    id: string,
    input: {
      name?: string;
      token?: string;
      status?: string;
      memberIds?: string[];
      display?: string;
    },
    user: Principal,
  ) {
    const current = await this.get(id);
    return this.db.transaction(async (db) => {
      const patch: Partial<Account> = {};
      const said: string[] = [];
      if (input.name && input.name.trim() !== current.name) {
        patch.name = input.name.trim();
        said.push("renamed");
      }
      if (input.token) {
        patch.tokenEncrypted = encrypt(input.token.trim(), this.env.encryptionKey);
        patch.tokenHint = hint(input.token.trim());
        said.push("replaced the access key");
      }
      if (input.display) {
        patch.display = input.display;
        patch.checkedAt = new Date().toISOString();
      }
      if (input.status && input.status !== current.status) {
        patch.status = input.status;
        said.push(input.status === "Paused" ? "paused" : "turned back on");
      }
      if (input.memberIds) {
        patch.memberIds = await this.checkMembers(db, input.memberIds);
        said.push("changed who uses it");
      }
      if (!Object.keys(patch).length) return publicAccount(current);
      const [row] = await db
        .update(channelAccounts)
        .set(patch)
        .where(eq(channelAccounts.id, id))
        .returning();
      if (said.length)
        await this.audit.record(db, {
          actor: user.name,
          action: `${current.name}: ${said.join(", ")}`,
          object: `channels/${id}`,
          module: "integrations",
          before: input.memberIds ? current.memberIds.join(", ") : "",
          after: input.memberIds ? row!.memberIds.join(", ") : "",
          sensitive: true,
        });
      return publicAccount(row!);
    });
  }
}
