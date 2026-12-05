import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { openDatabase } from "./database/db.js";

const env = loadEnv();
const database = openDatabase(env);
if (env.autoMigrate) await database.migrate();
const app = await createApp(env, database);
// In development only this computer may connect.
await app.listen(env.port, env.production ? "0.0.0.0" : "127.0.0.1");
console.log(
  `CRM API on http://localhost:${env.port}/api/v1${env.swagger ? " (documentation at /api/docs)" : ""}`,
);
if (!env.databaseUrl)
  console.log(`Using the embedded development database in ${env.dataDir}`);

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, async () => {
    await app.close();
    await database.close();
    process.exit(0);
  });
