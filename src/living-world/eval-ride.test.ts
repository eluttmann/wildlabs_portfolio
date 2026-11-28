import { test } from "node:test";
import assert from "node:assert/strict";
import { EVAL_CAPTURES_MS, EVAL_RIDE } from "./eval-ride.ts";
import { EVAL_CAPS } from "./cost.ts";

test("steps are in time order and end with a single end step", () => {
  const times = EVAL_RIDE.map((step) => step.atMs);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
  assert.equal(EVAL_RIDE.filter((step) => step.kind === "end").length, 1);
  assert.equal(EVAL_RIDE.at(-1)?.kind, "end");
});

test("every key pressed is released before the end", () => {
  const held = new Set<string>();
  for (const step of EVAL_RIDE) {
    if (step.kind === "key_down") {
      assert.ok(!held.has(step.key), `${step.key} pressed twice`);
      held.add(step.key);
    }
    if (step.kind === "key_up") {
      assert.ok(held.delete(step.key), `${step.key} released without a press`);
    }
  }
  assert.equal(held.size, 0);
});

test("guardrail: the scripted ride fits inside one eval ride, and captures fall inside it", () => {
  const endMs = EVAL_RIDE.at(-1)!.atMs;
  assert.ok(endMs <= EVAL_CAPS.rideSeconds * 1_000);
  assert.ok(EVAL_CAPTURES_MS.every((ms) => ms > 0 && ms < endMs));
  assert.equal(EVAL_CAPTURES_MS.length, 5);
});
