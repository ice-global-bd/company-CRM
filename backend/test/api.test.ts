import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { totp, totpStep } from "../src/auth/crypto.js";
import { expect, Harness, PASSWORD, startApp } from "./harness.js";

type Staff = Awaited<ReturnType<Harness["staff"]>>;

let app: Harness;
let owner: Staff;
let amina: Staff;
let babul: Staff;
let finance: Staff;
let finance2: Staff;
let marketing: Staff;

before(async () => {
  app = await startApp();
  owner = await app.staff("owner", "owner");
  amina = await app.staff("amina", "counsellor");
  babul = await app.staff("babul", "counsellor");
  finance = await app.staff("finance", "finance");
  finance2 = await app.staff("finance2", "finance");
  marketing = await app.staff("marketing", "marketing");
});
after(() => app.stop());

const get = (path: string, who?: Staff) =>
  app.call("GET", path, { token: who?.token });
const post = (path: string, body: unknown, who?: Staff) =>
  app.call("POST", path, { token: who?.token, body });
const patch = (path: string, body: unknown, who?: Staff) =>
  app.call("PATCH", path, { token: who?.token, body });

async function newLead(who: Staff, extra: object = {}) {
  return expect(
    await post(
      "/leads",
      {
        fullName: "Test Person",
        phone: "+880 1700 000001",
        type: "study",
        source: "manual",
        ...extra,
      },
      who,
    ),
    201,
  );
}

describe("staff photo", () => {
  const png = `data:image/png;base64,${Buffer.from("89504e470d0a1a0a00", "hex").toString("base64")}`;
  const photoOf = async (id: string) =>
    expect(await get("/users?pageSize=100", babul), 200).items.find(
      (u: { id: string }) => u.id === id,
    ).photo;

  it("changes only the person's own photo, and colleagues see it", async () => {
    expect(await post("/auth/photo", { photo: png }, amina), 204);
    assert.equal(await photoOf(amina.id), png);
    assert.equal(await photoOf(babul.id), undefined);
    expect(await post("/auth/photo", { photo: null }, amina), 204);
    assert.equal(await photoOf(amina.id), undefined);
  });

  it("refuses other content, other types, large files and strangers", async () => {
    const text = Buffer.from("<svg onload=x>").toString("base64");
    for (const photo of [
      `data:image/png;base64,${text}`,
      `data:image/svg+xml;base64,${text}`,
      "https://example.com/a.png",
      "",
      `${png.replace(/=+$/, "")}${"A".repeat(80_000)}`,
    ])
      expect(await post("/auth/photo", { photo }, amina), 400);
    expect(await post("/auth/photo", {}, amina), 400);
    expect(await post("/auth/photo", { photo: png }), 401);
  });
});

describe("sign-in and permissions", () => {
  it("answers health without signing in, and nothing else", async () => {
    expect(await get("/health"), 200);
    expect(await get("/leads"), 401);
    expect(await get("/documents"), 401);
  });

  it("publishes API documentation", async () => {
    const reply = await fetch(`${app.base}/api/docs-json`);
    assert.equal(reply.status, 200);
    const spec = (await reply.json()) as { paths: object };
    assert.ok(Object.keys(spec.paths).length > 60);
  });

  it("refuses a wrong password and locks after repeated failures", async () => {
    const target = await app.staff("locked", "reviewer");
    const attempt = (password: string) =>
      post("/auth/login", { email: target.email, password });
    for (let i = 0; i < 5; i++) expect(await attempt("wrong"), 401);
    expect(await attempt(PASSWORD), 401);
  });

  it("rotates refresh tokens and ends the session if an old one returns", async () => {
    const who = await app.staff("rotate", "reviewer");
    const next = expect(
      await post("/auth/refresh", { refreshToken: who.refreshToken }),
      200,
    );
    expect(
      await post("/auth/refresh", { refreshToken: who.refreshToken }),
      401,
    );
    expect(
      await post("/auth/refresh", { refreshToken: next.refreshToken }),
      401,
    );
  });

  it("requires the second factor once it is on", async () => {
    const who = await app.staff("secure", "ops");
    const { secret } = expect(await post("/auth/mfa/setup", {}, who), 201);
    expect(
      await post("/auth/mfa/enable", { code: totp(secret, totpStep()) }, who),
      204,
    );
    const first = expect(
      await post("/auth/login", { email: who.email, password: PASSWORD }),
      200,
    );
    assert.equal(first.mfaRequired, true);
    assert.equal(first.accessToken, undefined);
    const done = expect(
      await post("/auth/mfa", {
        challengeToken: first.challengeToken,
        code: totp(secret, totpStep() + 1),
      }),
      200,
    );
    assert.ok(done.accessToken);
  });

  it("invites staff through a one-time link", async () => {
    const invite = expect(
      await post(
        "/users",
        { name: "New", email: "new@crm.test", role: "counsellor" },
        owner,
      ),
      201,
    );
    const body = { token: invite.inviteToken, password: "another-password-1" };
    expect(await post("/auth/accept-invite", body), 204);
    expect(await post("/auth/accept-invite", body), 400);
  });

  it("applies the role matrix", async () => {
    expect(await get("/leads", marketing), 403);
    expect(await get("/invoices", amina), 403);
    expect(await get("/audit", amina), 403);
    expect(await get("/documents", finance), 403);
    expect(
      await post(
        "/users",
        { name: "x", email: "x@crm.test", role: "owner" },
        amina,
      ),
      403,
    );
    const colleagues = expect(await get("/users", amina), 200);
    assert.equal(colleagues.items[0].email, undefined);
    assert.equal(colleagues.items[0].passwordHash, undefined);
    expect(await get("/users?mfa=false", amina), 400);
    const full = expect(await get("/users", owner), 200);
    assert.ok(full.items[0].email);
    assert.equal(full.items[0].passwordHash, undefined);
  });

  it("stops people changing their own access", async () => {
    expect(
      await patch(`/users/${owner.id}`, { role: "ops", reason: "test" }, owner),
      403,
    );
  });
});

describe("leads and clients", () => {
  it("keeps counsellors to their own and unassigned records", async () => {
    const mine = await newLead(amina, { ownerId: amina.id });
    const open = await newLead(owner);
    expect(await get(`/leads/${mine.id}`, babul), 404);
    expect(
      await patch(`/leads/${mine.id}`, { stageId: "contacted" }, babul),
      404,
    );
    expect(await post("/notes", { leadId: mine.id, text: "no" }, babul), 403);
    expect(await get(`/leads/${open.id}`, babul), 200);
    expect(await patch(`/leads/${open.id}`, { ownerId: amina.id }, babul), 403);
    const stolen = {
      contactId: mine.contactId,
      fullName: "x",
      type: "study",
      source: "manual",
    };
    expect(await post("/leads", stolen, babul), 400);
  });

  it("refuses server-managed fields and unknown filters", async () => {
    const lead = await newLead(owner);
    expect(await patch(`/leads/${lead.id}`, { clientId: "x" }, owner), 400);
    expect(await patch(`/leads/${lead.id}`, { stageId: "lost" }, owner), 400);
    expect(await get("/leads?nonsense=1", owner), 400);
    expect(await get("/users?passwordHash=x", owner), 400);
  });

  it("converts a lead once, carrying the details across, and runs its case", async () => {
    const lead = await newLead(amina, {
      ownerId: amina.id,
      fullName: "Convert Me",
    });
    const body = {
      counsellorId: amina.id,
      case: {
        category: "student",
        country: "Canada",
        serviceType: "Study visa",
      },
    };
    const result = expect(
      await post(`/leads/${lead.id}/convert`, body, amina),
      201,
    );
    assert.equal(result.client.fullName, "Convert Me");
    assert.equal(result.case.stage, "Assessment");
    expect(await post(`/leads/${lead.id}/convert`, body, amina), 409);
    expect(await patch(`/leads/${lead.id}`, { stageId: "new" }, amina), 409);

    const moved = expect(
      await patch(
        `/cases/${result.case.id}`,
        { stage: "Offer received" },
        amina,
      ),
      200,
    );
    assert.equal(moved.history.length, 2);
    expect(
      await patch(`/cases/${result.case.id}`, { stage: "Nowhere" }, amina),
      400,
    );
    expect(
      await patch(`/cases/${result.case.id}`, { history: [] }, amina),
      400,
    );
    expect(
      await patch(
        `/cases/${result.case.id}`,
        { fee: { amount: 1, currency: "BDT" } },
        amina,
      ),
      403,
    );
    expect(await get(`/clients/${result.client.id}`, babul), 404);
    // Re-sending an unchanged owner is not a change.
    expect(await patch(`/leads/${lead.id}`, { ownerId: amina.id }, amina), 200);
    expect(
      await patch(
        `/clients/${result.client.id}`,
        { counsellorId: babul.id },
        owner,
      ),
      200,
    );
    const moved2 = expect(await get(`/leads/${lead.id}`, babul), 200);
    assert.equal(moved2.ownerId, babul.id);
    expect(
      await patch(
        `/clients/${result.client.id}`,
        { counsellorId: amina.id },
        owner,
      ),
      200,
    );

    expect(
      await patch(
        `/clients/${result.client.id}`,
        { passportNumber: "TEST123", phone: "+880 1700 000099" },
        amina,
      ),
      200,
    );
    const seenByFinance = expect(
      await get(`/clients/${result.client.id}`, finance),
      200,
    );
    assert.equal(seenByFinance.passportNumber, undefined);
    expect(await get("/clients?passportNumber=TEST123", finance), 400);
    const synced = expect(await get(`/leads/${lead.id}`, owner), 200);
    assert.equal(synced.phone, "+880 1700 000099");
    const trail = expect(await get("/audit?pageSize=500", owner), 200);
    assert.ok(!JSON.stringify(trail).includes("TEST123"));
  });

  it("reports possible duplicates without merging", async () => {
    const first = await newLead(owner, { phone: "+880 1800 555555" });
    await newLead(owner, { phone: "01800-555555" });
    const found = expect(
      await get(`/leads/${first.id}/duplicates`, owner),
      200,
    );
    assert.equal(found.items.length, 1);
  });
});

describe("daily work", () => {
  it("detects overlapping appointments and records history", async () => {
    const lead = await newLead(owner);
    const booking = {
      leadId: lead.id,
      purpose: "Consultation",
      counsellorId: amina.id,
      start: "2027-01-10T04:00:00.000Z",
      minutes: 60,
      channel: "Phone",
    };
    const made = expect(await post("/appointments", booking, owner), 201);
    assert.equal(made.status, "Requested");
    const clash = { ...booking, start: "2027-01-10T04:30:00.000Z" };
    expect(await post("/appointments", clash, owner), 409);
    expect(
      await post("/appointments", { ...clash, allowOverlap: true }, owner),
      201,
    );
    expect(
      await patch(`/appointments/${made.id}`, { status: "Cancelled" }, owner),
      400,
    );
    const cancelled = expect(
      await patch(
        `/appointments/${made.id}`,
        { status: "Cancelled", cancelReason: "Asked" },
        owner,
      ),
      200,
    );
    assert.equal(cancelled.history.length, 2);
  });

  it("stamps completion on the server and lists reminders", async () => {
    const task = expect(
      await post(
        "/tasks",
        { title: "Call", dueAt: "2020-01-01T00:00:00Z", ownerId: amina.id },
        amina,
      ),
      201,
    );
    const reminders = expect(await get("/reminders", amina), 200);
    assert.ok(
      reminders.items.some((r: { title: string }) => r.title === "Call"),
    );
    const done = expect(
      await patch(`/tasks/${task.id}`, { state: "Done" }, amina),
      200,
    );
    assert.ok(done.completedAt);
    expect(await get("/reports/summary", amina), 200);
    expect(await get("/reports/summary?from=2026-01-01", owner), 200);
  });

  it("never claims a message was sent without a connector", async () => {
    const chat = expect(
      await post(
        "/conversations",
        { name: "Visitor", channel: "whatsapp" },
        owner,
      ),
      201,
    );
    const sent = expect(
      await post(
        "/messages",
        { conversationId: chat.id, author: "staff", text: "Hello" },
        owner,
      ),
      201,
    );
    assert.equal(sent.delivery, "failed");
    expect(
      await post(
        "/messages",
        { conversationId: chat.id, author: "ai", text: "x" },
        owner,
      ),
      400,
    );
  });

  it("will not verify knowledge without a source, or let marketing publish", async () => {
    const record = { section: "Visa", title: "Rule", country: "Canada" };
    expect(
      await post("/knowledge", { ...record, status: "Verified" }, owner),
      400,
    );
    expect(
      await post("/knowledge", { ...record, workflow: "Published" }, marketing),
      403,
    );
    expect(await post("/knowledge", record, marketing), 201);
  });

  it("shows connections honestly", async () => {
    const list = expect(await get("/connections", owner), 200);
    assert.ok(
      list.items.every(
        (c: { status: string }) => c.status === "Not configured",
      ),
    );
  });
});

describe("documents", () => {
  const pdf = new Blob(["%PDF-1.7\n test"], { type: "application/pdf" });
  const form = (fields: Record<string, string>, file: Blob, name: string) => {
    const data = new FormData();
    for (const [k, v] of Object.entries(fields)) data.set(k, v);
    data.set("file", file, name);
    return data;
  };
  const send = (path: string, data: FormData, who: Staff) =>
    app.call("POST", path, { token: who.token, form: data });

  it("stores, versions, reviews and logs access", async () => {
    const lead = await newLead(amina, { ownerId: amina.id });
    const fields = { leadId: lead.id, name: "Passport", category: "Identity" };
    expect(
      await send(
        "/documents",
        form(fields, new Blob(["hello"]), "a.pdf"),
        amina,
      ),
      400,
    );
    expect(await send("/documents", form(fields, pdf, "a.exe"), amina), 400);
    expect(await send("/documents", form(fields, pdf, "a.pdf"), babul), 403);
    const big = new Blob(["%PDF-", new Uint8Array(10 * 1024 * 1024 + 1)]);
    expect(await send("/documents", form(fields, big, "big.pdf"), amina), 413);

    const made = expect(
      await send("/documents", form(fields, pdf, "পাসপোর্ট.pdf"), amina),
      201,
    );
    assert.equal(made.versions[0].fileName, "পাসপোর্ট.pdf");
    const second = expect(
      await send(
        `/documents/${made.id}/versions`,
        form({}, pdf, "b.pdf"),
        amina,
      ),
      201,
    );
    assert.equal(second.versions.length, 2);

    const file = await get(`/documents/${made.id}/versions/1/file`, amina);
    assert.equal(file.status, 200);
    assert.match(file.headers.get("content-disposition")!, /attachment/);
    expect(await get(`/documents/${made.id}/versions/1/file`, babul), 404);
    expect(
      await post(`/documents/${made.id}/review`, { status: "Rejected" }, amina),
      400,
    );
    const reviewed = expect(
      await post(`/documents/${made.id}/review`, { status: "Approved" }, amina),
      201,
    );
    assert.deepEqual(
      reviewed.log.map((l: { action: string }) => l.action),
      [
        "Uploaded",
        "Uploaded version 2",
        "Downloaded version 1",
        "Marked Approved",
      ],
    );
  });

  it("shares the category names staff have used, and nothing else", async () => {
    const lead = await newLead(amina, { ownerId: amina.id });
    const fields = { leadId: lead.id, name: "Offer letter" };
    expect(
      await send(
        "/documents",
        form({ ...fields, category: "x".repeat(61) }, pdf, "a.pdf"),
        amina,
      ),
      400,
    );
    expect(
      await send(
        "/documents",
        form({ ...fields, category: "University" }, pdf, "a.pdf"),
        amina,
      ),
      201,
    );
    // Another counsellor cannot see Amina's lead, but can reuse the name.
    const { categories } = expect(
      await get("/documents/categories", babul),
      200,
    );
    assert.ok(categories.includes("University"));
    assert.ok(categories.every((c: unknown) => typeof c === "string"));
    expect(await get("/documents/categories", finance), 403);
  });
});

describe("website bookings", () => {
  const booking = {
    reference: "ICE-TEST01",
    status: "pending",
    updatedAt: "2026-12-11T09:00:00.000Z",
    createdAt: "2026-12-11T09:00:00.000Z",
    startsAt: "2027-01-04T05:00:00.000Z",
    endsAt: "2027-01-04T05:30:00.000Z",
    timeZone: "Asia/Dhaka",
    consultant: { id: "web-1", name: "Amina", email: "AMINA@crm.test" },
    person: {
      name: "Booking Visitor",
      phone: "+880 1800 777001",
      email: "visitor@example.com",
    },
    destination: "Germany",
    studyLevel: "masters",
    message: "About the next intake",
    staffNotes: null,
    consent: { status: "Given", noticeVersion: "privacy-policy" },
  };

  it("keeps one lead and appointment in step with the website", async () => {
    const { key } = expect(
      await post(
        "/api-clients",
        { name: "Website booking", scopes: ["booking:write"] },
        owner,
      ),
      201,
    );
    const other = expect(
      await post(
        "/api-clients",
        { name: "No booking", scopes: ["lead:create"] },
        owner,
      ),
      201,
    );
    const send = (body: typeof booking | object, apiKey = key) => {
      const data = body as typeof booking;
      return app.call("PUT", `/integration/bookings/${data.reference}`, {
        body,
        headers: {
          "x-api-key": apiKey,
          "idempotency-key": `booking-${data.reference}-${data.updatedAt}`,
        },
      });
    };
    expect(await send(booking, other.key), 403);
    expect(await send({ ...booking, status: "unknown" }), 400);
    expect(await send({ ...booking, endsAt: booking.startsAt }), 400);

    const first = expect(await send(booking), 200);
    assert.equal(first.counsellorMatched, true);
    assert.deepEqual(expect(await send(booking), 200), first);
    const lead = expect(await get(`/leads/${first.leadId}`, owner), 200);
    assert.equal(lead.ownerId, amina.id);
    assert.equal(lead.source, "web_form");
    assert.equal(lead.level, "Master's");
    const made = expect(
      await get(`/appointments/${first.appointmentId}`, amina),
      200,
    );
    assert.equal(made.status, "Requested");
    assert.equal(made.minutes, 30);
    assert.equal(made.externalRef, "ICE-TEST01");
    assert.match(made.notes, /next intake/);

    const moved = {
      ...booking,
      status: "rescheduled",
      updatedAt: "2026-12-11T10:00:00.000Z",
      startsAt: "2027-01-05T05:00:00.000Z",
      endsAt: "2027-01-05T05:30:00.000Z",
    };
    assert.equal(
      expect(await send(moved), 200).appointmentId,
      first.appointmentId,
    );
    // An older copy arriving late does not undo the change.
    expect(
      await send({ ...booking, updatedAt: "2026-12-11T09:30:00.000Z" }),
      409,
    );
    const after = expect(
      await get(`/appointments/${first.appointmentId}`, owner),
      200,
    );
    assert.equal(after.status, "Rescheduled");
    assert.equal(after.start, moved.startsAt);

    // The same person again: one lead, a second appointment. An unknown
    // consultant goes to the owner to reassign.
    const second = expect(
      await send({
        ...booking,
        reference: "ICE-TEST02",
        consultant: { name: "Nobody", email: "nobody@example.com" },
      }),
      200,
    );
    assert.equal(second.leadId, first.leadId);
    assert.notEqual(second.appointmentId, first.appointmentId);
    assert.equal(second.counsellorMatched, false);
  });
});

describe("finance", () => {
  const money = (amount: number) => ({ amount, currency: "BDT" });

  it("protects posted records and balances invoices from payments", async () => {
    const lead = await newLead(owner);
    const draft = expect(
      await post(
        "/invoices",
        {
          leadId: lead.id,
          dueAt: "2030-01-01T00:00:00Z",
          total: money(1000),
          description: "Service",
        },
        finance,
      ),
      201,
    );
    const pay = {
      invoiceId: draft.id,
      method: "Bank",
      reference: "R1",
      amount: money(600),
    };
    expect(await post("/payments", pay, finance), 409);
    const issued = expect(
      await post(`/invoices/${draft.id}/issue`, {}, finance),
      201,
    );
    assert.match(issued.number, /^INV-\d{4}-0001$/);
    expect(
      await patch(`/invoices/${draft.id}`, { description: "x" }, finance),
      409,
    );

    const paid = expect(await post("/payments", pay, finance), 201);
    assert.ok(paid.receiptNo);
    expect(
      await post("/payments", { ...pay, amount: money(500) }, finance),
      400,
    );
    expect(
      await post(`/invoices/${draft.id}/void`, { reason: "x" }, finance),
      409,
    );
    let invoice = expect(await get(`/invoices/${draft.id}`, finance), 200);
    assert.equal(invoice.status, "Partly paid");
    assert.equal(invoice.paid, 600);

    const line = expect(
      await post(
        "/statement-lines",
        { at: new Date().toISOString(), line: "Bank R1", amount: money(600) },
        finance,
      ),
      201,
    );
    const matched = expect(
      await post(
        `/statement-lines/${line.id}/match`,
        { paymentId: paid.id },
        finance,
      ),
      201,
    );
    assert.equal(matched.state, "Matched");

    expect(
      await post(
        `/payments/${paid.id}/refund`,
        { amount: 100, method: "Bank", reference: "R2", reason: "Part" },
        finance,
      ),
      201,
    );
    expect(
      await post(`/payments/${paid.id}/reverse`, { reason: "x" }, finance),
      409,
    );
    invoice = expect(await get(`/invoices/${draft.id}`, finance), 200);
    assert.equal(invoice.paid, 500);
    expect(
      await app.call("DELETE", `/invoices/${draft.id}`, { token: owner.token }),
      404,
    );

    const summary = expect(
      await get("/finance/summary?range=This%20month", finance),
      200,
    );
    assert.equal(summary.received.amount, 600);
    assert.equal(summary.refunds.amount, 100);
    assert.equal(summary.outstanding.amount, 500);
    assert.equal(summary.net.amount, 500);
    assert.equal(summary.forecast, null);
    for (const range of [
      "Last 7 days",
      "Last 14 days",
      "Last 30 days",
      "Last 90 days",
      "All time",
      "This year",
    ]) {
      const other = expect(
        await get(
          `/finance/summary?range=${encodeURIComponent(range)}`,
          finance,
        ),
        200,
      );
      assert.equal(other.received.amount, 600, range);
      assert.equal(
        other.movement.reduce(
          (n: number, m: { received: number }) => n + m.received,
          0,
        ),
        600,
        range,
      );
    }
    expect(await get("/finance/summary?range=Never", finance), 400);
  });

  it("finds overdue invoices by filter", async () => {
    const lead = await newLead(owner);
    const draft = expect(
      await post(
        "/invoices",
        {
          leadId: lead.id,
          dueAt: "2020-01-01T00:00:00Z",
          total: money(50),
          description: "Old",
        },
        finance,
      ),
      201,
    );
    expect(await post(`/invoices/${draft.id}/issue`, {}, finance), 201);
    const overdue = expect(await get("/invoices?status=Overdue", finance), 200);
    assert.equal(overdue.items[0].status, "Overdue");
  });

  it("never lets someone approve their own expense", async () => {
    const expense = expect(
      await post(
        "/expenses",
        {
          category: "Office",
          vendor: "Shop",
          purpose: "Paper",
          amount: money(10),
        },
        finance,
      ),
      201,
    );
    expect(await post(`/expenses/${expense.id}/approve`, {}, finance), 403);
    expect(await post(`/expenses/${expense.id}/reject`, {}, finance2), 400);
    expect(await post(`/expenses/${expense.id}/approve`, {}, finance2), 201);
    expect(await post(`/expenses/${expense.id}/approve`, {}, owner), 409);
    const trail = expect(await get("/audit", finance), 200);
    assert.ok(
      trail.items.every((e: { module: string }) => e.module === "finance"),
    );
  });
});

describe("website integration", () => {
  it("checks keys and scopes and applies a repeated request once", async () => {
    const made = expect(
      await post(
        "/api-clients",
        { name: "Website", scopes: ["lead:create", "lead:search"] },
        owner,
      ),
      201,
    );
    const listed = expect(await get("/api-clients", owner), 200);
    assert.ok(!JSON.stringify(listed).includes(made.key));
    assert.equal(listed.items[0].keyHash, undefined);

    const lead = {
      fullName: "Web Visitor",
      phone: "+880 1900 123456",
      type: "work",
      source: "web_chat",
      consent: { status: "Given", noticeVersion: "v1" },
    };
    const send = (body: object, key: string, apiKey = made.key) =>
      app.call("POST", "/integration/leads", {
        body,
        headers: { "x-api-key": apiKey, "idempotency-key": key },
      });
    expect(await send(lead, "request-0001", "wrong"), 401);
    const first = expect(await send(lead, "request-0001"), 201);
    const again = expect(await send(lead, "request-0001"), 201);
    assert.equal(again.leadId, first.leadId);
    expect(await send({ ...lead, fullName: "Other" }, "request-0001"), 409);
    expect(
      await app.call("POST", `/integration/leads/${first.leadId}/notes`, {
        body: { text: "x" },
        headers: { "x-api-key": made.key, "idempotency-key": "request-0002" },
      }),
      403,
    );
    const all = expect(await get("/leads?search=Web%20Visitor", owner), 200);
    assert.equal(all.total, 1);
    const events = expect(await get("/events", owner), 200);
    assert.ok(
      events.items.some(
        (e: { result: string }) => e.result === "Duplicate ignored",
      ),
    );
    const alerts = expect(await get("/notifications", owner), 200);
    assert.equal(alerts.items[0].title, "New website enquiry");
    expect(await post(`/api-clients/${made.client.id}/revoke`, {}, owner), 201);
    expect(await send(lead, "request-0003"), 401);
  });
});
