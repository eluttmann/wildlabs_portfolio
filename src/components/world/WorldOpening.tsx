"use client";

import { useEffect, useState } from "react";
import { Headline } from "@/components/shell/Headline";
import { BIO_LINES } from "@/content/site";
import type { WorldProgress } from "./SplatWorldScene";

/** The headline alone, then the bio if the world is still loading (Eric, Dec 15). */
const HEADLINE_MS = 1500;
/** If the world is still loading this long after the bio appears, the bio gives way to the loader alone (Eric, Dec 15). */
const BIO_READ_MS = 4500;
/** Splats are about 8 MB and the backdrop about 4 MB; the last sliver is the cards painting. */
const WEIGHTS = { splats: 0.62, backdrop: 0.33 };

/**
 * The 3D home's opening: a stark white page (paper, as the 2D gallery) in ink, from the first HTML byte while the world downloads
 * behind it. The headline first; if loading takes over 1.5 s, the bio (as under the 2D hero); if it's still loading
 * once the bio has been read, just the loader, "Loading world…". It fades into the world the moment the world is drawn,
 * whatever it's showing, so it never adds time; the cards fade in as their images arrive. A fast load only shows the
 * headline.
 *
 * The bar fills from the real download (splats, then backdrop), never on a timer. `world:photo` (the benchmark's first
 * meaningful paint) is marked by an inline script, as the page is painted before React hydrates.
 */
export function WorldOpening({
  loaded,
  failed,
  progress,
}: {
  /** The world is drawn. */
  loaded: boolean;
  failed: boolean;
  progress: WorldProgress;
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

  // The world shows the moment it's drawn: the opening only fills time loading takes anyway (Eric, Dec 16).
  const gone = failed || loaded;
  // After the bio, only the loader: the copy clears and the bar rises to the middle with its label.
  const loaderOnly = bioRead && !gone;
  const fraction = loaded ? 1 : Math.min(0.97, WEIGHTS.splats * progress.splats + WEIGHTS.backdrop * progress.backdrop);

  return (
    <div
      aria-hidden={gone}
      className={`absolute inset-0 bg-paper text-ink transition-opacity duration-400 ease-out motion-reduce:transition-none ${
        gone ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* The copy is centred between the top bar and the loading bar, and sized by the screen's height as well as its
          width, so the bio's three paragraphs always fit, down to an iPhone with Safari's toolbars up (Eric, Dec 16). */}
      <div className="grid h-full place-items-center px-6 pt-[15svh] pb-[20svh] tablet:pt-[12svh]">
        {/* The headline is the page's sr-only h1 already, so it's hidden from screen readers here. */}
        <Headline
          aria-hidden
          className={`[grid-area:1/1] transition-opacity duration-500 motion-reduce:transition-none ${
            bioShown ? "opacity-0" : "opacity-100"
          }`}
        />
        <p
          aria-hidden={!bioShown}
          className={`[grid-area:1/1] w-[86%] space-y-[0.9em] text-[clamp(18px,min(5.4vw,3.1svh),28px)] leading-[1.15] font-medium transition-opacity delay-300 duration-700 motion-reduce:transition-none tablet:w-[73%] tablet:space-y-[1.1em] tablet:text-[clamp(28px,min(4.2vw,5.2svh),48px)] tablet:leading-[1.1] ${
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
          Loading world…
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
