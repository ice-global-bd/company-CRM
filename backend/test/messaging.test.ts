/** WhatsApp and Messenger, against a pretend Meta running on this computer. */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { after, before, describe, it } from "node:test";
import { and, eq } from "drizzle-orm";
import { conversations, messages } from "../src/database/schema.js";
import { expect, Harness, startApp } from "./harness.js";

const SECRET = "app-secret-for-tests-only";
const VERIFY = "verify-token-for-tests";
const PHONE_ID = "1111";
const PAGE_ID = "9999";

// A real (tiny) PNG header, enough to pass the content check.
const png = Buffer.concat([
  Buffer.from("89504e470d0a1a0a", "hex"),
  Buffer.alloc(64, 1),
]);

interface Seen {
  method: string;
  url: string;
  auth?: string;
  body?: Record<string, unknown>;
}

let meta: Server;
let sent: Seen[] = [];
let metaUrl = "";
let app: Harness;
let owner: Awaited<ReturnType<Harness["staff"]>>;
let counter = 0;

const readBody = (req: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let text = "";
    req.on("data", (chunk) => {
      text += chunk;
    });
    req.on("end", () => resolve(text));
  });

before(async () => {
  meta = createServer(async (req, res) => {
    const text = await readBody(req);
    sent.push({
      method: req.method ?? "",
      url: req.url ?? "",
      auth: req.headers.authorization,
      body: text ? JSON.parse(text) : undefined,
    });
    const reply = (body: unknown, type = "application/json") => {
      res.writeHead(200, { "content-type": type });
      res.end(
        typeof body === "string" || Buffer.isBuffer(body)
          ? body
          : JSON.stringify(body),
      );
    };
    const url = req.url ?? "";
    if (url === `/v1/${PHONE_ID}/messages`)
      return reply({ messages: [{ id: `wamid.OUT${++counter}` }] });
    if (url === "/v1/me/messages")
      return reply({ message_id: `m_out${++counter}` });
    if (url === "/v1/MEDIA1")
      return reply({
        url: `${metaUrl}/files/photo.png`,
        mime_type: "image/png",
      });
    if (url === "/files/photo.png") return reply(png, "image/png");
    if (url.startsWith("/v1/PSID1")) return reply({ name: "Karim Uddin" });
    res.writeHead(404);
    res.end("{}");
  });
  await new Promise<void>((resolve) => meta.listen(0, "127.0.0.1", resolve));
  metaUrl = `http://127.0.0.1:${(meta.address() as { port: number }).port}`;
  app = await startApp({
    appSecret: SECRET,
    verifyToken: VERIFY,
    whatsappToken: "wa-token",
    whatsappPhoneId: PHONE_ID,
    pageToken: "page-token",
    pageId: PAGE_ID,
    graphUrl: metaUrl,
    graphVersion: "v1",
  });
  owner = await app.staff("owner", "owner");
});

after(async () => {
  await app.stop();
  await new Promise((resolve) => meta.close(resolve));
});

/** Posts to the webhook exactly as Meta does, signed with the app secret. */
async function webhook(payload: unknown, secret: string | null = SECRET) {
  const body = JSON.stringify(payload);
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (secret)
    headers["x-hub-signature-256"] =
      `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  const response = await fetch(`${app.base}/api/v1/webhooks/meta`, {
    method: "POST",
    headers,
    body,
  });
  return response.status;
}

const whatsapp = (
  message: Record<string, unknown> | undefined,
  extra: Record<string, unknown> = {},
) => ({
  object: "whatsapp_business_account",
  entry: [
    {
      changes: [
        {
          field: "messages",
          value: {
            metadata: { phone_number_id: PHONE_ID },
            contacts: [
              { wa_id: "8801712345678", profile: { name: "Rahim Uddin" } },
            ],
            ...(message ? { messages: [message] } : {}),
            ...extra,
          },
        },
      ],
    },
  ],
});

const text = (id: string, body: string, from = "8801712345678") => ({
  from,
  id,
  timestamp: String(Math.floor(Date.now() / 1000)),
  type: "text",
  text: { body },
});

const messenger = (event: Record<string, unknown>) => ({
  object: "page",
  entry: [{ id: PAGE_ID, messaging: [event] }],
});

const inboundMessenger = (mid: string, body: string, sender = "PSID1") =>
  messenger({
    sender: { id: sender },
    recipient: { id: PAGE_ID },
    timestamp: Date.now(),
    message: { mid, text: body },
  });

const get = (path: string) => app.call("GET", path, { token: owner.token });
const post = (path: string, body: unknown) =>
  app.call("POST", path, { token: owner.token, body });

async function conversationFor(channel: string, ref: string) {
  const [row] = await app.db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.channel, channel),
        eq(conversations.externalRef, ref),
      ),
    );
  return row!;
}

describe("webhook safety", () => {
  it("answers Meta's one-time check only with the right token", async () => {
    const ok = await fetch(
      `${app.base}/api/v1/webhooks/meta?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=12345`,
    );
    assert.equal(ok.status, 200);
    assert.equal(await ok.text(), "12345");
    const bad = await fetch(
      `${app.base}/api/v1/webhooks/meta?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1`,
    );
    assert.equal(bad.status, 403);
  });

  it("refuses unsigned or wrongly signed posts and saves nothing", async () => {
    const payload = whatsapp(text("wamid.FORGED", "hello"));
    assert.equal(await webhook(payload, null), 401);
    assert.equal(await webhook(payload, "someone-elses-secret"), 401);
    const before = await get("/conversations");
    assert.equal(before.body.total, 0);
  });

  it("is switched off when the app secret is not set", async () => {
    const bare = await startApp();
    try {
      const reply = await fetch(`${bare.base}/api/v1/webhooks/meta`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      assert.equal(reply.status, 503);
    } finally {
      await bare.stop();
    }
  });
});

describe("WhatsApp", () => {
  it("saves a first message as a new lead, conversation and message", async () => {
    assert.equal(
      await webhook(
        whatsapp(text("wamid.A1", "Hello, I want to study in Canada")),
      ),
      200,
    );
    const list = expect(await get("/conversations"), 200);
    assert.equal(list.total, 1);
    const chat = list.items[0];
    assert.equal(chat.channel, "whatsapp");
    assert.equal(chat.name, "Rahim Uddin");
    assert.equal(chat.unread, 1);
    assert.equal(chat.needsReply, true);
    assert.match(chat.windowNote, /replies are free until/);
    const lead = expect(await get(`/leads/${chat.leadId}`), 200);
    assert.equal(lead.source, "whatsapp");
    assert.equal(lead.phone, "+8801712345678");
    const thread = expect(
      await get(`/messages?conversationId=${chat.id}`),
      200,
    );
    assert.equal(thread.items[0].text, "Hello, I want to study in Canada");
    assert.equal(thread.items[0].author, "visitor");
  });

  it("saves a repeated delivery once and keeps one conversation per person", async () => {
    await webhook(
      whatsapp(text("wamid.A1", "Hello, I want to study in Canada")),
    );
    await webhook(whatsapp(text("wamid.A2", "Also my IELTS score is 6.5")));
    const list = expect(await get("/conversations"), 200);
    assert.equal(list.total, 1);
    const thread = expect(
      await get(`/messages?conversationId=${list.items[0].id}`),
      200,
    );
    assert.equal(thread.total, 2);
    assert.equal(list.items[0].unread, 2);
  });

  it("links a new chat to a lead that already has the same phone number", async () => {
    const lead = expect(
      await post("/leads", {
        fullName: "Existing Person",
        phone: "+880 1811-000222",
        type: "study",
        source: "manual",
      }),
      201,
    );
    await webhook(whatsapp(text("wamid.B1", "Hi again", "8801811000222")));
    const chat = await conversationFor("whatsapp", "8801811000222");
    assert.equal(chat.leadId, lead.id);
    assert.equal(chat.name, "Existing Person");
  });

  it("downloads a photo straight away and keeps it as a document", async () => {
    await webhook(
      whatsapp({
        from: "8801712345678",
        id: "wamid.IMG1",
        timestamp: String(Math.floor(Date.now() / 1000)),
        type: "image",
        image: { id: "MEDIA1", mime_type: "image/png", caption: "My passport" },
      }),
    );
    const chat = await conversationFor("whatsapp", "8801712345678");
    const docs = expect(await get(`/documents?leadId=${chat.leadId}`), 200);
    assert.equal(docs.total, 1);
    assert.equal(docs.items[0].uploadedVia, "WhatsApp");
    assert.equal(docs.items[0].type, "image");
    const thread = expect(
      await get(`/messages?conversationId=${chat.id}&pageSize=50`),
      200,
    );
    const photo = thread.items.find((m: { text: string }) =>
      m.text.startsWith("My passport"),
    );
    assert.match(photo.text, /Saved to Documents/);
    // The media link is fetched with the token, as Meta requires.
    assert.ok(
      sent.some((s) => s.url === "/v1/MEDIA1" && s.auth === "Bearer wa-token"),
    );
  });

  it("sends a reply inside 24 hours and follows delivery reports", async () => {
    sent = [];
    const chat = await conversationFor("whatsapp", "8801712345678");
    const reply = expect(
      await post("/messages", {
        conversationId: chat.id,
        author: "staff",
        text: "Thanks! A counsellor will call you.",
      }),
      201,
    );
    assert.equal(reply.delivery, "sent");
    const out = sent.find((s) => s.url === `/v1/${PHONE_ID}/messages`)!;
    assert.equal(out.auth, "Bearer wa-token");
    assert.deepEqual(out.body, {
      messaging_product: "whatsapp",
      to: "8801712345678",
      type: "text",
      text: { body: "Thanks! A counsellor will call you." },
    });
    const after = await conversationFor("whatsapp", "8801712345678");
    assert.equal(after.needsReply, false);
    assert.equal(after.unread, 0);

    const [saved] = await app.db
      .select()
      .from(messages)
      .where(eq(messages.id, reply.id));
    const wamid = saved!.externalId!;
    const status = (name: string, extra: object = {}) =>
      webhook(
        whatsapp(undefined, {
          statuses: [{ id: wamid, status: name, ...extra }],
        }),
      );
    await status("delivered");
    assert.equal(
      expect(await get(`/messages/${reply.id}`), 200).delivery,
      "delivered",
    );
    await status("read");
    assert.equal(
      expect(await get(`/messages/${reply.id}`), 200).delivery,
      "read",
    );
    // A late "delivered" never moves a message backwards.
    await status("delivered");
    assert.equal(
      expect(await get(`/messages/${reply.id}`), 200).delivery,
      "read",
    );
    await status("failed", { errors: [{ title: "Number not on WhatsApp" }] });
    const failed = expect(await get(`/messages/${reply.id}`), 200);
    assert.equal(failed.delivery, "failed");
    const note = expect(await get(`/conversations/${chat.id}`), 200).windowNote;
    assert.match(note, /Number not on WhatsApp/);
  });

  it("does not send once the 24-hour window has closed", async () => {
    sent = [];
    await webhook(whatsapp(text("wamid.OLD1", "Question", "8801999000111")));
    const chat = await conversationFor("whatsapp", "8801999000111");
    await app.db
      .update(conversations)
      .set({
        customerLastAt: new Date(Date.now() - 25 * 3_600_000).toISOString(),
      })
      .where(eq(conversations.id, chat.id));
    const reply = expect(
      await post("/messages", {
        conversationId: chat.id,
        author: "staff",
        text: "Late reply",
      }),
      201,
    );
    assert.equal(reply.delivery, "failed");
    assert.equal(sent.filter((s) => s.method === "POST").length, 0);
    const note = expect(await get(`/conversations/${chat.id}`), 200).windowNote;
    assert.match(note, /^Template only/);
  });

  it("keeps internal notes inside the CRM", async () => {
    sent = [];
    const chat = await conversationFor("whatsapp", "8801712345678");
    const note = expect(
      await post("/messages", {
        conversationId: chat.id,
        author: "note",
        text: "Call after 5pm",
      }),
      201,
    );
    assert.equal(note.delivery ?? null, null);
    assert.equal(sent.length, 0);
  });
});

describe("Messenger", () => {
  it("saves a message with the person's name and replies to it", async () => {
    sent = [];
    assert.equal(
      await webhook(inboundMessenger("m_in1", "Hello from Facebook")),
      200,
    );
    const chat = await conversationFor("messenger", "PSID1");
    assert.equal(chat.name, "Karim Uddin");
    assert.equal(chat.needsReply, true);

    const reply = expect(
      await post("/messages", {
        conversationId: chat.id,
        author: "staff",
        text: "Hi Karim",
      }),
      201,
    );
    assert.equal(reply.delivery, "sent");
    const out = sent.find((s) => s.url === "/v1/me/messages")!;
    assert.equal(out.auth, "Bearer page-token");
    assert.deepEqual(out.body, {
      recipient: { id: "PSID1" },
      messaging_type: "RESPONSE",
      message: { text: "Hi Karim" },
    });
  });

  it("does not count the page's own echo of a CRM reply as a new message", async () => {
    const chat = await conversationFor("messenger", "PSID1");
    const before = expect(
      await get(`/messages?conversationId=${chat.id}`),
      200,
    ).total;
    await webhook(
      messenger({
        sender: { id: PAGE_ID },
        recipient: { id: "PSID1" },
        timestamp: Date.now(),
        message: { mid: "m_echo_1", text: "Hi Karim", is_echo: true },
      }),
    );
    const after = expect(
      await get(`/messages?conversationId=${chat.id}`),
      200,
    ).total;
    assert.equal(after, before);
  });

  it("marks replies read when the person reads them", async () => {
    const chat = await conversationFor("messenger", "PSID1");
    await webhook(
      messenger({
        sender: { id: "PSID1" },
        recipient: { id: PAGE_ID },
        timestamp: Date.now() + 1000,
        read: { watermark: Date.now() + 60_000 },
      }),
    );
    const thread = expect(
      await get(`/messages?conversationId=${chat.id}`),
      200,
    );
    const staff = thread.items.filter(
      (m: { author: string }) => m.author === "staff",
    );
    assert.ok(staff.length > 0);
    assert.ok(staff.every((m: { delivery: string }) => m.delivery === "read"));
  });
});

describe("connections", () => {
  it("shows both channels as connected once they are set up", async () => {
    const list = expect(await get("/connections"), 200);
    for (const id of ["whatsapp", "messenger"]) {
      const item = list.items.find((c: { id: string }) => c.id === id);
      assert.equal(item.status, "Connected");
      assert.ok(item.lastEventAt);
    }
  });
});
