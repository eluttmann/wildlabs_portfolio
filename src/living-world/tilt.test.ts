import { test } from "node:test";
import assert from "node:assert/strict";
import { keysForTilt, keyTransitions, type GenieKey } from "./tilt.ts";

const neutral = { beta: 40, gamma: 0 };
const none = new Set<GenieKey>();

test("holding the phone at its starting angle sends nothing", () => {
  assert.deepEqual([...keysForTilt(neutral, neutral, none)], []);
});

test("tipping the top away rides forward; toward you backs up", () => {
  assert.deepEqual([...keysForTilt({ beta: 25, gamma: 0 }, neutral, none)], ["key_w"]);
  assert.deepEqual([...keysForTilt({ beta: 55, gamma: 0 }, neutral, none)], ["key_s"]);
});

test("leaning turns the camera, and combines with riding forward", () => {
  assert.deepEqual([...keysForTilt({ beta: 25, gamma: 20 }, neutral, none)].sort(), ["arrow_right", "key_w"]);
  assert.deepEqual([...keysForTilt({ beta: 40, gamma: -20 }, neutral, none)], ["arrow_left"]);
});

test("negative: small wobbles inside the dead zone send nothing", () => {
  assert.deepEqual([...keysForTilt({ beta: 31, gamma: 9 }, neutral, none)], []);
});

test("hysteresis: a held key stays held at 9 degrees and releases below 7", () => {
  const held = new Set<GenieKey>(["key_w"]);
  assert.deepEqual([...keysForTilt({ beta: 31, gamma: 0 }, neutral, held)], ["key_w"]);
  assert.deepEqual([...keysForTilt({ beta: 34, gamma: 0 }, neutral, held)], []);
});

test("transitions send each change once", () => {
  const prev = new Set<GenieKey>(["key_w", "arrow_left"]);
  const next = new Set<GenieKey>(["key_w", "arrow_right"]);
  assert.deepEqual(keyTransitions(prev, next), { down: ["arrow_right"], up: ["arrow_left"] });
  assert.deepEqual(keyTransitions(next, next), { down: [], up: [] });
});
