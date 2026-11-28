import { test } from "node:test";
import assert from "node:assert/strict";
import { decideRide, EVAL_CAPS, genieCostUsd, GENIE_USD_PER_SECOND, recordRide, VISITOR_CAPS } from "./cost.ts";

test("a second of Genie costs about 10 cents", () => {
  assert.ok(Math.abs(GENIE_USD_PER_SECOND - 0.1008) < 1e-9);
  assert.ok(Math.abs(genieCostUsd(30) - 3.024) < 1e-9);
});

test("a fresh month grants a full 30-second visitor ride", () => {
  assert.deepEqual(decideRide({ monthUsd: 0, daySeconds: 0 }, VISITOR_CAPS), { ok: true, seconds: 30 });
});

test("negative: the month stops at $90, below Google's $100 cap", () => {
  assert.deepEqual(decideRide({ monthUsd: 89.5, daySeconds: 0 }, VISITOR_CAPS), { ok: false, reason: "month" });
});

test("negative: a used-up day refuses even with money left", () => {
  const decision = decideRide({ monthUsd: 10, daySeconds: VISITOR_CAPS.daySeconds }, VISITOR_CAPS);
  assert.deepEqual(decision, { ok: false, reason: "day" });
});

test("a nearly used day grants a shorter ride, never a stub under the minimum", () => {
  const left = 15;
  const decision = decideRide({ monthUsd: 0, daySeconds: VISITOR_CAPS.daySeconds - left }, VISITOR_CAPS);
  assert.deepEqual(decision, { ok: true, seconds: left });
  const stub = decideRide({ monthUsd: 0, daySeconds: VISITOR_CAPS.daySeconds - 5 }, VISITOR_CAPS);
  assert.equal(stub.ok, false);
});

test("guardrail: granted seconds never cost more than the month has left", () => {
  for (let spent = 0; spent <= 95; spent += 0.37) {
    const decision = decideRide({ monthUsd: spent, daySeconds: 0 }, VISITOR_CAPS);
    if (decision.ok) assert.ok(spent + genieCostUsd(decision.seconds) <= VISITOR_CAPS.monthUsd + 1e-9);
  }
});

test("the eval budget allows about five scripted rides per round for two rounds", () => {
  let ledger = { monthUsd: 0, daySeconds: 0 };
  let rides = 0;
  for (let decision = decideRide(ledger, EVAL_CAPS); decision.ok; decision = decideRide(ledger, EVAL_CAPS)) {
    ledger = recordRide(ledger, decision.seconds);
    rides += 1;
  }
  assert.ok(rides >= 4 && rides <= 5, `got ${rides} rides`);
  assert.ok(ledger.monthUsd <= EVAL_CAPS.monthUsd);
});
