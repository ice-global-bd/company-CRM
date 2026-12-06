// Compiles in watch mode and restarts the server when the output changes.
// (Nest needs decorator metadata, which the TypeScript compiler emits.)
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
const args = [tsc, "-p", "tsconfig.build.json"];
const first = spawnSync(process.execPath, args, { stdio: "inherit" });
if (first.status !== 0) process.exit(first.status ?? 1);

const options = { stdio: "inherit" };
const children = [
  spawn(
    process.execPath,
    [...args, "--watch", "--preserveWatchOutput"],
    options,
  ),
  spawn(process.execPath, ["--watch", "dist/main.js"], options),
];
for (const child of children)
  child.on("exit", (code) => {
    for (const other of children) other.kill();
    process.exit(code ?? 0);
  });
