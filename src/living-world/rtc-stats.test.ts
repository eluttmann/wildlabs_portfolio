import { test } from "node:test";
import assert from "node:assert/strict";
import { summariseRideStats } from "./rtc-stats.ts";

test("reads round trip, average buffer delay, frame rate and freezes from a stats report", () => {
  const stats = summariseRideStats([
    { type: "inbound-rtp", kind: "audio", jitterBufferDelay: 9, jitterBufferEmittedCount: 10 },
    { type: "inbound-rtp", kind: "video", jitterBufferDelay: 6, jitterBufferEmittedCount: 120, framesPerSecond: 24, framesDropped: 2, freezeCount: 1 },
    { type: "candidate-pair", nominated: false, currentRoundTripTime: 0.5 },
    { type: "candidate-pair", nominated: true, currentRoundTripTime: 0.042 },
  ]);
  assert.deepEqual(stats, { roundTripMs: 42, bufferDelayMs: 50, framesPerSecond: 24, framesDropped: 2, freezes: 1 });
});

test("negative: an empty or partial report gives nulls, never NaN", () => {
  assert.deepEqual(summariseRideStats([]), {
    roundTripMs: null,
    bufferDelayMs: null,
    framesPerSecond: null,
    framesDropped: null,
    freezes: null,
  });
  const partial = summariseRideStats([{ type: "inbound-rtp", kind: "video", jitterBufferDelay: 3, jitterBufferEmittedCount: 0 }]);
  assert.equal(partial.bufferDelayMs, null);
});
