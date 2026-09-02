#!/usr/bin/env node
/**
 * Safe dev restart: stop any running Next dev server for this project,
 * remove the stale .next cache, then start a single fresh dev server.
 *
 * Prevents webpack PackFileCacheStrategy ENOENT errors caused by deleting
 * .next while next dev is still running or by multiple dev servers sharing
 * the same cache directory.
 */
import { spawn, execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const nextCache = resolve(root, ".next");

function stopProjectDevServers() {
  try {
    // Only target processes whose cwd is this repo (avoid killing unrelated Next apps).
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
          process.kill(pid, "SIGTERM");
        }
      } catch {
        // process already exited
      }
    }
  } catch {
    // no matching processes
  }
}

stopProjectDevServers();
// Brief pause so webpack can release file handles before we delete .next.
setTimeout(() => {
  rmSync(nextCache, { recursive: true, force: true });
  console.log("Removed .next — starting fresh dev server…\n");
  const child = spawn("npx", ["next", "dev"], {
    cwd: root,
    stdio: "inherit",
    shell: true,
  });
  child.on("exit", (code) => process.exit(code ?? 0));
}, 800);
