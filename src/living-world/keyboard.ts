/**
 * Desktop keys to Genie 4 key events. Genie keeps applying a held key until key_up, so each physical press sends one
 * key_down and its release one key_up; the operating system's auto-repeat is ignored. Pure: the page feeds it
 * KeyboardEvent.code and .repeat and sends whatever comes back.
 */
import type { GenieKey } from "./tilt.ts";

export interface KeyEvent {
  action: "key_down" | "key_up";
  input: GenieKey;
}

const CODES: Readonly<Record<string, GenieKey>> = {
  KeyW: "key_w",
  KeyA: "key_a",
  KeyS: "key_s",
  KeyD: "key_d",
  ArrowUp: "arrow_up",
  ArrowDown: "arrow_down",
  ArrowLeft: "arrow_left",
  ArrowRight: "arrow_right",
};

export function genieKeyForCode(code: string): GenieKey | null {
  return CODES[code] ?? null;
}

export interface KeyboardMapper {
  /** The event for a keydown, or null for an unmapped key or a repeat of one already held. */
  down(code: string, repeat: boolean): KeyEvent | null;
  /** The event for a keyup, or null when that key wasn't held. */
  up(code: string): KeyEvent | null;
  /** key_up for every held key (window blur, ride end). */
  releaseAll(): KeyEvent[];
  held(): ReadonlySet<GenieKey>;
}

export function createKeyboardMapper(): KeyboardMapper {
  const held = new Set<GenieKey>();
  return {
    down(code, repeat) {
      const input = genieKeyForCode(code);
      if (!input || repeat || held.has(input)) return null;
      held.add(input);
      return { action: "key_down", input };
    },
    up(code) {
      const input = genieKeyForCode(code);
      if (!input || !held.delete(input)) return null;
      return { action: "key_up", input };
    },
    releaseAll() {
      const ups = [...held].map((input): KeyEvent => ({ action: "key_up", input }));
      held.clear();
      return ups;
    },
    held: () => held,
  };
}
