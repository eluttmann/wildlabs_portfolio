/**
 * Seed images for Genie's world_setup. WebRTC data channels cap a message at 64 KB and base64 adds a third, so seeds
 * are JPEGs under 48 KB, 16:9 (1280×720 or 640×360) to match Genie's output.
 */

export const MAX_SEED_BYTES = 48 * 1024;

export type SeedCheck = { ok: true } | { ok: false; reason: "not_jpeg" | "too_big" | "not_16_9" };

/** Width and height from a JPEG's start-of-frame marker, or null if it isn't a readable JPEG. */
export function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    // SOF0..SOF15, except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: (bytes[i + 5] << 8) | bytes[i + 6], width: (bytes[i + 7] << 8) | bytes[i + 8] };
    }
    i += 2 + length;
  }
  return null;
}

export function checkSeed(bytes: Uint8Array): SeedCheck {
  const size = jpegSize(bytes);
  if (!size) return { ok: false, reason: "not_jpeg" };
  if (bytes.length > MAX_SEED_BYTES) return { ok: false, reason: "too_big" };
  if (Math.abs(size.width / size.height - 16 / 9) > 0.01) return { ok: false, reason: "not_16_9" };
  return { ok: true };
}
