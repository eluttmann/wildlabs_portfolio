// A `next dev` for test harnesses: started on its own port, resolved once /spikes/genie answers, stopped with its
// whole process group. WILDLABS_TEST_SERVER=1 keeps Next's agent upgrade notice from stopping it mid-run (see
// next.config.ts).
import { spawn } from "node:child_process";
import { openSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

export interface DevServer {
  stop(): void;
}

export function startDevServer(port: number, logFile?: string, env: NodeJS.ProcessEnv = process.env): Promise<DevServer> {
  const out = logFile ? openSync(logFile, "a") : "ignore";
  const child = spawn(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "dev", "-p", String(port)], {
    cwd: ROOT,
    env: { ...env, WILDLABS_TEST_SERVER: "1" },
    stdio: ["ignore", out, out],
    detached: true,
  });
  let exited = false;
  child.once("exit", () => (exited = true));
  const stop = () => {
    try {
      if (child.pid && !exited) process.kill(-child.pid, "SIGTERM");
    } catch {
      // already gone
    }
  };
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const poll = async () => {
      if (exited) return reject(new Error("dev server exited before it was ready"));
      try {
        if ((await fetch(`http://localhost:${port}/spikes/genie`)).ok) return resolve({ stop });
      } catch {
        // not up yet
      }
      if (Date.now() - started > 180_000) {
        stop();
        return reject(new Error("dev server did not start"));
      }
      setTimeout(poll, 500);
    };
    void poll();
  });
}
