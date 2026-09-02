#!/usr/bin/env node
/**
 * Safe production build: ensure no dev server is holding .next open, then build.
 */
import { execSync, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

try {
  const out = execSync(
    `ps -ax -o pid=,command= | grep -E '[n]ode.*next dev|[n]ext-server' || true`,
    { encoding: "utf8" }
  );
  for (const line of out.split("\n").filter(Boolean)) {
    const pid = Number(line.trim().split(/\s+/)[0]);
    if (!pid) continue;
    try {
      const cwd = execSync(`lsof -a -p ${pid} -d cwd -Fn 2>/dev/null | tail -1`, {
        encoding: "utf8",
      }).trim();
      if (cwd === `n${root}`) {
        console.warn(`Stopping dev server (pid ${pid}) before build…`);
        process.kill(pid, "SIGTERM");
      }
    } catch {
      // already gone
    }
  }
} catch {
  // ignore
}

rmSync(resolve(root, ".next"), { recursive: true, force: true });
const result = spawnSync("npx", ["next", "build"], { cwd: root, stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
