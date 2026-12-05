/** Creates the first owner account from OWNER_NAME, OWNER_EMAIL and OWNER_PASSWORD. */
import { and, eq, ne } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { hashPassword } from "../auth/crypto.js";
import { loadEnv } from "../config/env.js";
import { openDatabase } from "./db.js";
import { users } from "./schema.js";

const env = loadEnv();
const {
  OWNER_NAME: name,
  OWNER_EMAIL: email,
  OWNER_PASSWORD: password,
} = process.env;
if (!name || !email?.includes("@") || !password || password.length < 12) {
  console.error(
    "Set OWNER_NAME, OWNER_EMAIL and OWNER_PASSWORD (12 characters or more) in backend/.env.",
  );
  process.exit(1);
}
const database = openDatabase(env);
await database.migrate();
// The development account does not count, and is switched off by a real owner.
const owners = await database.db
  .select()
  .from(users)
  .where(and(eq(users.role, "owner"), ne(users.email, "admin")));
if (owners.length) {
  console.error("An owner account already exists. Nothing was changed.");
  await database.close();
  process.exit(1);
}
await database.db.insert(users).values({
  name,
  email: email.toLowerCase(),
  role: "owner",
  scope: "All",
  status: "Active",
  passwordHash: await hashPassword(password),
});
await database.db
  .update(users)
  .set({ status: "Deactivated" })
  .where(eq(users.email, "admin"));
await new AuditService().record(database.db, {
  actor: "System",
  action: "Created the first owner account",
  object: "users",
  module: "team",
  source: "system",
  sensitive: true,
});
await database.close();
console.log(
  "Owner account created. Remove OWNER_PASSWORD from backend/.env now.",
);
