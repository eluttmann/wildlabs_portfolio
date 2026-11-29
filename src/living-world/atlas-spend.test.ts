import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ATLAS_POSE_WORST_CASE_USD,
  type AtlasSpendLog,
  appendRecord,
  attemptFolder,
  decideAtlasOperation,
  emptySpendLog,
  latestByEntry,
  reconcileRecord,
  settleRecord,
  spentUsd,
  startRecord,
  submittedRecord,
} from "./atlas-spend.ts";

const T0 = "2026-11-29T10:00:00.000Z";
const T1 = "2026-11-29T10:05:00.000Z";

function started(entry: string, kind: "pose" | "draft" | "final", worstCaseUsd: number) {
  return startRecord({ entry, runId: "s2-hero", task: kind === "pose" ? "images2PosedRGBD" : "atlasGenerate", kind, worstCaseUsd, ts: T0 });
}

test("an operation logs a record before it runs, counted at its worst case until it settles", () => {
  const log = appendRecord(emptySpendLog(), started("s2-hero/draft-1", "draft", 1.2));
  assert.equal(log.records.length, 1);
  assert.equal(log.records[0].status, "submitting");
  assert.equal(log.records[0].source, "estimated");
  assert.equal(spentUsd(log), 1.2);
});

test("after it runs, a second record for the same entry replaces the first in the total, keeping both in the log", () => {
  const before = started("s2-hero/final-1", "final", 3);
  const after = settleRecord(before, { status: "succeeded", operationId: "op1", credits: 2_400, ts: T1 });
  const log = appendRecord(appendRecord(emptySpendLog(), before), after);
  assert.equal(log.records.length, 2);
  assert.deepEqual(
    { usd: after.usd, credits: after.credits, source: after.source, operationId: after.operationId },
    { usd: 2.4, credits: 2_400, source: "reported", operationId: "op1" },
  );
  assert.equal(spentUsd(log), 2.4);
  assert.equal(latestByEntry(log.records).size, 1);
});

test("a submitted operation logs its operation id and still counts at its worst case", () => {
  const before = started("s2-hero/draft-1", "draft", 1.5);
  const running = submittedRecord(before, { operationId: "op9", ts: T1 });
  const log = appendRecord(appendRecord(emptySpendLog(), before), running);
  assert.equal(running.status, "running");
  assert.equal(spentUsd(log), 1.5);
  const after = settleRecord(running, { status: "succeeded", operationId: null, credits: 900, ts: T1 });
  assert.equal(after.operationId, "op9");
  assert.equal(spentUsd(appendRecord(log, after)), 0.9);
});

test("with no credits reported, the settled record keeps the worst-case estimate and says so", () => {
  const after = settleRecord(started("e", "draft", 0.8), { status: "succeeded", operationId: "op2", credits: null, ts: T1 });
  assert.equal(after.source, "estimated");
  assert.equal(after.usd, 0.8);
  assert.equal(after.credits, 800);
});

test("the total includes pose operations and operations that failed after submission", () => {
  let log = emptySpendLog();
  const pose = started("s2-hero/pose", "pose", ATLAS_POSE_WORST_CASE_USD);
  log = appendRecord(log, pose);
  log = appendRecord(log, settleRecord(pose, { status: "succeeded", operationId: "p", credits: null, ts: T1 }));
  const failed = started("s2-hero/draft-1", "draft", 1);
  log = appendRecord(log, failed);
  log = appendRecord(log, settleRecord(failed, { status: "failed", operationId: "f", credits: null, ts: T1, note: "timed out" }));
  assert.equal(spentUsd(log), ATLAS_POSE_WORST_CASE_USD + 1);
});

test("a reconciled figure from the Usage page overrides an estimate", () => {
  const before = started("e", "pose", ATLAS_POSE_WORST_CASE_USD);
  const after = settleRecord(before, { status: "succeeded", operationId: "p", credits: null, ts: T1 });
  let log = appendRecord(appendRecord(emptySpendLog(), before), after);
  log = appendRecord(log, reconcileRecord(after, { usd: 0.02, ts: T1, note: "Usage page, Nov 29" }));
  assert.equal(spentUsd(log), 0.02);
  assert.equal(log.records.at(-1)?.source, "reconciled");
});

test("negative: an after-record for an entry that was never started is rejected", () => {
  const orphan = settleRecord(started("ghost", "draft", 1), { status: "succeeded", operationId: "x", credits: null, ts: T1 });
  assert.throws(() => appendRecord(emptySpendLog(), orphan), /never started/);
});

test("negative: a second start for an entry already in the log is rejected, so attempts can't overwrite each other", () => {
  const log = appendRecord(emptySpendLog(), started("s2-hero/draft-1", "draft", 1));
  assert.throws(() => appendRecord(log, started("s2-hero/draft-1", "draft", 1)), /already/);
});

test("the guard allows an operation whose worst case fits inside what's left of $5 after the logged total", () => {
  const log = appendRecord(emptySpendLog(), started("a", "final", 3));
  assert.deepEqual(decideAtlasOperation(log, 2), { ok: true, leftUsd: 0, spentUsd: 3 });
});

test("negative: the guard refuses when the logged total plus the next worst case passes $5", () => {
  let log = emptySpendLog();
  const pose = started("p", "pose", 0.1);
  log = appendRecord(log, pose);
  log = appendRecord(log, settleRecord(pose, { status: "failed", operationId: "x", credits: null, ts: T1 }));
  log = appendRecord(log, started("a", "final", 4));
  assert.deepEqual(decideAtlasOperation(log, 1), { ok: false, reason: "cap", spentUsd: 4.1 });
  assert.deepEqual(decideAtlasOperation(emptySpendLog(), Number.NaN), { ok: false, reason: "estimate", spentUsd: 0 });
});

test("negative: a log from another version or with a bad record is refused rather than read as zero", () => {
  assert.throws(() => spentUsd({ version: 2, records: [] } as unknown as AtlasSpendLog), /version/);
  const bad = { version: 1, records: [{ ...started("a", "draft", 1), usd: Number.NaN }] } as AtlasSpendLog;
  assert.throws(() => spentUsd(bad), /usd/);
});

test("each render attempt gets its own folder, so a draft never overwrites a final or an earlier draft", () => {
  assert.equal(attemptFolder([], "draft"), "draft-1");
  assert.equal(attemptFolder(["draft-1", "final-1", "pose", "draft-3"], "draft"), "draft-4");
  assert.equal(attemptFolder(["draft-1", "draft-2"], "final"), "final-1");
});
