import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmed, decide, mad, median, meetsNetworkTarget, meetsTarget, shouldStop, summarize, type Run, type Summary } from "./decide.ts";

const run = (over: Partial<Run> = {}): Run => ({
  photoMs: 18000,
  firstSplatMs: 9000,
  readyMs: 18000,
  fullMs: 70000,
  fps: 60,
  similarity: 0.97,
  ...over,
});

const steady = (over: Partial<Run> = {}): Summary => summarize([run(over), run(over), run(over)]);

test("median and MAD", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(mad([1, 2, 3, 4, 100]), 1);
  assert.throws(() => median([]), RangeError);
});

test("noise never drops below the floor, and widens with a spread-out run", () => {
  assert.equal(steady().noise.firstSplatMs, 500);
  const spread = summarize([run({ firstSplatMs: 8000 }), run({ firstSplatMs: 9000 }), run({ firstSplatMs: 10000 })]);
  assert.equal(spread.noise.firstSplatMs, 2000);
});

test("a photo missing from any run counts as no photo", () => {
  assert.equal(summarize([run(), run({ photoMs: null })]).median.photoMs, null);
});

test("the first result is the baseline", () => {
  assert.equal(decide(null, steady(), 0.95).verdict, "keep");
});

test("keep when the main score beats the noise", () => {
  assert.equal(decide(steady(), steady({ firstSplatMs: 8400 }), 0.95).verdict, "keep");
});

test("negative: a gain inside the noise is reverted", () => {
  assert.equal(decide(steady(), steady({ firstSplatMs: 8600 }), 0.95).verdict, "revert");
});

test("negative: the same build drifting between sessions (Dec 13 A/A) is not a change either way", () => {
  const drifted = steady({ firstSplatMs: 9320, photoMs: 18720, fullMs: 73400 });
  assert.equal(decide(steady(), drifted, 0.95).verdict, "revert");
  assert.deepEqual(decide(steady(), drifted, 0.95).reasons, ["no improvement beyond the noise"]);
});

test("negative: a faster world that changes the arrival view is reverted", () => {
  const v = decide(steady(), steady({ firstSplatMs: 2000, similarity: 0.8 }), 0.95);
  assert.equal(v.verdict, "revert");
  assert.match(v.reasons[0], /arrival view changed/);
});

test("negative: a faster first frame that slows the full world is reverted", () => {
  assert.equal(decide(steady(), steady({ firstSplatMs: 5000, fullMs: 80000 }), 0.95).verdict, "revert");
});

test("negative: losing the frame rate is reverted", () => {
  assert.equal(decide(steady(), steady({ firstSplatMs: 5000, fps: 40 }), 0.95).verdict, "revert");
});

test("negative: a candidate that stops the photo showing is reverted", () => {
  assert.equal(decide(steady(), steady({ firstSplatMs: 5000, photoMs: null }), 0.95).verdict, "revert");
});

test("a photo-first arrival is kept on the photo alone while the main score holds", () => {
  const v = decide(steady(), steady({ photoMs: 600 }), 0.95);
  assert.equal(v.verdict, "keep");
  assert.match(v.reasons[0], /photoMs/);
});

test("negative: a secondary gain doesn't count once that timing already meets its target", () => {
  const best = steady({ photoMs: 800 });
  assert.equal(decide(best, steady({ photoMs: 300 }), 0.95).verdict, "revert");
});

test("the target needs every criterion", () => {
  const good = steady({ photoMs: 700, firstSplatMs: 2500, fullMs: 9000, fps: 58, similarity: 0.97 });
  assert.equal(meetsTarget(good, 0.95), true);
  assert.equal(meetsTarget(steady({ photoMs: 700, firstSplatMs: 2500, fullMs: 9000, fps: 50 }), 0.95), false);
  assert.equal(meetsTarget(steady({ photoMs: null, firstSplatMs: 2500, fullMs: 9000 }), 0.95), false);
});

test("the full-world target is judged on the real network, not on throttled Fast 4G", () => {
  assert.equal(meetsTarget(steady({ photoMs: 700, firstSplatMs: 2500, fullMs: 70000, fps: 58 }), 0.95), true);
  assert.equal(meetsNetworkTarget(steady({ fullMs: 9000 })), true);
  assert.equal(meetsNetworkTarget(steady({ fullMs: 12000 })), false);
});

test("stop on target, on the try limit, or after four reverts in a row", () => {
  const good = steady({ photoMs: 700, firstSplatMs: 2500, fullMs: 9000, fps: 58 });
  assert.equal(shouldStop([], good, 0.95), "target");
  assert.equal(shouldStop(Array(12).fill("keep"), steady(), 0.95), "tries");
  assert.equal(shouldStop(["keep", "revert", "revert", "revert", "revert"], steady(), 0.95), "stalled");
  assert.equal(shouldStop(["revert", "keep", "revert", "revert", "revert"], steady(), 0.95), null);
});

test("a network run confirms unless it is clearly worse", () => {
  assert.equal(confirmed(null, steady()), true);
  assert.equal(confirmed(steady(), steady({ firstSplatMs: 9400 })), true);
  assert.equal(confirmed(steady(), steady({ firstSplatMs: 12000 })), false);
});
