import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { withFileLock } from "./file-lock.ts";

const lockIn = () => path.join(mkdtempSync(path.join(tmpdir(), "lw-lock-")), "spend.json.lock");

test("the lock is held while the work runs and released after, even when the work throws", () => {
  const lock = lockIn();
  assert.equal(withFileLock(lock, () => existsSync(lock)), true);
  assert.equal(existsSync(lock), false);
  assert.throws(() => withFileLock(lock, () => { throw new Error("boom"); }), /boom/);
  assert.equal(existsSync(lock), false);
});

test("negative: a second holder is refused while a live process holds the lock", () => {
  const lock = lockIn();
  writeFileSync(lock, String(process.pid));
  assert.throws(() => withFileLock(lock, () => "never", { timeoutMs: 50 }), /locked by pid/);
  assert.equal(existsSync(lock), true);
});

test("a lock left by a process that has exited is taken over", () => {
  const lock = lockIn();
  writeFileSync(lock, "2147483646");
  assert.equal(withFileLock(lock, () => "ran", { timeoutMs: 50 }), "ran");
  assert.equal(existsSync(lock), false);
});
