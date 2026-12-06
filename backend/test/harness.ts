/** Starts the real application on an empty in-memory PostgreSQL. */
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/app.js";
import { hashPassword } from "../src/auth/crypto.js";
import type { Env } from "../src/config/env.js";
import type { RoleId } from "../src/config/lists.js";
import { openDatabase } from "../src/database/db.js";
import { users } from "../src/database/schema.js";

export const PASSWORD = "test-password-only-123";

export interface Reply {
  status: number;
  // biome-ignore lint/suspicious/noExplicitAny: test responses are checked by value.
  body: any;
  headers: Headers;
}

export async function startApp(meta: Partial<Env["meta"]> = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-test-"));
  const env: Env = {
    meta: {
      appSecret: "",
      verifyToken: "",
      whatsappToken: "",
      whatsappPhoneId: "",
      pageToken: "",
      pageId: "",
      graphUrl: "http://127.0.0.1:9",
      graphVersion: "v1",
      ...meta,
    },
    production: false,
    port: 0,
    corsOrigins: ["http://localhost:3100"],
    swagger: true,
    trustProxy: 0,
    databaseUrl: "",
    databaseSsl: false,
    dataDir,
    autoMigrate: true,
    jwtSecret: "test-secret-test-secret-test-secret-1",
    encryptionKey: "test-key-test-key-test-key-test-key-1",
    supabaseUrl: "",
    supabaseKey: "",
    supabaseBucket: "crm-documents",
    baseCurrency: "BDT",
    rateLimit: false,
  };
  const database = openDatabase(env, { memory: true });
  await database.migrate();
  const app = await createApp(env, database, { quiet: true });
  await app.listen(0, "127.0.0.1");
  const base = `${await app.getUrl()}`;

  async function call(
    method: string,
    path: string,
    options: {
      token?: string;
      body?: unknown;
      form?: FormData;
      headers?: Record<string, string>;
    } = {},
  ): Promise<Reply> {
    const headers: Record<string, string> = { ...options.headers };
    if (options.token) headers.authorization = `Bearer ${options.token}`;
    if (options.body) headers["content-type"] = "application/json";
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers,
      body:
        options.form ??
        (options.body ? JSON.stringify(options.body) : undefined),
    });
    const text = await response.text();
    const json = response.headers.get("content-type")?.includes("json");
    return {
      status: response.status,
      body: json ? JSON.parse(text) : text,
      headers: response.headers,
    };
  }

  const passwordHash = await hashPassword(PASSWORD);
  async function staff(name: string, role: RoleId) {
    const email = `${name}@crm.test`;
    const [row] = await database.db
      .insert(users)
      .values({ name, email, role, status: "Active", passwordHash })
      .returning();
    const login = await call("POST", "/auth/login", {
      body: { email, password: PASSWORD },
    });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    return {
      id: row!.id,
      email,
      token: login.body.accessToken as string,
      refreshToken: login.body.refreshToken as string,
    };
  }

  return {
    base,
    db: database.db,
    call,
    staff,
    async stop() {
      await app.close();
      await database.close();
      await rm(dataDir, { recursive: true, force: true });
    },
  };
}

export type Harness = Awaited<ReturnType<typeof startApp>>;

export function expect(reply: Reply, status: number) {
  assert.equal(reply.status, status, JSON.stringify(reply.body));
  return reply.body;
}
