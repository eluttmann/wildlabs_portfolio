import { test } from "node:test";
import assert from "node:assert/strict";
import { EVAL_CAPTURES_MS, EVAL_RIDE } from "./eval-ride.ts";
import { evalTimeline } from "./eval-timeline.ts";

test("the eval timeline plays every ride step and every capture, in time order", () => {
  const timeline = evalTimeline(EVAL_RIDE, EVAL_CAPTURES_MS);
  assert.equal(timeline.length, EVAL_RIDE.length + EVAL_CAPTURES_MS.length);
  for (let i = 1; i < timeline.length; i++) assert.ok(timeline[i].atMs >= timeline[i - 1].atMs);
  const captures = timeline.filter((t) => t.kind === "capture");
  assert.deepEqual(
    captures.map((c) => (c.kind === "capture" ? c.frame : 0)),
    [1, 2, 3, 4, 5],
  );
  assert.deepEqual(captures.map((c) => c.atMs), [...EVAL_CAPTURES_MS]);
  assert.equal(timeline.at(-1)?.kind, "end");
});

test("at the same moment, ride steps keep their order and come before a capture", () => {
  const timeline = evalTimeline(
    [
      { atMs: 100, kind: "key_up", key: "key_w" },
      { atMs: 100, kind: "key_down", key: "arrow_right" },
      { atMs: 200, kind: "end" },
    ],
    [100],
  );
  assert.deepEqual(
    timeline.map((t) => t.kind),
    ["key_up", "key_down", "capture", "end"],
  );
});
