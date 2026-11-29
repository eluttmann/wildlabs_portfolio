import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const SCRIPT = path.resolve(import.meta.dirname, "..", "..", "scripts", "living-world", "with-env.mjs");
const SECRET = "sk-test-value-that-must-never-be-printed";

async function withEnvFile(run: (envFile: string) => void | Promise<void>) {
  const dir = await mkdtemp(path.join(tmpdir(), "with-env-"));
  try {
    const envFile = path.join(dir, ".env.local");
    await writeFile(envFile, `WITH_ENV_TEST_KEY=${SECRET}\n`);
    await run(envFile);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function runWrapper(args: string[], envFile: string) {
  const env: NodeJS.ProcessEnv = { ...process.env, WITH_ENV_FILE: envFile };
  delete env.WITH_ENV_TEST_KEY;
  return spawnSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8" });
}

test("with-env: the child gets the keys from the env file, and the wrapper never prints them", async () => {
  await withEnvFile((envFile) => {
    const child = "process.exit(process.env.WITH_ENV_TEST_KEY === " + JSON.stringify(SECRET) + " ? 0 : 3)";
    const res = runWrapper([process.execPath, "-e", child], envFile);
    assert.equal(res.status, 0);
    assert.ok(!res.stdout.includes(SECRET) && !res.stderr.includes(SECRET));
  });
});

test("with-env: exits with the child's exit code", async () => {
  await withEnvFile((envFile) => {
    assert.equal(runWrapper([process.execPath, "-e", "process.exit(7)"], envFile).status, 7);
  });
});

test("negative: with-env rejects a missing command without loading or printing anything secret", async () => {
  await withEnvFile((envFile) => {
    const res = runWrapper([], envFile);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /usage/i);
    assert.ok(!res.stderr.includes(SECRET) && !res.stdout.includes(SECRET));
  });
});

test("negative: with-env fails calmly on a missing env file or an unknown command", async () => {
  const missing = runWrapper([process.execPath, "-e", "0"], path.join(tmpdir(), "no-such-dir", ".env.local"));
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /could not load/);

  await withEnvFile((envFile) => {
    const unknown = runWrapper(["definitely-not-a-command-wildlabs"], envFile);
    assert.equal(unknown.status, 127);
    assert.ok(!unknown.stderr.includes(SECRET));
  });
});
