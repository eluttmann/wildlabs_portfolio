/**
 * How responsive a live ride is, from the browser's own WebRTC stats: network round trip, how long the browser holds
 * frames before showing them (the jitter buffer, which smooths video calls but delays steering), frame rate and
 * freezes. Pure: the page passes in the report entries from RTCPeerConnection.getStats().
 */

export interface RideStats {
  /** Round trip to Google's server, in ms. */
  roundTripMs: number | null;
  /** Average time a frame waited in the browser's buffer before being shown, in ms. */
  bufferDelayMs: number | null;
  framesPerSecond: number | null;
  framesDropped: number | null;
  freezes: number | null;
}

type StatsEntry = Record<string, unknown> & { type?: unknown };

const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const ms = (seconds: number | null): number | null => (seconds === null ? null : Math.round(seconds * 1_000));

export function summariseRideStats(entries: Iterable<StatsEntry>): RideStats {
  let video: StatsEntry | null = null;
  let pair: StatsEntry | null = null;
  for (const entry of entries) {
    if (entry.type === "inbound-rtp" && entry.kind === "video") video = entry;
    if (entry.type === "candidate-pair" && (entry.nominated === true || entry.selected === true)) pair = entry;
  }
  const delay = num(video?.jitterBufferDelay);
  const emitted = num(video?.jitterBufferEmittedCount);
  return {
    roundTripMs: ms(num(pair?.currentRoundTripTime)),
    bufferDelayMs: delay !== null && emitted ? Math.round((delay / emitted) * 1_000) : null,
    framesPerSecond: num(video?.framesPerSecond),
    framesDropped: num(video?.framesDropped),
    freezes: num(video?.freezeCount),
  };
}
