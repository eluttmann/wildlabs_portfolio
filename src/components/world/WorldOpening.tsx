"use client";

import { useEffect, useState } from "react";
import { BIO_LINES, HEADLINE_LINES } from "@/content/site";
import type { WorldProgress } from "./SplatWorldScene";

/** The headline alone, then the bio if the world is still loading (Eric, Dec 15). */
const HEADLINE_MS = 1500;
/** Once shown, the bio stays long enough to read its three lines, even if the world is ready sooner; if the world is
 * still loading after that, the bio gives way to the loader alone (Eric, Dec 15). */
const BIO_READ_MS = 4500;
/** Splats are about 8 MB and the backdrop about 4 MB; the last sliver is the cards painting. */
const WEIGHTS = { splats: 0.62, backdrop: 0.33 };

/**
 * The 3D home's opening: a white page in ink, like the 2D gallery, from the first HTML byte while the world downloads
 * behind it. The headline first; if loading takes over 1.5 s, the bio (as under the 2D hero); if it's still loading
 * once the bio has been read, just the loader, "Loading world…" then "Loading projects…" while the cards paint. Then it
 * fades into the world. A fast load only ever shows the headline, for as long as loading takes.
 *
 * The bar fills from the real download (splats, then backdrop), never on a timer. `world:photo` (the benchmark's first
 * meaningful paint) is marked by an inline script, as the page is painted before React hydrates.
 */
export function WorldOpening({
  loaded,
  worldReady,
  failed,
  progress,
  onGone,
}: {
  /** The world and its cards are drawn. */
  loaded: boolean;
  /** The world is drawn; its cards may still be painting. */
  worldReady: boolean;
  failed: boolean;
  progress: WorldProgress;
  /** The opening has started fading out: the top bar goes back to white over the world. */
  onGone?: () => void;
}) {
  const [bioShown, setBioShown] = useState(false);
  const [bioRead, setBioRead] = useState(false);

  useEffect(() => {
    if (loaded || failed) return;
    const t = window.setTimeout(() => setBioShown(true), HEADLINE_MS);
    return () => window.clearTimeout(t);
  }, [loaded, failed]);

  useEffect(() => {
    if (!bioShown) return;
    const t = window.setTimeout(() => setBioRead(true), BIO_READ_MS);
    return () => window.clearTimeout(t);
  }, [bioShown]);

  const gone = failed || (loaded && (!bioShown || bioRead));
  // After the bio, only the loader: the copy clears and the bar rises to the middle with its label.
  const loaderOnly = bioRead && !gone;
  useEffect(() => {
    if (gone) onGone?.();
  }, [gone, onGone]);

  const fraction = loaded ? 1 : Math.min(0.97, WEIGHTS.splats * progress.splats + WEIGHTS.backdrop * progress.backdrop);

  return (
    <div
      aria-hidden={gone}
      className={`absolute inset-0 bg-gallery text-ink transition-opacity duration-700 ease-out motion-reduce:transition-none ${
        gone ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="grid h-full place-items-center px-6">
        {/* The headline is the page's sr-only h1 already, so it's hidden from screen readers here. */}
        <p
          aria-hidden
          className={`[grid-area:1/1] w-[344px] max-w-full -translate-y-[4svh] text-center text-[28px] leading-[1.2] font-bold tracking-[0.02em] uppercase transition-opacity duration-500 motion-reduce:transition-none tablet:w-[640px] tablet:text-[40px] ${
            bioShown ? "opacity-0" : "opacity-100"
          }`}
        >
          {HEADLINE_LINES.map((line) => (
            <span key={line} className="tablet:block">
              {line}{" "}
            </span>
          ))}
        </p>
        <p
          aria-hidden={!bioShown}
          className={`[grid-area:1/1] w-[80%] -translate-y-[4svh] space-y-[1.1em] text-[28px] leading-[1.1] font-medium transition-opacity delay-300 duration-700 motion-reduce:transition-none tablet:w-[73%] tablet:text-[48px] ${
            bioShown && !bioRead ? "opacity-100" : "opacity-0"
          }`}
        >
          {BIO_LINES.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </p>
      </div>
      <div
        className={`absolute inset-x-0 flex flex-col items-center gap-3 transition-[bottom] duration-700 ease-out motion-reduce:transition-none ${
          loaderOnly ? "bottom-1/2" : "bottom-[14svh]"
        }`}
      >
        <p
          role="status"
          className={`text-[13px] leading-none tracking-[0.16em] uppercase transition-opacity delay-300 duration-500 motion-reduce:transition-none ${
            loaderOnly ? "opacity-100" : "opacity-0"
          }`}
        >
          {worldReady ? "Loading projects…" : "Loading world…"}
        </p>
        <div
          role="progressbar"
          aria-label="Loading the 3D world"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(fraction * 100)}
          className="h-0.5 w-48 overflow-hidden rounded-full bg-ink/10"
        >
          <div
            className="h-full bg-ink transition-[width] duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `${fraction * 100}%` }}
          />
        </div>
      </div>
      <script
        // The opening is on screen with the HTML; markLoad keeps the first `world:photo`.
        dangerouslySetInnerHTML={{
          __html: `performance.getEntriesByName("world:photo","mark").length||performance.mark("world:photo")`,
        }}
      />
    </div>
  );
}
