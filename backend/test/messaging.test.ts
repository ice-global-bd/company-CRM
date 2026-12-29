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
const WA_TOKEN = "wa-token-for-tests-only-000";
const PAGE_TOKEN = "page-token-for-tests-only-00";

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
    if (url.includes("/subscribed_apps"))
      return req.headers.authorization === "Bearer no-subscribe-token-xxxxx"
        ? (res.writeHead(403), res.end('{"error":{"message":"Needs pages_manage_metadata."}}'))
        : reply({ success: true });
    // The company's real set: ids 71xx are numbers, 72xx are pages, 7300 is Instagram.
    if (/^\/v1\/7\d{3}\/messages$/.test(url))
      return reply({ messages: [{ id: `wamid.OUT${++counter}` }] });
    if (/^\/v1\/7\d{3}\?/.test(url)) return reply({ name: "ICE Global" });
    if (url === `/v1/${PHONE_ID}/messages`)
      return reply({ messages: [{ id: `wamid.OUT${++counter}` }] });
    if (url === "/v1/2222/messages")
      return reply({ messages: [{ id: `wamid.OUT${++counter}` }] });
    if (url === "/v1/me/messages")
      return reply({ message_id: `m_out${++counter}` });
    if (url === "/v1/MEDIA1")
      return reply({
        url: `${metaUrl}/files/photo.png`,
        mime_type: "image/png",
      });
    if (url === "/files/photo.png") return reply(png, "image/png");
    if (url.startsWith("/v1/3333?"))
      return reply({ username: "iceglobal", name: "ICE Global" });
    if (url.startsWith("/v1/IGSID1?"))
      return reply({ username: "mita.rahman" });
    if (url.startsWith("/v1/PSID1")) return reply({ name: "Karim Uddin" });
    // The check made when a number or page is added.
    if (url.startsWith(`/v1/${PHONE_ID}?`) || url.startsWith("/v1/2222?"))
      return req.headers.authorization === "Bearer bad-token-xxxxxxxxxxxxxxx"
        ? (res.writeHead(401), res.end('{"error":{"message":"Invalid OAuth access token.","code":190}}'))
        : reply({ display_phone_number: "+880 1700-000000", verified_name: "ICE Global" });
    if (url.startsWith(`/v1/${PAGE_ID}?`)) return reply({ name: "ICE Global page" });
    res.writeHead(404);
    res.end("{}");
  });
  await new Promise<void>((resolve) => meta.listen(0, "127.0.0.1", resolve));
  metaUrl = `http://127.0.0.1:${(meta.address() as { port: number }).port}`;
  app = await startApp({
    appSecret: SECRET,
    verifyToken: VERIFY,
    graphUrl: metaUrl,
    graphVersion: "v1",
  });
  owner = await app.staff("owner", "owner");
  for (const [channel, externalId, token] of [
    ["whatsapp", PHONE_ID, WA_TOKEN],
    ["messenger", PAGE_ID, PAGE_TOKEN],
  ])
    expect(
      await app.call("POST", "/channels", {
        token: owner.token,
        body: { channel, name: `Main ${channel}`, externalId, token },
      }),
      201,
    );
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
const patch = (path: string, body: unknown) =>
  app.call("PATCH", path, { token: owner.token, body });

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
      sent.some((s) => s.url === "/v1/MEDIA1" && s.auth === `Bearer ${WA_TOKEN}`),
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
    assert.equal(out.auth, `Bearer ${WA_TOKEN}`);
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
    assert.equal(out.auth, `Bearer ${PAGE_TOKEN}`);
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

describe("numbers, pages and the staff on them", () => {
  const SECOND = "2222";
  const onSecond = (id: string, body: string, from = "8801799999999") => {
    const payload = whatsapp(text(id, body, from));
    payload.entry[0]!.changes[0]!.value.metadata.phone_number_id = SECOND;
    return payload;
  };
  const as = (who: { token: string }) => ({
    get: (path: string) => app.call("GET", path, { token: who.token }),
    post: (path: string, body?: unknown) =>
      app.call("POST", path, { token: who.token, body }),
    patch: (path: string, body: unknown) =>
      app.call("PATCH", path, { token: who.token, body }),
  });

  it("never shows a saved key, and only saves a key Meta accepts", async () => {
    const list = expect(await get("/channels"), 200);
    assert.equal(list.accounts.length, 2);
    for (const account of list.accounts) {
      assert.equal(account.tokenEncrypted, undefined);
      assert.match(account.tokenHint, /^••••/);
    }
    assert.ok(!JSON.stringify(list).includes(WA_TOKEN));
    assert.ok(
      list.accounts.some(
        (a: { display: string }) => a.display === "ICE Global page",
      ),
    );
    const refused = expect(
      await post("/channels", {
        channel: "whatsapp",
        name: "Bad key",
        externalId: SECOND,
        token: "bad-token-xxxxxxxxxxxxxxx",
      }),
      400,
    );
    assert.match(refused.message, /Meta did not accept/);
    const ops = await app.staff("ops-channels", "ops");
    expect(
      await as(ops).post("/channels", {
        channel: "whatsapp",
        name: "Ops number",
        externalId: SECOND,
        token: "good-token-xxxxxxxxxxxxxxx",
      }),
      403,
    );
    expect(
      await app.call("PUT", "/settings/meta-app", {
        token: owner.token,
        body: { value: {} },
      }),
      400,
    );
  });

  it("shows each number's conversations only to the staff on it", async () => {
    const amina = await app.staff("amina-channels", "counsellor");
    const babul = await app.staff("babul-channels", "counsellor");
    const account = expect(
      await post("/channels", {
        channel: "whatsapp",
        name: "Amina's number",
        externalId: SECOND,
        token: "second-token-xxxxxxxxxxxxx",
        memberIds: [amina.id],
      }),
      201,
    );
    assert.deepEqual(account.memberIds, [amina.id]);
    assert.equal(account.display, "+880 1700-000000, ICE Global");

    assert.equal(await webhook(onSecond("wamid.S1", "Hello Amina")), 200);
    // The same person on the main number is a separate conversation.
    assert.equal(
      await webhook(whatsapp(text("wamid.S1-main", "Hello", "8801799999999"))),
      200,
    );
    const mine = expect(await as(amina).get("/conversations"), 200);
    const onAccount = mine.items.filter(
      (c: { accountId: string }) => c.accountId === account.id,
    );
    assert.equal(onAccount.length, 1);
    assert.ok(
      !mine.items.some(
        (c: { externalRef: string; accountId: string }) =>
          c.externalRef === "8801799999999" && c.accountId !== account.id,
      ),
      "Amina does not see the main number",
    );
    const theirs = expect(await as(babul).get("/conversations"), 200);
    assert.ok(
      !theirs.items.some(
        (c: { accountId: string }) => c.accountId === account.id,
      ),
    );
    const conversationId = onAccount[0].id;
    expect(
      await as(babul).post("/messages", {
        conversationId,
        author: "staff",
        text: "Not mine",
      }),
      403,
    );
    const unseen = expect(
      await as(babul).get(`/messages?conversationId=${conversationId}`),
      200,
    );
    assert.equal(unseen.items.length, 0, "Babul must not read the messages");

    sent = [];
    expect(
      await as(amina).post("/messages", {
        conversationId,
        author: "staff",
        text: "Hi, Amina here.",
      }),
      201,
    );
    await new Promise((r) => setTimeout(r, 200));
    const out = sent.find((s) => s.url === "/v1/2222/messages");
    assert.equal(out?.auth, "Bearer second-token-xxxxxxxxxxxxx");

    // Give the number to Babul instead.
    expect(
      await patch(`/channels/${account.id}`, { memberIds: [babul.id] }),
      200,
    );
    assert.ok(
      expect(await as(babul).get("/conversations"), 200).items.some(
        (c: { accountId: string }) => c.accountId === account.id,
      ),
    );
    assert.ok(
      !expect(await as(amina).get("/conversations"), 200).items.some(
        (c: { accountId: string }) => c.accountId === account.id,
      ),
    );
    assert.equal(
      expect(await as(babul).get("/channels/mine"), 200).length,
      1,
    );
    expect(
      await patch(`/channels/${account.id}`, { memberIds: ["nobody"] }),
      400,
    );
  });

  it("ignores messages to a paused number and does not send from it", async () => {
    const list = expect(await get("/channels"), 200);
    const second = list.accounts.find(
      (a: { externalId: string }) => a.externalId === SECOND,
    );
    expect(await patch(`/channels/${second.id}`, { status: "Paused" }), 200);
    const before = expect(await get("/messages"), 200).total;
    assert.equal(await webhook(onSecond("wamid.S2", "Anyone there?")), 200);
    assert.equal(expect(await get("/messages"), 200).total, before);
    expect(await patch(`/channels/${second.id}`, { status: "Active" }), 200);
  });
});

describe("the Meta app, entered on the Configuration page", () => {
  it("accepts the app secret and verify token without server settings", async () => {
    const bare = await startApp({ graphUrl: "http://127.0.0.1:9" });
    try {
      const boss = await bare.staff("boss", "owner");
      const call = (method: string, path: string, body?: unknown) =>
        bare.call(method, path, { token: boss.token, body });
      const before = expect(await call("GET", "/channels"), 200);
      assert.equal(before.meta.appSecret, "missing");
      expect(
        await call("PUT", "/channels/meta-app", {
          appSecret: "saved-secret-0000000000",
          verifyToken: "saved-verify-0000000000",
        }),
        200,
      );
      const after = expect(await call("GET", "/channels"), 200);
      assert.equal(after.meta.appSecret, "saved");
      const check = await fetch(
        `${bare.base}/api/v1/webhooks/meta?hub.mode=subscribe&hub.verify_token=saved-verify-0000000000&hub.challenge=77`,
      );
      assert.equal(await check.text(), "77");
      const listed = expect(await call("GET", "/settings"), 200);
      assert.equal(listed["meta-app"], undefined);
    } finally {
      await bare.stop();
    }
  });
});

describe("Instagram", () => {
  const IG_ID = "3333";
  const IG_TOKEN = "ig-page-token-for-tests-only";
  const instagram = (event: Record<string, unknown>) => ({
    object: "instagram",
    entry: [
      {
        id: IG_ID,
        messaging: [
          {
            sender: { id: "IGSID1" },
            recipient: { id: IG_ID },
            timestamp: Date.now(),
            ...event,
          },
        ],
      },
    ],
  });
  const thread = async () => {
    const conversation = await conversationFor("instagram", "IGSID1");
    const list = expect(
      await get(`/messages?conversationId=${conversation.id}`),
      200,
    );
    return { conversation, items: list.items };
  };
  const until = () => new Promise((r) => setTimeout(r, 200));

  it("is added like a page, and saves messages and photos as a new lead", async () => {
    const account = expect(
      await post("/channels", {
        channel: "instagram",
        name: "ICE Instagram",
        externalId: IG_ID,
        token: IG_TOKEN,
      }),
      201,
    );
    assert.equal(account.display, "@iceglobal, ICE Global");
    assert.equal(
      await webhook(instagram({ message: { mid: "ig.1", text: "Hi!" } })),
      200,
    );
    assert.equal(
      await webhook(
        instagram({
          message: {
            mid: "ig.2",
            attachments: [
              {
                type: "image",
                payload: { url: `${metaUrl}/files/photo.png` },
              },
            ],
          },
        }),
      ),
      200,
    );
    const { conversation, items } = await thread();
    assert.equal(conversation.name, "@mita.rahman");
    assert.equal(conversation.accountId, account.id);
    assert.equal(items[0].text, "Hi!");
    assert.match(items[1].text, /Saved to Documents: instagram-.*\.png/);
    const lead = expect(await get(`/leads/${conversation.leadId}`), 200);
    assert.equal(lead.source, "instagram");
  });

  it("sends a reply with the page key and marks it read", async () => {
    const { conversation } = await thread();
    sent = [];
    expect(
      await post("/messages", {
        conversationId: conversation.id,
        author: "staff",
        text: "Hello from ICE Global",
      }),
      201,
    );
    await until();
    const out = sent.find((s) => s.url === "/v1/me/messages")!;
    assert.equal(out.auth, `Bearer ${IG_TOKEN}`);
    assert.deepEqual(out.body, {
      recipient: { id: "IGSID1" },
      message: { text: "Hello from ICE Global" },
    });
    const [row] = await app.db
      .select()
      .from(messages)
      .where(eq(messages.text, "Hello from ICE Global"));
    assert.equal(row!.delivery, "sent");
    assert.equal(
      await webhook(instagram({ read: { mid: row!.externalId } })),
      200,
    );
    const [after] = await app.db
      .select()
      .from(messages)
      .where(eq(messages.id, row!.id));
    assert.equal(after!.delivery, "read");
  });

  it("refuses a reply over 1,000 bytes and hides a deleted message", async () => {
    const { conversation } = await thread();
    sent = [];
    // 400 Bangla letters are 1,200 bytes.
    const long = "ক".repeat(400);
    expect(
      await post("/messages", {
        conversationId: conversation.id,
        author: "staff",
        text: long,
      }),
      201,
    );
    await until();
    assert.ok(!sent.some((s) => s.url === "/v1/me/messages"));
    assert.match((await thread()).conversation.windowNote!, /1000 bytes/);

    assert.equal(
      await webhook(instagram({ message: { mid: "ig.1", is_deleted: true } })),
      200,
    );
    assert.equal((await thread()).items[0].text, "[Deleted by the sender]");
  });
});

describe("three WhatsApp numbers, three pages and one Instagram account", () => {
  const set = [
    ...["7101", "7102", "7103"].map((id) => ["whatsapp", id] as const),
    ...["7201", "7202", "7203"].map((id) => ["messenger", id] as const),
    ["instagram", "7300"] as const,
  ];
  const key = (id: string) => `key-of-${id}-for-tests-only`;

  it("keeps all seven apart, and answers each with its own key", async () => {
    sent = [];
    const accounts = new Map<string, string>();
    for (const [channel, id] of set) {
      const added = expect(
        await post("/channels", {
          channel,
          name: `Account ${id}`,
          externalId: id,
          token: key(id),
          ...(channel === "whatsapp" ? { businessAccountId: "7999" } : {}),
        }),
        201,
      );
      accounts.set(id, added.id);
      // Meta was told to send this one's messages here, with its own key.
      const asked = sent.at(-1)!;
      assert.equal(asked.method, "POST");
      assert.equal(asked.auth, `Bearer ${key(id)}`);
      assert.ok(
        asked.url.startsWith(
          `/v1/${{ whatsapp: "7999", messenger: id, instagram: "me" }[channel]}/subscribed_apps`,
        ),
      );
    }

    // The same person writes to all seven at once.
    const statuses = await Promise.all(
      set.map(([channel, id]) => {
        if (channel === "whatsapp") {
          const payload = whatsapp(text(`seven.${id}`, `To ${id}`, "8801555000111"));
          payload.entry[0]!.changes[0]!.value.metadata.phone_number_id = id;
          return webhook(payload);
        }
        return webhook({
          object: channel === "messenger" ? "page" : "instagram",
          entry: [
            {
              id,
              messaging: [
                {
                  sender: { id: `SEVEN${id}` },
                  recipient: { id },
                  timestamp: Date.now(),
                  message: { mid: `seven.${id}`, text: `To ${id}` },
                },
              ],
            },
          ],
        });
      }),
    );
    assert.deepEqual(statuses, set.map(() => 200));

    for (const [channel, id] of set) {
      const rows = await app.db
        .select()
        .from(conversations)
        .where(eq(conversations.accountId, accounts.get(id)!));
      assert.equal(rows.length, 1, `one conversation on ${id}`);
      const list = expect(
        await get(`/messages?conversationId=${rows[0]!.id}`),
        200,
      );
      assert.deepEqual(
        list.items.map((m: { text: string }) => m.text),
        [`To ${id}`],
      );
      sent = [];
      expect(
        await post("/messages", {
          conversationId: rows[0]!.id,
          author: "staff",
          text: `Reply from ${id}`,
        }),
        201,
      );
      const out = sent.find((s) => s.url.endsWith("/messages"))!;
      assert.equal(out.auth, `Bearer ${key(id)}`);
      assert.equal(
        out.url,
        channel === "whatsapp" ? `/v1/${id}/messages` : "/v1/me/messages",
      );
    }
  });

  it("does not save a page Meta will not send messages for", async () => {
    const refused = expect(
      await post("/channels", {
        channel: "messenger",
        name: "No permission",
        externalId: "7204",
        token: "no-subscribe-token-xxxxx",
      }),
      400,
    );
    assert.match(refused.message, /pages_manage_metadata/);
    const list = expect(await get("/channels"), 200);
    assert.ok(
      !list.accounts.some((a: { externalId: string }) => a.externalId === "7204"),
    );
  });
});
