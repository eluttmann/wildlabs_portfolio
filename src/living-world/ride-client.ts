/**
 * The browser's half of a ride: a clock that calls the live session's complete() at the granted seconds (Genie bills
 * until complete() arrives), forwards keys and prompts while the ride is live, and reports how long it streamed.
 * The page also ends the ride on pagehide and sends `completeBody` to POST /api/genie/complete with sendBeacon; the
 * server's watchdog covers a tab that vanishes before either.
 */
import type { KeyEvent } from "./keyboard.ts";

/** The parts of the SDK's live connection a ride uses. */
export interface RideSession {
  send(event: unknown): unknown;
  complete(): Promise<unknown>;
}

/** A ride whose first frame hasn't arrived this long after world_setup rests instead. Genie's setup takes 5 to 9 s. */
export const FIRST_FRAME_TIMEOUT_MS = 15_000;

export type EndReason = "time" | "pagehide" | "error" | "visitor";

export interface RideEnd {
  reason: EndReason;
  /** Seconds from the start of the clock to the end, to one decimal. */
  streamedSeconds: number;
}

export interface RideOptions {
  session: RideSession;
  grantedSeconds: number;
  /** Milliseconds, monotonic. */
  now: () => number;
  /** Runs `fn` after `ms`; returns a cancel function. */
  schedule: (fn: () => void, ms: number) => () => void;
  onEnd: (end: RideEnd) => void;
}

export interface Ride {
  key(event: KeyEvent): void;
  prompt(text: string): void;
  /** Ends the ride once; later calls return null. */
  end(reason: EndReason): RideEnd | null;
  secondsLeft(): number;
}

export function startRide({ session, grantedSeconds, now, schedule, onEnd }: RideOptions): Ride {
  const startedAt = now();
  let ended = false;
  const send = (event: unknown) => {
    try {
      void Promise.resolve(session.send(event)).catch(() => undefined);
    } catch {
      // A dropped message on a closing connection isn't worth surfacing.
    }
  };

  const ride: Ride = {
    key(event) {
      if (!ended) send({ event_type: "user_action", action: event.action, input: event.input });
    },
    prompt(text) {
      const trimmed = text.trim();
      if (!ended && trimmed) send(trimmed);
    },
    end(reason) {
      if (ended) return null;
      ended = true;
      cancel();
      void session.complete().catch(() => undefined);
      const elapsed = Math.min(grantedSeconds, Math.max(0, (now() - startedAt) / 1000));
      const result = { reason, streamedSeconds: Math.round(elapsed * 10) / 10 };
      onEnd(result);
      return result;
    },
    secondsLeft() {
      if (ended) return 0;
      return Math.max(0, Math.ceil(grantedSeconds - (now() - startedAt) / 1000));
    },
  };
  const cancel = schedule(() => ride.end("time"), grantedSeconds * 1000);
  return ride;
}

export function completeBody(interactionId: string, streamedSeconds: number): string {
  return JSON.stringify({ interactionId, streamedSeconds });
}
