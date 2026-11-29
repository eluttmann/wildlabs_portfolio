/**
 * The fixed scripted ride every Genie eval runs, so scores are comparable across rounds: the same key presses at the
 * same times, the same mid-ride prompt, frames captured at the same moments. Times are milliseconds after the first
 * frame arrives.
 */
import type { GenieKey } from "./tilt.ts";

export type RideStep =
  | { atMs: number; kind: "key_down" | "key_up"; key: GenieKey }
  | { atMs: number; kind: "prompt"; text: string }
  | { atMs: number; kind: "end" };

export const EVAL_RIDE: readonly RideStep[] = [
  { atMs: 0, kind: "key_down", key: "key_w" },
  { atMs: 5_000, kind: "key_up", key: "key_w" },
  { atMs: 5_000, kind: "key_down", key: "arrow_right" },
  { atMs: 7_000, kind: "key_up", key: "arrow_right" },
  { atMs: 7_000, kind: "key_down", key: "key_w" },
  { atMs: 12_000, kind: "prompt", text: "Golden hour: low warm sun and long shadows across the meadow." },
  { atMs: 15_000, kind: "key_up", key: "key_w" },
  { atMs: 18_000, kind: "end" },
];

/** When to grab frames for the grader: start, mid-ride, after the turn, before and after the prompt lands. */
export const EVAL_CAPTURES_MS: readonly number[] = [500, 4_500, 8_000, 11_500, 17_000];

/**
 * World prompt for the seeded start; the seed image carries the place, the text carries the mood and the pace. Genie
 * sets movement speed from the prompt, so it asks for a brisk ride and quick steering (Nov 29: "Calm" read as slow,
 * and Eric found the ride sluggish). Scores before this change used the calm wording.
 */
export const EVAL_WORLD_PROMPT =
  "First-person view at bike height, riding at a brisk, steady pace along a paved path through El Capitan Meadow, " +
  "Yosemite Valley. Quick, responsive steering. Late afternoon, soft natural light, light haze, muted colours. " +
  "Quiet scene: no people, no cars, no text.";
