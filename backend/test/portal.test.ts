/** The client portal: client accounts, what a client sees, and staff preview. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { expect, Harness, startApp } from "./harness.js";

let app: Harness;
type Staff = Awaited<ReturnType<Harness["staff"]>>;
let owner: Staff;
let amina: Staff;
let babul: Staff;
let finance: Staff;

before(async () => {
  app = await startApp();
  owner = await app.staff("owner", "owner");
  amina = await app.staff("amina", "counsellor");
  babul = await app.staff("babul", "counsellor");
  finance = await app.staff("finance", "finance");
});
after(() => app.stop());

const call = (method: string, path: string, token?: string, body?: unknown) =>
  app.call(method, path, { token, body });

/** A converted client with a student case moved to "Offer received". */
async function newClient(name: string) {
  const lead = expect(
    await call("POST", "/leads", amina.token, {
      fullName: name,
      phone: "+880 1700 000001",
      type: "study",
      source: "manual",
      ownerId: amina.id,
    }),
    201,
  );
  const made = expect(
    await call("POST", `/leads/${lead.id}/convert`, amina.token, {
      counsellorId: amina.id,
      case: { category: "student", country: "Canada", serviceType: "Study visa" },
    }),
    201,
  );
  expect(
    await call("PATCH", `/cases/${made.case.id}`, amina.token, {
      stage: "Offer received",
    }),
    200,
  );
  return { clientId: made.client.id as string, caseId: made.case.id };
}

const PASSWORD = "client-pass-123";

async function invite(clientId: string, email: string, who = amina) {
  return expect(
    await call("POST", `/clients/${clientId}/portal/link`, who.token, { email }),
    201,
  );
}

async function signIn(email: string, password = PASSWORD) {
  return call("POST", "/portal/login", undefined, { email, password });
}

describe("client portal", () => {
  it("lets a client set a password from the link, sign in and see their milestones", async () => {
    const { clientId } = await newClient("Rahima Portal");
    const { token } = await invite(clientId, "Rahima@Example.com");
    expect(await signIn("rahima@example.com"), 401);
    expect(
      await call("POST", "/portal/set-password", undefined, {
        token,
        password: "short",
      }),
      400,
    );
    expect(
      await call("POST", "/portal/set-password", undefined, {
        token,
        password: PASSWORD,
      }),
      200,
    );
    // The link works once.
    expect(
      await call("POST", "/portal/set-password", undefined, {
        token,
        password: PASSWORD,
      }),
      400,
    );
    const session = expect(await signIn("RAHIMA@example.com"), 200);
    const view = expect(await call("GET", "/portal/me", session.token), 200);
    assert.equal(view.client.fullName, "Rahima Portal");
    assert.equal(view.counsellor, "amina");
    assert.equal(view.applications.length, 1);
    const [application] = view.applications;
    assert.equal(application.title, "Study visa, Canada");
    assert.equal(application.stage, "Offer received");
    const states = Object.fromEntries(
      application.milestones.map((m: { name: string; state: string }) => [
        m.name,
        m.state,
      ]),
    );
    assert.equal(states.Assessment, "done");
    assert.equal(states["Offer received"], "current");
    assert.equal(states.Completed, "upcoming");
    assert.ok(application.milestones[0].at, "a finished step has a date");
    assert.ok(application.milestones[2].at, "the current step has a date");
    assert.equal(application.milestones.at(-1).at, undefined);
    // Nothing internal leaks: no money, notes, documents, history or staff ids.
    const text = JSON.stringify(view);
    for (const hidden of ["fee", "history", "ownerId", "passport", "phone"])
      assert.ok(!text.includes(hidden), `${hidden} must not be shown`);
  });

  it("keeps client sessions and staff sessions apart", async () => {
    const { clientId } = await newClient("Separate Person");
    const { token } = await invite(clientId, "separate@example.com");
    await call("POST", "/portal/set-password", undefined, {
      token,
      password: PASSWORD,
    });
    const session = expect(await signIn("separate@example.com"), 200);
    expect(await call("GET", "/leads", session.token), 401);
    expect(await call("GET", `/clients/${clientId}`, session.token), 401);
    expect(await call("GET", "/portal/me", amina.token), 401);
    expect(await call("GET", "/portal/me"), 401);
    expect(await call("POST", "/portal/logout", session.token), 204);
    expect(await call("GET", "/portal/me", session.token), 401);
  });

  it("lets staff preview exactly what the client sees, within their own clients", async () => {
    const { clientId } = await newClient("Preview Person");
    const preview = expect(
      await call("GET", `/clients/${clientId}/portal`, amina.token),
      200,
    );
    assert.equal(preview.account, null);
    assert.equal(preview.view.applications[0].stage, "Offer received");
    expect(await call("GET", `/clients/${clientId}/portal`, owner.token), 200);
    expect(await call("GET", `/clients/${clientId}/portal`, babul.token), 404);
    expect(
      await call("POST", `/clients/${clientId}/portal/link`, babul.token, {
        email: "x@example.com",
      }),
      404,
    );
    expect(
      await call("POST", `/clients/${clientId}/portal/link`, finance.token, {
        email: "x@example.com",
      }),
      403,
    );

    const { token } = await invite(clientId, "preview@example.com");
    await call("POST", "/portal/set-password", undefined, {
      token,
      password: PASSWORD,
    });
    const session = expect(await signIn("preview@example.com"), 200);
    const seen = expect(await call("GET", "/portal/me", session.token), 200);
    const after = expect(
      await call("GET", `/clients/${clientId}/portal`, amina.token),
      200,
    );
    assert.deepEqual(after.view, seen);
    assert.equal(after.account.status, "Active");
    assert.equal(after.account.email, "preview@example.com");
  });

  it("turns access off at once, and a new link turns it back on", async () => {
    const { clientId } = await newClient("Paused Person");
    const first = await invite(clientId, "paused@example.com");
    await call("POST", "/portal/set-password", undefined, {
      token: first.token,
      password: PASSWORD,
    });
    const session = expect(await signIn("paused@example.com"), 200);
    expect(
      await call("POST", `/clients/${clientId}/portal/disable`, amina.token),
      204,
    );
    expect(await call("GET", "/portal/me", session.token), 401);
    expect(await signIn("paused@example.com"), 401);

    // A new link also serves as "forgotten password".
    const second = await invite(clientId, "paused@example.com");
    expect(
      await call("POST", "/portal/set-password", undefined, {
        token: second.token,
        password: "another-pass-456",
      }),
      200,
    );
    expect(await signIn("paused@example.com"), 401);
    expect(await signIn("paused@example.com", "another-pass-456"), 200);
  });

  it("refuses one email for two clients, and locks after repeated failures", async () => {
    const a = await newClient("First Email");
    const b = await newClient("Second Email");
    await invite(a.clientId, "shared@example.com");
    expect(
      await call("POST", `/clients/${b.clientId}/portal/link`, amina.token, {
        email: "SHARED@example.com",
      }),
      400,
    );
    const { token } = await invite(b.clientId, "locked@example.com");
    await call("POST", "/portal/set-password", undefined, {
      token,
      password: PASSWORD,
    });
    for (let i = 0; i < 5; i++)
      expect(await signIn("locked@example.com", "wrong-password"), 401);
    const locked = expect(await signIn("locked@example.com"), 401);
    assert.match(locked.message, /Too many attempts/);
  });
});
