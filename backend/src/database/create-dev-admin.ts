/**
 * A throwaway owner account, "admin" / "admin", for trying the CRM on your own
 * computer. It refuses to run against a real database, and a production server
 * refuses sign-in names that are not email addresses.
 */
import { AuditService } from "../audit/audit.service.js";
import { hashPassword } from "../auth/crypto.js";
import { loadEnv } from "../config/env.js";
import { openDatabase } from "./db.js";
import { users } from "./schema.js";

const env = loadEnv();
if (env.production || env.databaseUrl) {
  console.error(
    "The admin/admin account is only for the embedded development database.",
  );
  process.exit(1);
}
const database = openDatabase(env);
await database.migrate();
const account = {
  name: "Admin",
  role: "owner",
  scope: "All",
  status: "Active",
  passwordHash: await hashPassword("admin"),
};
await database.db
  .insert(users)
  .values({ ...account, email: "admin" })
  .onConflictDoUpdate({
    target: users.email,
    set: { ...account, failedLogins: 0, lockedUntil: null },
  });
await new AuditService().record(database.db, {
  actor: "System",
  action: "Created the development admin account",
  object: "users",
  module: "team",
  source: "system",
  sensitive: true,
});
await database.close();
console.log("Development account ready. Do not use it for real records.");
