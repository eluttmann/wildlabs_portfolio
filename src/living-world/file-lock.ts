/**
 * An exclusive lock file, so two processes can't both read the spend log, pass the guard and write it. The lock holds
 * the owner's pid; a lock whose owner has exited is taken over. Synchronous, to match the scripts that use it.
 */
import { closeSync, openSync, readFileSync, rmSync, writeSync } from "node:fs";

export function withFileLock<T>(lockPath: string, work: () => T, options: { timeoutMs?: number } = {}): T {
  const deadline = Date.now() + (options.timeoutMs ?? 10_000);
  for (;;) {
    try {
      const fd = openSync(lockPath, "wx");
      writeSync(fd, String(process.pid));
      closeSync(fd);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const owner = Number(readOwner(lockPath));
      if (Number.isInteger(owner) && owner > 0 && !alive(owner)) {
        rmSync(lockPath, { force: true });
        continue;
      }
      if (Date.now() >= deadline) throw new Error(`${lockPath} is locked by pid ${owner || "unknown"}; one Atlas run at a time`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
  try {
    return work();
  } finally {
    rmSync(lockPath, { force: true });
  }
}

function readOwner(lockPath: string): string {
  try {
    return readFileSync(lockPath, "utf8").trim();
  } catch {
    return "";
  }
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}
