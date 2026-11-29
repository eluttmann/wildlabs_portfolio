// The Atlas spend log (runs/atlas/spend.json): show it, backfill a pose run before the log existed, or reconcile an
// estimate with the figure on the World Labs Usage page (Settings → Usage, grouped by task or API key).
//
//   node scripts/living-world/atlas-spend.mts                                   # total and one line per operation
//   node scripts/living-world/atlas-spend.mts backfill-pose <run-id> [...]      # a pose run with no spend record
//   node scripts/living-world/atlas-spend.mts reconcile <entry> <usd> "<note>"   # e.g. s1-hero/pose 0.02 "Usage, Nov 29"
//
// No keys needed: it reads and writes local files only.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  ATLAS_POSE_WORST_CASE_USD,
  latestByEntry,
  reconcileRecord,
  settleRecord,
  spentUsd,
  startRecord,
} from "../../src/living-world/atlas-spend.ts";
import { ATLAS_EVAL_CAP_USD } from "../../src/living-world/cost.ts";
import { appendSpend, findCredits, idOf, type Json, readSpendLog, RUNS, SPEND_FILE } from "./atlas-ops.mts";

const [command = "show", ...args] = process.argv.slice(2);

if (command === "backfill-pose") {
  if (args.length === 0) stop("backfill-pose needs at least one run id");
  for (const runId of args) {
    const entry = `${runId}/pose`;
    if (readSpendLog().records.some((r) => r.entry === entry)) {
      console.log(`[atlas-spend] ${entry} already logged; skipped`);
      continue;
    }
    const file = path.join(RUNS, runId, "pose-submit.json");
    if (!existsSync(file)) stop(`no ${path.relative(RUNS, file)}`);
    const op = JSON.parse(readFileSync(file, "utf8")) as Json;
    const created = typeof op.createdAtSecs === "number" ? new Date(op.createdAtSecs * 1000).toISOString() : new Date().toISOString();
    const note = "backfilled Nov 29 from pose-submit.json; the operation reports no cost, so the pose worst case stands";
    const before = startRecord({ entry, runId, task: "images2PosedRGBD", kind: "pose", worstCaseUsd: ATLAS_POSE_WORST_CASE_USD, ts: created, note });
    appendSpend(before);
    appendSpend(settleRecord(before, {
      status: op.error ? "failed" : "succeeded",
      operationId: idOf(op),
      credits: findCredits(op),
      ts: created,
    }));
    console.log(`[atlas-spend] backfilled ${entry} (operation ${idOf(op)})`);
  }
} else if (command === "reconcile") {
  const [entry, usd, note] = args;
  if (!entry || !usd || !note) stop('reconcile needs <entry> <usd> "<note>"');
  const last = latestByEntry(readSpendLog().records).get(entry);
  if (!last) stop(`no entry ${entry} in the spend log`);
  appendSpend(reconcileRecord(last, { usd: Number(usd), ts: new Date().toISOString(), note }));
  console.log(`[atlas-spend] reconciled ${entry} at $${Number(usd).toFixed(3)}`);
} else if (command !== "show") {
  stop(`unknown command ${command}`);
}

const log = readSpendLog();
const spent = spentUsd(log);
for (const r of latestByEntry(log.records).values()) {
  console.log(`  ${r.entry.padEnd(24)} ${r.task.padEnd(18)} ${r.status.padEnd(10)} $${r.usd.toFixed(3)} ${r.source}`);
}
console.log(`[atlas-spend] $${spent.toFixed(3)} of $${ATLAS_EVAL_CAP_USD} logged, $${(ATLAS_EVAL_CAP_USD - spent).toFixed(3)} left ` +
  `(${log.records.length} records in ${path.basename(SPEND_FILE)})`);

function stop(message: string): never {
  console.error(`[atlas-spend] ${message}`);
  process.exit(1);
}
