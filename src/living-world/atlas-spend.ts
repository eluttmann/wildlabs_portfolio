/**
 * Atlas spend log: our own ledger of every Atlas operation, kept beside World Labs' Usage page because neither the
 * CLI nor the API exposes a credits balance or per-operation cost (docs.atlas.worldlabs.ai/billing.md: balances live
 * under Settings → Developer Platform, usage shows on the Usage page minutes later). Each operation appends a record
 * before it is submitted (counted at its worst case) and another after (reported credits, or the estimate kept and
 * marked so). Records are never edited; the latest record per entry counts. Pure functions: the script does the I/O.
 */
import { ATLAS_CREDITS_PER_USD, ATLAS_EVAL_CAP_USD, atlasCreditsToUsd, decideAtlasRender } from "./cost.ts";

/**
 * Assumed cost of one images2PosedRGBD call. An assumption, not an upper bound: no Developer API rate is published,
 * so this borrows the dearest single-request rate billing.md lists (a Studio image edit, 125 credits). Reconcile the
 * logged poses against Settings → Usage and raise this, with headroom, if a pose turns out dearer.
 */
export const ATLAS_POSE_ASSUMED_USD = 0.125;

/**
 * Floor per rendered frame for a worst-case estimate: the cheapest per-image rate billing.md lists (an image upscale,
 * 10 credits). Rendering a new view is assumed to cost at least as much as upscaling one image. A lower bound on the
 * guess, not a rate: the real worst case comes from the platform rate card and must be at least this.
 */
export const ATLAS_MIN_USD_PER_FRAME = 0.01;

/**
 * The least a worst case may be for an operation producing `frames` images: one pose's assumed cost, or the frame
 * count times the per-frame floor if that is more (a 22-camera draft $0.22, a 216-camera final $2.16).
 */
export function atlasFloorUsd(frames: number): number {
  if (!Number.isInteger(frames) || frames < 1) throw new Error(`atlas floor: frames must be a whole number above zero`);
  return Math.max(ATLAS_POSE_ASSUMED_USD, Math.round(frames * ATLAS_MIN_USD_PER_FRAME * 1e6) / 1e6);
}

export type AtlasKind = "pose" | "draft" | "final";
export type AtlasStatus = "submitting" | "running" | "succeeded" | "failed";
export type AtlasCostSource = "reported" | "estimated" | "reconciled";

export interface AtlasSpendRecord {
  /** Our id for one operation, shared by its before and after records: `<run-id>/<attempt>` (e.g. s2-hero/draft-1). */
  entry: string;
  /** World Labs operation id, once submitted. */
  operationId: string | null;
  /** Sent with the submission, so an interrupted one can be retried or found without starting the task twice. */
  idempotencyKey: string | null;
  runId: string;
  task: string;
  kind: AtlasKind;
  status: AtlasStatus;
  ts: string;
  /** The most this operation was allowed to cost when the guard let it run. */
  worstCaseUsd: number;
  credits: number | null;
  usd: number;
  source: AtlasCostSource;
  note?: string;
  /** Marble World API remaining_credits read just before submission and after settling, when a key is loaded. */
  marbleCreditsBefore?: number | null;
  marbleCreditsAfter?: number | null;
}

export interface AtlasSpendLog {
  version: 1;
  records: AtlasSpendRecord[];
}

export function emptySpendLog(): AtlasSpendLog {
  return { version: 1, records: [] };
}

/** The record written before submission: nothing is known yet, so it counts at its worst case. */
export function startRecord(input: {
  entry: string;
  runId: string;
  task: string;
  kind: AtlasKind;
  worstCaseUsd: number;
  ts: string;
  idempotencyKey?: string;
  note?: string;
  marbleCreditsBefore?: number | null;
}): AtlasSpendRecord {
  return {
    ...input,
    idempotencyKey: input.idempotencyKey ?? null,
    operationId: null,
    status: "submitting",
    credits: Math.round(input.worstCaseUsd * ATLAS_CREDITS_PER_USD),
    usd: input.worstCaseUsd,
    source: "estimated",
  };
}

/** The record written once World Labs accepted the submission: it carries the operation id, still at worst case. */
export function submittedRecord(before: AtlasSpendRecord, input: { operationId: string; ts: string }): AtlasSpendRecord {
  return { ...before, status: "running", operationId: input.operationId, ts: input.ts };
}

/**
 * The record written after the operation finished or failed. Reported credits win; otherwise the worst case stands,
 * failed operations included (the billing page doesn't say failed tasks are free).
 */
export function settleRecord(
  before: AtlasSpendRecord,
  outcome: {
    status: "succeeded" | "failed";
    operationId: string | null;
    credits: number | null;
    ts: string;
    note?: string;
    marbleCreditsAfter?: number | null;
  },
): AtlasSpendRecord {
  const reported = outcome.credits !== null && Number.isFinite(outcome.credits) && outcome.credits >= 0;
  const { note, ...rest } = outcome;
  return {
    ...before,
    ...rest,
    operationId: outcome.operationId ?? before.operationId,
    credits: reported ? outcome.credits : before.credits,
    usd: reported ? atlasCreditsToUsd(outcome.credits as number) : before.worstCaseUsd,
    source: reported ? "reported" : "estimated",
    note: note ?? before.note,
  };
}

/** A figure read off the Usage page replaces an estimate. */
export function reconcileRecord(last: AtlasSpendRecord, input: { usd: number; ts: string; note: string }): AtlasSpendRecord {
  if (!Number.isFinite(input.usd) || input.usd < 0) throw new Error(`reconcile: usd must be a non-negative number`);
  return {
    ...last,
    ts: input.ts,
    usd: input.usd,
    credits: Math.round(input.usd * ATLAS_CREDITS_PER_USD),
    source: "reconciled",
    note: input.note,
  };
}

/** Appends a record, refusing a second start for an entry or an after-record for an entry that never started. */
export function appendRecord(log: AtlasSpendLog, record: AtlasSpendRecord): AtlasSpendLog {
  check(log);
  checkRecord(record);
  const known = log.records.some((r) => r.entry === record.entry);
  if (record.status === "submitting" && record.source === "estimated" && known) {
    throw new Error(`entry ${record.entry} is already in the spend log; use a new attempt`);
  }
  if (record.status !== "submitting" && !known) throw new Error(`entry ${record.entry} was never started`);
  return { version: 1, records: [...log.records, record] };
}

export function latestByEntry(records: AtlasSpendRecord[]): Map<string, AtlasSpendRecord> {
  const latest = new Map<string, AtlasSpendRecord>();
  for (const record of records) latest.set(record.entry, record);
  return latest;
}

/** Everything spent or committed: the latest record per entry, so pending operations count at their worst case. */
export function spentUsd(log: AtlasSpendLog): number {
  check(log);
  const total = [...latestByEntry(log.records).values()].reduce((sum, r) => sum + r.usd, 0);
  return Math.round(total * 1e6) / 1e6;
}

export type AtlasOperationDecision =
  | { ok: true; leftUsd: number; spentUsd: number }
  | { ok: false; reason: "cap" | "estimate" | "floor"; spentUsd: number };

/**
 * Whether the next operation, at its worst case, fits in the $5 pot after everything logged. The worst case must be
 * above zero and at least `floorUsd` (atlasFloorUsd for the operation's frame count).
 */
export function decideAtlasOperation(
  log: AtlasSpendLog,
  worstCaseUsd: number,
  floorUsd: number,
  capUsd = ATLAS_EVAL_CAP_USD,
): AtlasOperationDecision {
  const spent = spentUsd(log);
  return { ...decideAtlasRender(spent, worstCaseUsd, capUsd, floorUsd), spentUsd: spent };
}

/** Where an operation's cost may be reported. Explicit paths only, so a balance (remaining_credits) is never read as a cost. */
const CREDIT_PATHS = [
  ["cost", "total_credits"],
  ["usage", "credits"],
  ["metadata", "cost", "total_credits"],
  ["metadata", "usage", "credits"],
  ["response", "cost", "total_credits"],
] as const;

/** Credits an operation reports at one of CREDIT_PATHS; null when it reports none. */
export function findCredits(json: unknown): number | null {
  for (const keys of CREDIT_PATHS) {
    let value: unknown = json;
    for (const key of keys) value = value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  }
  return null;
}

/**
 * Files or folders in the run folders that show money was spent: a pose submission or a render attempt. If any exist
 * and spend.json doesn't, the log was lost or moved, and reading it as empty would reset the pot to $0.
 */
export function spendEvidence(runs: Array<{ run: string; entries: string[] }>): string[] {
  return runs.flatMap(({ run, entries }) =>
    entries.filter((e) => e === "pose-submit.json" || /^(draft|final)-\d+$/.test(e)).map((e) => `${run}/${e}`));
}

/** The next attempt folder for a render kind in a run folder: draft-1, draft-2, final-1… */
export function attemptFolder(existing: string[], kind: Exclude<AtlasKind, "pose">): string {
  const pattern = new RegExp(`^${kind}-(\\d+)$`);
  const highest = existing.reduce((max, name) => Math.max(max, Number(pattern.exec(name)?.[1] ?? 0)), 0);
  return `${kind}-${highest + 1}`;
}

function check(log: AtlasSpendLog): void {
  if (!log || log.version !== 1 || !Array.isArray(log.records)) throw new Error("spend log: unknown version or shape");
  log.records.forEach(checkRecord);
}

function checkRecord(record: AtlasSpendRecord): void {
  if (typeof record.entry !== "string" || record.entry === "") throw new Error("spend record: missing entry");
  if (!Number.isFinite(record.usd) || record.usd < 0) throw new Error(`spend record ${record.entry}: bad usd`);
  if (!Number.isFinite(record.worstCaseUsd) || !(record.worstCaseUsd > 0)) {
    throw new Error(`spend record ${record.entry}: bad worstCaseUsd`);
  }
}
