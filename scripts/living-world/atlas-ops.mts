// Tracked Atlas operations: the spend log on disk and the one way scripts submit an Atlas task.
//
// Every operation goes through runTracked(): the $5 guard checks the logged total plus this operation's worst case,
// a "submitting" record is appended, the task is submitted with an idempotency key, a "running" record carries the
// operation id, and after the wait a "succeeded" or "failed" record carries reported credits or keeps the worst case.
// The worst case must be above zero and at least atlasFloorUsd(frames). The worldlabs CLI exposes no Atlas balance
// (billing.md); when WORLD_LABS_API_KEY is loaded, the Marble World API's remaining_credits is read before and after
// each operation, which shows whether Atlas draws on that balance (progress.md). Reconcile against Settings → Usage
// with scripts/living-world/atlas-spend.mts. One writer at a time: spend.json.lock guards check plus append.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import {
  type AtlasKind,
  type AtlasSpendLog,
  type AtlasSpendRecord,
  appendRecord,
  atlasFloorUsd,
  decideAtlasOperation,
  emptySpendLog,
  findCredits,
  settleRecord,
  spendEvidence,
  startRecord,
  submittedRecord,
} from "../../src/living-world/atlas-spend.ts";
import { ATLAS_EVAL_CAP_USD } from "../../src/living-world/cost.ts";
import { withFileLock } from "../../src/living-world/file-lock.ts";

export { findCredits };

export const ASSETS = path.join(homedir(), "build/wildlabs-assets");
export const RUNS = path.join(ASSETS, "living-world/runs/atlas");
export const SPEND_FILE = path.join(RUNS, "spend.json");
const SPEND_LOCK = `${SPEND_FILE}.lock`;

export type Json = Record<string, unknown> & { error?: unknown; response?: Record<string, unknown> };

/**
 * The spend log. Missing counts as empty only while no run folder shows spend; otherwise it throws, because a lost or
 * moved spend.json would quietly reset the pot to $0.
 */
export function readSpendLog(): AtlasSpendLog {
  if (existsSync(SPEND_FILE)) return JSON.parse(readFileSync(SPEND_FILE, "utf8")) as AtlasSpendLog;
  const runs = existsSync(RUNS)
    ? readdirSync(RUNS).filter((run) => statSync(path.join(RUNS, run)).isDirectory()).map((run) => ({ run, entries: readdirSync(path.join(RUNS, run)) }))
    : [];
  const evidence = spendEvidence(runs);
  if (evidence.length > 0) {
    throw new Error(`${SPEND_FILE} is missing but ${evidence.slice(0, 3).join(", ")} show Atlas spend; restore the log before running anything`);
  }
  return emptySpendLog();
}

/** Appends one record under the spend lock. */
export function appendSpend(record: AtlasSpendRecord): AtlasSpendLog {
  mkdirSync(RUNS, { recursive: true });
  return withFileLock(SPEND_LOCK, () => appendUnlocked(record));
}

/** Writes the log atomically (temp file, then rename), so a crash never leaves half a log. Caller holds the lock. */
function appendUnlocked(record: AtlasSpendRecord): AtlasSpendLog {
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
  /** Images the operation produces (1 for a pose, targetCameras.length for a render): sets the worst-case floor. */
  frames: number;
  timeoutSeconds: number;
  /** Where the submission and final operation JSON go (kind-specific, so nothing overwrites). */
  submitFile: string;
}): TrackedResult {
  const { frames, ...recordInput } = input;
  const floorUsd = atlasFloorUsd(frames);
  const marbleCreditsBefore = marbleCredits();
  const idempotencyKey = randomUUID();
  mkdirSync(RUNS, { recursive: true });
  // Check and start record under one lock, so a second process sees this operation's worst case before it checks.
  const before = withFileLock(SPEND_LOCK, () => {
    const decision = decideAtlasOperation(readSpendLog(), input.worstCaseUsd, floorUsd);
    if (!decision.ok) throw new AtlasRefused(refusal(decision.reason, decision.spentUsd, input.worstCaseUsd, floorUsd));
    const record = startRecord({ ...recordInput, idempotencyKey, ts: now(), marbleCreditsBefore });
    appendUnlocked(record);
    return record;
  });
  const settle = (current: AtlasSpendRecord, outcome: Omit<Parameters<typeof settleRecord>[1], "marbleCreditsAfter">) =>
    appendSpend(settleRecord(current, { ...outcome, marbleCreditsAfter: marbleCredits() }));

  const settleFailed = (current: AtlasSpendRecord, operationId: string | null, note: string, op?: Json): never => {
    settle(current, { status: "failed", operationId, credits: op ? findCredits(op) : null, ts: now(), note });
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

  const log = settle(running, { status: "succeeded", operationId, credits: findCredits(op), ts: now() });
  return { op, operationId, record: log.records.at(-1)! };
}

/** The refusal a guard decision prints. */
export function refusal(reason: "cap" | "estimate" | "floor", spent: number, worstCaseUsd: number, floorUsd: number): string {
  if (reason === "cap") {
    return `refused: $${spent.toFixed(3)} logged plus a $${worstCaseUsd.toFixed(3)} worst case passes the $${ATLAS_EVAL_CAP_USD} Atlas pot`;
  }
  if (reason === "floor") {
    return `refused: a $${worstCaseUsd.toFixed(3)} worst case is below the $${floorUsd.toFixed(3)} floor for this many frames (program.md, Budget)`;
  }
  return "refused: no worst-case estimate above zero (check the platform rate card and pass --usd-estimate)";
}

/**
 * The Marble World API's remaining_credits (a free GET), or null without WORLD_LABS_API_KEY or on any error. Run in a
 * child process so this module stays synchronous; the key reaches it through the environment, never argv or output.
 */
function marbleCredits(): number | null {
  if (!process.env.WORLD_LABS_API_KEY) return null;
  const script = `fetch("https://api.worldlabs.ai/marble/v1/credits",{headers:{"WLT-Api-Key":process.env.WORLD_LABS_API_KEY}})` +
    `.then((r)=>r.ok?r.json():null).then((j)=>console.log(typeof j?.remaining_credits==="number"?j.remaining_credits:"null"))` +
    `.catch(()=>console.log("null"))`;
  const result = spawnSync(process.execPath, ["-e", script], { encoding: "utf8", timeout: 15_000, stdio: ["ignore", "pipe", "ignore"] });
  const value = Number(result.stdout?.trim());
  return result.status === 0 && Number.isFinite(value) ? value : null;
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
