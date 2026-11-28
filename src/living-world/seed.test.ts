import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSeed, jpegSize, MAX_SEED_BYTES } from "./seed.ts";

/** A minimal JPEG header: SOI, an APP0 segment, then SOF0 with the given size. Enough for the size reader. */
function fakeJpeg(width: number, height: number, padTo = 0): Uint8Array {
  const head = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00];
  const sof = [0xff, 0xc0, 0x00, 0x0b, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x01, 0x01, 0x11, 0x00];
  const bytes = new Uint8Array(Math.max(padTo, head.length + sof.length + 2));
  bytes.set([...head, ...sof]);
  bytes.set([0xff, 0xd9], bytes.length - 2);
  return bytes;
}

test("reads a JPEG's width and height from its frame header", () => {
  assert.deepEqual(jpegSize(fakeJpeg(1280, 720)), { width: 1280, height: 720 });
  assert.equal(jpegSize(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null);
});

test("a 16:9 JPEG under 48 KB is a valid seed", () => {
  assert.deepEqual(checkSeed(fakeJpeg(1280, 720)), { ok: true });
  assert.deepEqual(checkSeed(fakeJpeg(640, 360)), { ok: true });
});

test("negative: too big for the WebRTC data channel, the wrong shape, or not a JPEG", () => {
  assert.deepEqual(checkSeed(fakeJpeg(1280, 720, MAX_SEED_BYTES + 1)), { ok: false, reason: "too_big" });
  assert.deepEqual(checkSeed(fakeJpeg(1024, 1024)), { ok: false, reason: "not_16_9" });
  assert.deepEqual(checkSeed(new Uint8Array([1, 2, 3])), { ok: false, reason: "not_jpeg" });
});
