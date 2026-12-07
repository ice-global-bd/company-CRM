/** The Configuration page: role access changes and the settings status. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { expect, Harness, startApp } from "./harness.js";

let app: Harness;
let owner: Awaited<ReturnType<Harness["staff"]>>;
let admin: Awaited<ReturnType<Harness["staff"]>>;
let finance: Awaited<ReturnType<Harness["staff"]>>;

before(async () => {
  app = await startApp({ appSecret: "secret-for-tests-only-0000" });
  owner = await app.staff("owner", "owner");
  admin = await app.staff("admin", "sysadmin");
  finance = await app.staff("finance", "finance");
});
after(() => app.stop());

const get = (path: string, token: string) => app.call("GET", path, { token });
const put = (path: string, body: unknown, token: string) =>
  app.call("PUT", path, { token, body });

describe("role access", () => {
  it("shows defaults, locked cells and no changes at first", async () => {
    const view = expect(await get("/config/role-access", owner.token), 200);
    assert.equal(view.defaults.leads.finance, "limited");
    assert.deepEqual(view.locked.team, ["owner"]);
    assert.deepEqual(view.changes, {});
  });

  it("lets only the owner change access, and the server enforces it at once", async () => {
    expect(await get("/leads", finance.token), 200);
    const change = { access: { leads: { finance: "none" } }, reason: "Test" };
    expect(await put("/config/role-access", change, admin.token), 400);
    const saved = expect(
      await put("/config/role-access", change, owner.token),
      200,
    );
    assert.deepEqual(saved.changes, { leads: { finance: "none" } });
    expect(await get("/leads", finance.token), 403);
    // Back to the default.
    expect(
      await put(
        "/config/role-access",
        { access: {}, reason: "Undo" },
        owner.token,
      ),
      200,
    );
    expect(await get("/leads", finance.token), 200);
  });

  it("ignores unknown values and never locks the owner out", async () => {
    const saved = expect(
      await put(
        "/config/role-access",
        {
          access: {
            team: { owner: "none" },
            settings: { owner: "none" },
            leads: { finance: "everything", nobody: "full" },
            spaceship: { owner: "full" },
          },
          reason: "Test",
        },
        owner.token,
      ),
      200,
    );
    assert.deepEqual(saved.changes, {});
    expect(await get("/config/role-access", owner.token), 200);
  });

  it("is not writable through the general settings route", async () => {
    expect(
      await put(
        "/settings/role-access",
        { value: {}, reason: "x" },
        owner.token,
      ),
      400,
    );
  });

  it("records the change in the audit log", async () => {
    const log = expect(await get("/audit?pageSize=100", owner.token), 200);
    assert.ok(
      log.items.some(
        (e: { action: string }) => e.action === "Changed role access",
      ),
    );
  });
});

describe("settings status", () => {
  it("says which settings are present without revealing them", async () => {
    const status = expect(await get("/config/status", owner.token), 200);
    assert.equal(status.secrets.META_APP_SECRET, true);
    assert.equal(status.secrets.WHATSAPP_ACCESS_TOKEN, false);
    assert.equal(typeof status.database, "string");
    assert.ok(!JSON.stringify(status).includes("secret-for-tests-only"));
  });

  it("is closed to roles without integrations access", async () => {
    expect(await get("/config/status", finance.token), 403);
  });
});
