import { test } from "node:test";
import assert from "node:assert/strict";
import { createKeyboardMapper, genieKeyForCode } from "./keyboard.ts";

test("W/A/S/D and the arrows map to Genie keys; other keys are ignored", () => {
  assert.equal(genieKeyForCode("KeyW"), "key_w");
  assert.equal(genieKeyForCode("KeyA"), "key_a");
  assert.equal(genieKeyForCode("KeyS"), "key_s");
  assert.equal(genieKeyForCode("KeyD"), "key_d");
  assert.equal(genieKeyForCode("ArrowUp"), "arrow_up");
  assert.equal(genieKeyForCode("ArrowDown"), "arrow_down");
  assert.equal(genieKeyForCode("ArrowLeft"), "arrow_left");
  assert.equal(genieKeyForCode("ArrowRight"), "arrow_right");
  assert.equal(genieKeyForCode("KeyQ"), null);
  assert.equal(genieKeyForCode("Space"), null);
});

test("a press sends key_down once and the release sends key_up", () => {
  const keys = createKeyboardMapper();
  assert.deepEqual(keys.down("KeyW", false), { action: "key_down", input: "key_w" });
  assert.deepEqual(keys.up("KeyW"), { action: "key_up", input: "key_w" });
});

test("negative: OS key repeat never sends a second key_down", () => {
  const keys = createKeyboardMapper();
  assert.ok(keys.down("ArrowRight", false));
  assert.equal(keys.down("ArrowRight", true), null);
  // Some browsers drop the repeat flag; a key already held is still a repeat.
  assert.equal(keys.down("ArrowRight", false), null);
  assert.deepEqual(keys.up("ArrowRight"), { action: "key_up", input: "arrow_right" });
});

test("negative: a release without a press, or of an unmapped key, sends nothing", () => {
  const keys = createKeyboardMapper();
  assert.equal(keys.up("KeyW"), null);
  assert.equal(keys.down("KeyQ", false), null);
  assert.equal(keys.up("KeyQ"), null);
});

test("two keys can be held together, each released on its own", () => {
  const keys = createKeyboardMapper();
  keys.down("KeyW", false);
  keys.down("ArrowLeft", false);
  assert.deepEqual([...keys.held()].sort(), ["arrow_left", "key_w"]);
  assert.deepEqual(keys.up("KeyW"), { action: "key_up", input: "key_w" });
  assert.deepEqual([...keys.held()], ["arrow_left"]);
});

test("releaseAll lets go of every held key, for blur and ride end", () => {
  const keys = createKeyboardMapper();
  keys.down("KeyW", false);
  keys.down("KeyD", false);
  const ups = keys.releaseAll();
  assert.deepEqual(
    ups.map((e) => e.input).sort(),
    ["key_d", "key_w"],
  );
  assert.ok(ups.every((e) => e.action === "key_up"));
  assert.equal(keys.held().size, 0);
  assert.deepEqual(keys.releaseAll(), []);
});
