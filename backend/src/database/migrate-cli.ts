import { loadEnv } from "../config/env.js";
import { openDatabase } from "./db.js";

const database = openDatabase(loadEnv());
await database.migrate();
await database.close();
console.log("The database is up to date.");
