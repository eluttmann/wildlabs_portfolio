/**
 * Phone tilt to Genie 4 keys. Genie only takes key events (W/A/S/D to move, arrows to look), so a phone held like
 * handlebars sends them: tip the top away to ride forward, toward you to back up, lean left or right to turn.
 * Angles come from DeviceOrientationEvent (beta: front-back, gamma: left-right) relative to the pose at Start.
 * A key engages past `enterDeg` and only releases below `exitDeg`, so a hand hovering at the edge doesn't chatter.
 */

export type GenieKey =
  | "key_w"
  | "key_s"
  | "key_a"
  | "key_d"
  | "arrow_up"
  | "arrow_down"
  | "arrow_left"
  | "arrow_right";

export interface Tilt {
  beta: number;
  gamma: number;
}

export interface TiltConfig {
  enterDeg: number;
  exitDeg: number;
}

export const DEFAULT_TILT: TiltConfig = { enterDeg: 12, exitDeg: 7 };

function engaged(amount: number, key: GenieKey, held: ReadonlySet<GenieKey>, cfg: TiltConfig): boolean {
  return amount > (held.has(key) ? cfg.exitDeg : cfg.enterDeg);
}

/** The keys that should be held for this tilt, given the keys held a moment ago. */
export function keysForTilt(
  tilt: Tilt,
  neutral: Tilt,
  held: ReadonlySet<GenieKey>,
  cfg: TiltConfig = DEFAULT_TILT,
): Set<GenieKey> {
  // Tipping the top of the phone away lowers beta.
  const forward = neutral.beta - tilt.beta;
  const right = tilt.gamma - neutral.gamma;
  const keys = new Set<GenieKey>();
  if (engaged(forward, "key_w", held, cfg)) keys.add("key_w");
  else if (engaged(-forward, "key_s", held, cfg)) keys.add("key_s");
  if (engaged(right, "arrow_right", held, cfg)) keys.add("arrow_right");
  else if (engaged(-right, "arrow_left", held, cfg)) keys.add("arrow_left");
  return keys;
}

/** The key_down and key_up events that move Genie from one held set to the next. Each change is sent once. */
export function keyTransitions(
  prev: ReadonlySet<GenieKey>,
  next: ReadonlySet<GenieKey>,
): { down: GenieKey[]; up: GenieKey[] } {
  return {
    down: [...next].filter((key) => !prev.has(key)),
    up: [...prev].filter((key) => !next.has(key)),
  };
}
