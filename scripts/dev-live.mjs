// The screens connected to a backend on this computer, instead of sample data.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev", "-p", "3100"], {
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_PUBLIC_API_BASE_URL:
      process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4100/api/v1",
  },
});
child.on("exit", (code) => process.exit(code ?? 0));
