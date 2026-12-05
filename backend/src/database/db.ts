import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import { migrate as migrateNode } from "drizzle-orm/node-postgres/migrator";
import { drizzle as drizzlePglite, PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import pg from "pg";
import type { Env } from "../config/env.js";
import { defaultVisaTypes } from "../config/visa.js";
import * as schema from "./schema.js";

export type Db = PgliteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Either the database or an open transaction. */
export type Executor = Db | Tx;

export const DB = Symbol("DB");

export interface Database {
  db: Db;
  migrate(): Promise<void>;
  close(): Promise<void>;
}

/** The `drizzle` folder sits beside `src`; find it from the compiled output. */
function migrationsFolder() {
  for (const up of ["../../drizzle", "../../../drizzle"]) {
    const path = fileURLToPath(new URL(up, import.meta.url));
    if (existsSync(join(path, "meta", "_journal.json"))) return path;
  }
  throw new Error("Migration folder not found.");
}

async function seedDefaults(db: Db) {
  await db
    .insert(schema.visaTypes)
    .values(defaultVisaTypes)
    .onConflictDoNothing();
}

/**
 * With DATABASE_URL this is an ordinary PostgreSQL server. Without it an embedded
 * PostgreSQL (PGlite) is used: in memory for tests, on disk for development.
 */
export function openDatabase(
  env: Env,
  options?: { memory?: boolean },
): Database {
  if (env.databaseUrl && !options?.memory) {
    const pool = new pg.Pool({
      connectionString: env.databaseUrl,
      max: 10,
      ssl: env.databaseSsl
        ? {
            rejectUnauthorized: true,
            ca: env.databaseCa
              ? readFileSync(env.databaseCa, "utf8")
              : undefined,
          }
        : undefined,
    });
    const node = drizzleNode(pool, { schema });
    const db = node as unknown as Db;
    return {
      db,
      migrate: async () => {
        await migrateNode(node, { migrationsFolder: migrationsFolder() });
        await seedDefaults(db);
      },
      close: () => pool.end(),
    };
  }
  let client: PGlite;
  if (options?.memory) client = new PGlite();
  else {
    mkdirSync(env.dataDir, { recursive: true });
    client = new PGlite(join(env.dataDir, "postgres"));
  }
  const db = drizzlePglite(client, { schema });
  return {
    db,
    migrate: async () => {
      await migratePglite(db, { migrationsFolder: migrationsFolder() });
      await seedDefaults(db);
    },
    close: () => client.close(),
  };
}
