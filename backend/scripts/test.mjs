import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const dir = join("dist-test", "test");
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".test.js"))
  .map((f) => join(dir, f));
const run = spawnSync(process.execPath, ["--test", ...files], {
  stdio: "inherit",
});
process.exit(run.status ?? 1);
