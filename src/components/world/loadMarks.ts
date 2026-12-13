/**
 * Loading milestones of the 3D home, recorded as User Timing marks (`world:<name>`) so the loading benchmark
 * (scripts/perf/load-bench.mts) and the browser's own performance panel read the same numbers.
 *
 * - `photo`: the sharp panorama is on screen.
 * - `first-splat`: the first splats have been drawn.
 * - `ready`: the world is shown and the cards can appear.
 * - `full`: the final splat resolution is on screen (the same moment as `ready` when there's no upgrade).
 * - `moved`: the view first left the arrival viewpoint. A benchmark run with this mark was disturbed (a mouse or
 *   keyboard reached the window) and is run again.
 */
export type LoadMark = "photo" | "first-splat" | "ready" | "full" | "moved";

export function markLoad(name: LoadMark) {
  if (typeof performance === "undefined") return;
  const mark = `world:${name}`;
  // Effects can run twice (React strict mode, a remount); keep the first moment.
  if (performance.getEntriesByName(mark, "mark").length) return;
  performance.mark(mark);
}

/**
 * `?assets=local` loads the splats and backdrop from `/__assets/<world>/`, the benchmark's throttled file server, so a
 * benchmark measures our code rather than the World Labs CDN's mood. Honoured on localhost only.
 */
export function localAssets() {
  if (typeof window === "undefined") return false;
  const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  return local && new URLSearchParams(window.location.search).get("assets") === "local";
}

/** Sent by the loading benchmark before its arrival screenshot: the scene stops drawing the cards. */
export const HIDE_CARDS_EVENT = "world:hide-cards";
