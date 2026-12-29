/** AI replies: when the AI may answer, how a person takes over, and what happens with no credit. */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { after, before, describe, it } from "node:test";
import { classify } from "../src/ai/ai.service.js";
import { expect, Harness, startApp } from "./harness.js";

const SECRET = "app-secret-for-tests-only";
const PHONE_ID = "1111";
const GEMINI_KEY = "gemini-test-key-for-tests-only";
const AI_KEY = "sk-test-key-for-tests-only-1234";

let fake: Server;
let url = "";
let app: Harness;
let owner: Awaited<ReturnType<Harness["staff"]>>;
let sent: { url: string; body?: { text?: { body?: string } } }[] = [];
let aiCalls = 0;
let aiMode: "ok" | "credit" | "handoff" = "ok";
let counter = 0;

const read = (req: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let text = "";
    req.on("data", (c) => {
      text += c;
    });
    req.on("end", () => resolve(text));
  });

before(async () => {
  fake = createServer(async (req, res) => {
    const text = await read(req);
    const reply = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const path = req.url ?? "";
    if (path === `/v1/${PHONE_ID}/messages`) {
      sent.push({ url: path, body: text ? JSON.parse(text) : undefined });
      return reply(200, { messages: [{ id: `wamid.OUT${++counter}` }] });
    }
    if (path.startsWith(`/v1/${PHONE_ID}?`))
      return reply(200, { display_phone_number: "+880 1700-000000", verified_name: "ICE" });
    // The pretend AI provider (Anthropic's route).
    if (path === "/v1/messages" && req.headers["x-api-key"] === AI_KEY) {
      aiCalls++;
      if (aiMode === "credit")
        return reply(400, {
          type: "error",
          error: {
            type: "invalid_request_error",
            message: "Your credit balance is too low to access the API.",
          },
        });
      const handoff = aiMode === "handoff" ? " [HANDOFF: asked_for_person]" : "";
      return reply(200, {
        content: [{ type: "text", text: `A counsellor will confirm that.${handoff}` }],
      });
    }
    // Gemini's route, answering in two pieces as the real one does.
    if (path.includes(":generateContent") && req.headers["x-goog-api-key"] === GEMINI_KEY)
      return reply(200, {
        candidates: [{ content: { parts: [{ text: "First piece," }, { text: " second piece." }] } }],
      });
    res.writeHead(404);
    res.end("{}");
  });
  await new Promise<void>((r) => fake.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${(fake.address() as { port: number }).port}`;
  app = await startApp(
    { appSecret: SECRET, verifyToken: "verify-token-for-tests", graphUrl: url, graphVersion: "v1" },
    { aiBaseUrl: url },
  );
  owner = await app.staff("owner", "owner");
  expect(
    await app.call("POST", "/channels", {
      token: owner.token,
      body: {
        channel: "whatsapp",
        name: "Main",
        externalId: PHONE_ID,
        token: "wa-token-for-tests-only-000",
      },
    }),
    201,
  );
});

after(async () => {
  await app.stop();
  await new Promise((r) => fake.close(r));
});

const call = (method: string, path: string, body?: unknown, who = owner) =>
  app.call(method, path, { token: who.token, body });

const settings = (body: object) => call("PUT", "/ai/settings", body);
const CLOSED = { days: [] }; // never open
const OPEN = { days: [0, 1, 2, 3, 4, 5, 6], start: "00:00", end: "23:59" };

let number = 8801700000000;
/** Meta stamps messages to the second, so a follow-up in the same second as an earlier reply looks older. */
const later = () => new Promise((r) => setTimeout(r, 1100));
/** A customer writing on WhatsApp, the way Meta posts it. A new number each time unless one is given. */
async function customer(text: string, from = String(++number)) {
  const body = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              metadata: { phone_number_id: PHONE_ID },
              contacts: [{ wa_id: from, profile: { name: "Test Customer" } }],
              messages: [
                {
                  from,
                  id: `wamid.IN${++counter}`,
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  type: "text",
                  text: { body: text },
                },
              ],
            },
          },
        ],
      },
    ],
  });
  const response = await fetch(`${app.base}/api/v1/webhooks/meta`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-hub-signature-256": `sha256=${createHmac("sha256", SECRET).update(body).digest("hex")}`,
    },
    body,
  });
  assert.equal(response.status, 200);
  return from;
}

async function until(check: () => boolean | Promise<boolean>, what: string) {
  for (let i = 0; i < 60; i++) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(`Timed out waiting for ${what}`);
}
const quiet = () => new Promise((r) => setTimeout(r, 700));

async function conversationOf(from: string) {
  const list = expect(await call("GET", "/conversations"), 200);
  return list.items.find((c: { externalRef: string }) => c.externalRef === from);
}

describe("AI reply settings", () => {
  it("keeps the key secret, needs one to turn on, and is for the owner only", async () => {
    expect(await settings({ enabled: true }), 400);
    const view = expect(
      await settings({
        enabled: true,
        apiKey: AI_KEY,
        office: CLOSED,
        delaySeconds: 0,
        closedMessage: "We are closed. We open at {opens}.",
      }),
      200,
    );
    assert.equal(view.hasKey, true);
    assert.equal(view.keyEncrypted, undefined);
    assert.ok(!JSON.stringify(view).includes(AI_KEY));
    const general = expect(await call("GET", "/settings"), 200);
    assert.equal(general["ai-replies"], undefined);
    expect(await call("PUT", "/settings/ai-replies", { value: {} }), 400);
    const ops = await app.staff("ops-ai", "ops");
    expect(await settings({ mode: "always" }), 200);
    expect(await call("PUT", "/ai/settings", { mode: "after_hours" }, ops), 403);
    expect(await call("GET", "/ai/status", undefined, ops), 200);
    assert.deepEqual(expect(await call("POST", "/ai/check"), 201), { ok: true });
  });
});

describe("when the AI answers", () => {
  it("answers a night message, labels it, and leaves the conversation for a counsellor", async () => {
    expect(await settings({ mode: "after_hours", office: CLOSED, maxPerConversationPerDay: 6 }), 200);
    sent = [];
    const from = await customer("What IELTS score do I need for Germany?");
    await until(() => sent.length === 1, "the AI reply");
    const text = sent[0]!.body!.text!.body!;
    assert.match(text, /A counsellor will confirm that\./);
    assert.match(text, /automated assistant/);
    const conversation = await conversationOf(from);
    assert.equal(conversation.aiState, "active");
    assert.equal(conversation.needsReply, true, "a person still has to follow up");
    const thread = expect(await call("GET", `/messages?conversationId=${conversation.id}`), 200);
    const ai = thread.items.find((m: { author: string }) => m.author === "ai");
    assert.equal(ai.authorName, "AI assistant");
  });

  it("stays silent while the office is open", async () => {
    expect(await settings({ office: OPEN }), 200);
    const before = aiCalls;
    sent = [];
    await customer("Hello, anyone there?");
    await quiet();
    assert.equal(aiCalls, before);
    assert.equal(sent.length, 0);
    expect(await settings({ office: CLOSED }), 200);
  });

  it("steps back as soon as a person replies, and comes back when handed back", async () => {
    sent = [];
    const from = await customer("I have a question about fees");
    await until(() => sent.length === 1, "the first AI reply");
    const conversation = await conversationOf(from);

    // A counsellor replies from home.
    expect(
      await call("POST", "/messages", {
        conversationId: conversation.id,
        author: "staff",
        text: "Hi, I can help you now.",
      }),
      201,
    );
    await until(() => sent.length === 2, "the counsellor's reply");
    assert.equal((await conversationOf(from)).aiState, "paused");

    const before = aiCalls;
    await later();
    await customer("Thanks! Another question", from);
    await quiet();
    assert.equal(aiCalls, before, "the AI must not answer a person's conversation");
    assert.equal(sent.length, 2);

    // The counsellor hands the conversation back.
    expect(await call("PATCH", `/conversations/${conversation.id}`, { aiState: "active" }), 200);
    await later();
    await customer("Are you there?", from);
    await until(() => sent.length === 3, "the AI after hand back");
  });

  it("hands over to a person when the customer asks for one", async () => {
    aiMode = "handoff";
    sent = [];
    const from = await customer("I want to speak to a human please");
    await until(() => sent.length === 1, "the polite reply");
    assert.ok(!sent[0]!.body!.text!.body!.includes("HANDOFF"));
    await until(async () => (await conversationOf(from)).aiState === "paused", "the AI to step back");
    const queue = expect(await call("GET", "/handoffs"), 200);
    assert.ok(queue.items.some((h: { reason: string }) => h.reason === "Asked for a person"));
    aiMode = "ok";
  });

  it("limits how often it answers one conversation", async () => {
    expect(await settings({ maxPerConversationPerDay: 1 }), 200);
    sent = [];
    const from = await customer("First question");
    await until(() => sent.length === 1, "the AI reply");
    const before = aiCalls;
    await later();
    await customer("Second question", from);
    // Over the limit: the fixed message goes instead, and the provider is not asked.
    await until(() => sent.length === 2, "the fixed message");
    assert.match(sent[1]!.body!.text!.body!, /closed/);
    assert.equal(aiCalls, before);
    expect(await settings({ maxPerConversationPerDay: 6 }), 200);
  });
});

describe("when there is no credit", () => {
  it("stops calling the provider, tells the owner, and sends the free closed message", async () => {
    aiMode = "credit";
    sent = [];
    await customer("Tell me about scholarships");
    await until(() => sent.length === 1, "the fixed message");
    assert.match(sent[0]!.body!.text!.body!, /We are closed\. We open at 10:00/);
    const status = expect(await call("GET", "/ai/status"), 200);
    assert.equal(status.state, "stopped");
    assert.equal(status.reason, "credit");
    const alerts = expect(await call("GET", "/notifications"), 200);
    assert.ok(alerts.items.some((n: { title: string }) => n.title === "AI replies stopped: out of credit"));

    // Another customer: the provider is not called again.
    const before = aiCalls;
    sent = [];
    await customer("Hello from someone else");
    await until(() => sent.length === 1, "the fixed message for the next person");
    assert.equal(aiCalls, before);
  });

  it("starts again once credit is added and the owner checks", async () => {
    const failed = expect(await call("POST", "/ai/check"), 201);
    assert.equal(failed.ok, false);
    assert.equal(failed.kind, "credit");
    aiMode = "ok";
    assert.deepEqual(expect(await call("POST", "/ai/check"), 201), { ok: true });
    assert.equal(expect(await call("GET", "/ai/status"), 200).state, "working");
    sent = [];
    await customer("Now with credit");
    await until(() => sent.length === 1, "the AI reply");
    assert.match(sent[0]!.body!.text!.body!, /A counsellor will confirm that\./);
  });
});

describe("Gemini key in the server settings", () => {
  it("works without a saved key, sends the whole answer, and is never shown", async () => {
    const other = await startApp(
      { appSecret: SECRET, verifyToken: "verify-token-for-tests", graphUrl: url, graphVersion: "v1" },
      { aiBaseUrl: url, geminiKey: GEMINI_KEY },
    );
    const main = { app, owner };
    try {
      app = other;
      owner = await other.staff("owner", "owner");
      const channel = { channel: "whatsapp", name: "Main", externalId: PHONE_ID, token: "wa-token-for-tests-only-000" };
      expect(await call("POST", "/channels", channel), 201);
      const view = expect(await settings({ enabled: true, office: CLOSED, delaySeconds: 0 }), 200);
      assert.equal(view.hasKey, true);
      assert.equal(view.provider, "gemini");
      assert.ok(!JSON.stringify(view).includes(GEMINI_KEY));
      assert.deepEqual(expect(await call("POST", "/ai/check"), 201), { ok: true });
      sent = [];
      await customer("Hello");
      await until(() => sent.length === 1, "the Gemini reply");
      assert.match(sent[0]!.body!.text!.body!, /^First piece, second piece\./);
    } finally {
      ({ app, owner } = main);
      await other.stop();
    }
  });

  it("tells a busy minute from a used-up limit and a wrong key", () => {
    const kind = (status: number, message: string) => classify(status, { error: { message } }).kind;
    const quota = `You exceeded your current quota, please check your plan. ${"More words. ".repeat(30)}`;
    assert.equal(kind(429, `${quota} limit: 15, Requests per minute limit exceeded on Free Tier.`), "transient");
    assert.equal(kind(429, `${quota} limit: 0, tokens per minute limit exceeded on Free Tier.`), "credit");
    assert.equal(kind(429, `${quota} limit: 500, Requests per day limit exceeded.`), "credit");
    assert.equal(kind(400, "API key not valid. Please pass a valid API key."), "key");
  });
});
