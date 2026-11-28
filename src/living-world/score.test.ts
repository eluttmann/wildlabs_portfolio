import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, frameScore, runScore, shouldStop, WEIGHTS, type FrameScore } from "./score.ts";

const flat = (grade: number): FrameScore => ({
  fidelity: grade,
  coherence: grade,
  quality: grade,
  aliveness: grade,
  control: grade,
  direction: grade,
});

test("weights sum to one", () => {
  const sum = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

test("a frame graded 7 everywhere scores 7, and ungraded criteria are left out", () => {
  assert.equal(frameScore(flat(7)), 7);
  assert.equal(frameScore({ ...flat(8), aliveness: null, control: null }), 8);
});

test("negative: grades outside 1 to 10, or no grades at all, are rejected", () => {
  assert.throws(() => frameScore({ ...flat(7), fidelity: 11 }), RangeError);
  assert.throws(
    () => frameScore({ fidelity: null, coherence: null, quality: null, aliveness: null, control: null, direction: null }),
    RangeError,
  );
  assert.throws(() => runScore([]), RangeError);
});

test("a run averages its frames", () => {
  assert.equal(runScore([flat(6), flat(8)]), 7);
});

test("keep only when the candidate clears the noise margin", () => {
  assert.equal(decide(null, 5, 0.3), "keep");
  assert.equal(decide(6.1, 6.3, 0.3), "revert");
  assert.equal(decide(6.1, 7.4, 0.3), "keep");
});

test("stop at the target, or after two rounds with no keep", () => {
  assert.equal(shouldStop(["keep"], 7.6, 7.5), true);
  assert.equal(shouldStop(["keep", "revert"], 6.8, 7.5), false);
  assert.equal(shouldStop(["keep", "revert", "revert"], 6.8, 7.5), true);
});
