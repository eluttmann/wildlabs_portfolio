// Tracked Atlas operations: the spend log on disk and the one way scripts submit an Atlas task.
//
// Every operation goes through runTracked(): the $5 guard checks the logged total plus this operation's worst case,
// a "submitting" record is appended, the task is submitted with an idempotency key, a "running" record carries the
// operation id, and after the wait a "succeeded" or "failed" record carries reported credits or keeps the worst case.
// Neither the worldlabs CLI nor the API exposes a credits balance (billing.md), so there is no balance to record;
// reconcile against Settings → Usage with scripts/living-world/atlas-spend.mts.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import {
  type AtlasKind,
  type AtlasSpendLog,
  type AtlasSpendRecord,
  appendRecord,
  decideAtlasOperation,
  emptySpendLog,
  settleRecord,
  startRecord,
  submittedRecord,
} from "../../src/living-world/atlas-spend.ts";
import { ATLAS_EVAL_CAP_USD } from "../../src/living-world/cost.ts";

export const ASSETS = path.join(homedir(), "build/wildlabs-assets");
export const RUNS = path.join(ASSETS, "living-world/runs/atlas");
export const SPEND_FILE = path.join(RUNS, "spend.json");

export type Json = Record<string, unknown> & { error?: unknown; response?: Record<string, unknown> };

export function readSpendLog(): AtlasSpendLog {
  if (!existsSync(SPEND_FILE)) return emptySpendLog();
  return JSON.parse(readFileSync(SPEND_FILE, "utf8")) as AtlasSpendLog;
}

/** Appends one record and writes the log atomically (temp file, then rename), so a crash never leaves half a log. */
export function appendSpend(record: AtlasSpendRecord): AtlasSpendLog {
  const log = appendRecord(readSpendLog(), record);
  mkdirSync(RUNS, { recursive: true });
  const tmp = `${SPEND_FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(log, null, 2)}\n`);
  renameSync(tmp, SPEND_FILE);
  return log;
}

export class AtlasRefused extends Error {}
export class AtlasFailed extends Error {}

export interface TrackedResult {
  op: Json;
  operationId: string;
  record: AtlasSpendRecord;
}

/**
 * Runs one Atlas task under the spend log and the $5 guard. Throws AtlasRefused (nothing submitted, nothing logged)
 * or AtlasFailed (logged as failed at its worst case unless credits were reported).
 */
export function runTracked(input: {
  entry: string;
  runId: string;
  task: string;
  kind: AtlasKind;
  requestFile: string;
  worstCaseUsd: number;
  timeoutSeconds: number;
  /** Where the submission and final operation JSON go (kind-specific, so nothing overwrites). */
  submitFile: string;
}): TrackedResult {
  const decision = decideAtlasOperation(readSpendLog(), input.worstCaseUsd);
  if (!decision.ok) {
    throw new AtlasRefused(decision.reason === "cap"
      ? `refused: $${decision.spentUsd.toFixed(3)} logged plus a $${input.worstCaseUsd.toFixed(3)} worst case passes the $${ATLAS_EVAL_CAP_USD} Atlas pot`
      : "refused: no worst-case estimate (check the platform rate card and pass --usd-estimate)");
  }
  const idempotencyKey = randomUUID();
  const before = startRecord({ ...input, idempotencyKey, ts: now() });
  appendSpend(before);

  const settleFailed = (current: AtlasSpendRecord, operationId: string | null, note: string, op?: Json): never => {
    appendSpend(settleRecord(current, { status: "failed", operationId, credits: op ? findCredits(op) : null, ts: now(), note }));
    throw new AtlasFailed(`${input.task} ${note}`);
  };

  const submit = cli(["tasks", "run", input.task, "--request", input.requestFile, "--idempotency-key", idempotencyKey, "--json"]);
  const submitted = parseJson(submit.stdout);
  const operationId = submitted ? idOf(submitted) : null;
  if (submit.status !== 0 || !operationId) {
    return settleFailed(before, operationId, `submission failed (exit ${submit.status}); retry with idempotency key ${idempotencyKey}: ${tail(submit.stderr)}`);
  }
  const running = submittedRecord(before, { operationId, ts: now() });
  appendSpend(running);

  const wait = cli(["operations", "wait", operationId, "--timeout", String(input.timeoutSeconds), "--json"]);
  const op = parseJson(wait.stdout);
  writeFileSync(input.submitFile, `${JSON.stringify(op ?? { waitExit: wait.status }, null, 2)}\n`);
  if (wait.status !== 0 || !op) {
    return settleFailed(running, operationId, `wait ended (exit ${wait.status}); the task may still be running: ${tail(wait.stderr)}`);
  }
  if (op.error) return settleFailed(running, operationId, `failed: ${JSON.stringify(op.error).slice(0, 300)}`, op);

  const record = settleRecord(running, { status: "succeeded", operationId, credits: findCredits(op), ts: now() });
  appendSpend(record);
  return { op, operationId, record };
}

/** Credits if an operation reports them anywhere (cost, usage, billing…); null when it doesn't. */
export function findCredits(json: unknown): number | null {
  if (!json || typeof json !== "object") return null;
  for (const [key, value] of Object.entries(json)) {
    if (/credit/i.test(key) && typeof value === "number") return value;
    if (typeof value === "object" && key !== "frames") {
      const found = findCredits(value);
      if (found !== null) return found;
    }
  }
  return null;
}

export function idOf(json: Json): string | null {
  const id = json.id ?? (json.asset as Json | undefined)?.id ?? json.assetId ?? json.operationId ?? json.name;
  return typeof id === "string" ? id.split("/").at(-1)! : null;
}

function cli(args: string[]) {
  const result = spawnSync("worldlabs", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 30 });
  return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function parseJson(out: string): Json | null {
  const start = out.indexOf("{");
  if (start < 0) return null;
  try {
    return JSON.parse(out.slice(start)) as Json;
  } catch {
    return null;
  }
}

function tail(text: string): string {
  return text.trim().slice(-300);
}

function now(): string {
  return new Date().toISOString();
}
