/**
 * Genie 4 cost guard. Google bills video output at 240 tokens per frame (5,760 per second at 24 fps) and $17.50 per
 * million video tokens, so a second of world costs about 10 cents. Google's own $100 monthly cap lags by about ten
 * minutes, so the site stops itself earlier. Pure functions: the server keeps the ledger, these decide.
 */

export const GENIE_VIDEO_TOKENS_PER_SECOND = 5_760;
export const GENIE_USD_PER_MILLION_VIDEO_TOKENS = 17.5;
export const GENIE_USD_PER_SECOND = (GENIE_VIDEO_TOKENS_PER_SECOND * GENIE_USD_PER_MILLION_VIDEO_TOKENS) / 1_000_000;

export interface SpendCaps {
  /** Stop granting rides once the month's spend reaches this. Below Google's $100 cap to absorb its lag. */
  monthUsd: number;
  /** Seconds of live riding allowed per day, so one busy day can't drain the month. */
  daySeconds: number;
  /** Longest single ride. */
  rideSeconds: number;
  /** Shortest ride worth starting; anything less is refused rather than granted as a stub. */
  minRideSeconds: number;
}

/**
 * Visitor rides: $90 a month buys about 890 seconds, so one 30-second ride a day. ($3 a day buys 29.8 seconds; the
 * day rounds up to a whole ride and the month cap still stops spending at $90.)
 */
export const VISITOR_CAPS: SpendCaps = {
  monthUsd: 90,
  daySeconds: 30,
  rideSeconds: 30,
  minRideSeconds: 10,
};

/** Eval runs in the search loop: $10 in total, no daily split, 20-second scripted rides. */
export const EVAL_CAPS: SpendCaps = {
  monthUsd: 10,
  daySeconds: Math.floor(10 / GENIE_USD_PER_SECOND),
  rideSeconds: 20,
  minRideSeconds: 20,
};

export interface Ledger {
  /** Dollars spent on Genie so far this month (Pacific time, to match Google's reset). */
  monthUsd: number;
  /** Seconds ridden so far today. */
  daySeconds: number;
}

export type RideDecision = { ok: true; seconds: number } | { ok: false; reason: "month" | "day" };

export function genieCostUsd(seconds: number): number {
  return Math.max(0, seconds) * GENIE_USD_PER_SECOND;
}

/** How long the next ride may run, or why there is no ride. Never grants more than any cap allows. */
export function decideRide(ledger: Ledger, caps: SpendCaps): RideDecision {
  const monthSecondsLeft = Math.floor((caps.monthUsd - ledger.monthUsd) / GENIE_USD_PER_SECOND);
  const daySecondsLeft = caps.daySeconds - ledger.daySeconds;
  const seconds = Math.min(caps.rideSeconds, monthSecondsLeft, daySecondsLeft);
  if (seconds >= caps.minRideSeconds) return { ok: true, seconds };
  return { ok: false, reason: monthSecondsLeft < caps.minRideSeconds ? "month" : "day" };
}

/** The ledger after a ride, billed by the seconds actually streamed (a ride can end early). */
export function recordRide(ledger: Ledger, streamedSeconds: number): Ledger {
  return {
    monthUsd: ledger.monthUsd + genieCostUsd(streamedSeconds),
    daySeconds: ledger.daySeconds + Math.max(0, streamedSeconds),
  };
}

/**
 * Atlas eval spend. Atlas bills in credits, 1,000 to the dollar (docs.atlas.worldlabs.ai/billing.md). There's no
 * published per-task rate for atlasGenerate yet, so a render's cost is estimated before it runs and the reported or
 * observed spend is logged after; the Atlas eval pot is $5 in total (spec.md, Budgets).
 */
export const ATLAS_CREDITS_PER_USD = 1_000;
export const ATLAS_EVAL_CAP_USD = 5;

export function atlasCreditsToUsd(credits: number): number {
  return credits / ATLAS_CREDITS_PER_USD;
}

export type AtlasRenderDecision = { ok: true; leftUsd: number } | { ok: false; reason: "cap" | "estimate" | "floor" };

/**
 * Whether a render estimated at `estimateUsd` fits in what's left of the pot after `spentUsd`. The estimate must be
 * above zero and at least `floorUsd` (atlas-spend.ts sets the floor), so a guessed-low worst case can't let a render
 * be logged as free.
 */
export function decideAtlasRender(
  spentUsd: number,
  estimateUsd: number,
  capUsd = ATLAS_EVAL_CAP_USD,
  floorUsd = 0,
): AtlasRenderDecision {
  if (!Number.isFinite(estimateUsd) || !(estimateUsd > 0)) return { ok: false, reason: "estimate" };
  if (estimateUsd < floorUsd) return { ok: false, reason: "floor" };
  const leftUsd = Math.round((capUsd - spentUsd - estimateUsd) * 1e6) / 1e6;
  return leftUsd >= 0 ? { ok: true, leftUsd } : { ok: false, reason: "cap" };
}
