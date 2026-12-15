"use client";

import type { WorldProgress, WorldStatus } from "./SplatWorldScene";

/** Splats are about 8 MB and the backdrop about 4 MB; the last sliver is the scene drawing itself. */
const WEIGHTS = { splats: 0.62, backdrop: 0.33 };

type Phase = "world" | "portals" | "done";

/**
 * The loading status under the headline (Eric, Dec 14): "Loading world model…" with a hairline bar that fills from the
 * real download (splats, then backdrop), then "Loading portals…" until every card has painted its image, then nothing.
 * Each message follows a real moment in the load, never a timer pretending to be one. Rendered from the first HTML byte.
 */
export function WorldLoadStatus({
  status,
  progress,
  portalsReady,
}: {
  status: WorldStatus;
  progress: WorldProgress;
  portalsReady: boolean;
}) {
  const phase: Phase = status !== "ready" ? "world" : portalsReady ? "done" : "portals";

  if (status === "error") return null;
  const fraction =
    phase === "world" ? Math.min(0.97, WEIGHTS.splats * progress.splats + WEIGHTS.backdrop * progress.backdrop) : 1;
  const label = phase === "world" ? "Loading world model…" : "Loading portals…";

  return (
    <div
      aria-hidden={phase === "done"}
      className={`flex flex-col items-center gap-2.5 transition-opacity duration-500 ease-out motion-reduce:transition-none ${
        phase === "done" ? "opacity-0" : "opacity-100"
      }`}
    >
      <p role="status" aria-live="polite" className="text-[13px] leading-none tracking-[0.16em] uppercase text-paper text-shadow-sm">
        {label}
      </p>
      <div
        role="progressbar"
        aria-label="Loading the 3D world"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fraction * 100)}
        className="h-0.5 w-48 overflow-hidden rounded-full bg-paper/30"
      >
        <div
          className="h-full bg-paper transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${fraction * 100}%` }}
        />
      </div>
    </div>
  );
}
