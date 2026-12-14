import type { SplatWorld } from "./worlds";

/**
 * A still of the arrival view, shown from the first HTML byte until the live world has drawn its backdrop, then faded
 * into it. Everything three.js draws waits for about 1.5 MB of JavaScript; this needs none. The blurred placeholder is
 * inline (a few hundred bytes), the sharp still (about 180 KB) loads at high priority over it.
 *
 * The still is 3:1 at the scene's 60° vertical field of view and covers the screen by height, cropping the sides, as
 * the 3D camera does, so it lines up with the live view on any screen from a phone to an ultrawide.
 *
 * `world:photo` is marked when the sharp still loads, by an inline script, because React hasn't hydrated yet.
 */
export function WorldPoster({ poster, hidden }: { poster: NonNullable<SplatWorld["poster"]>; hidden: boolean }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 bg-cover bg-center transition-opacity duration-700 ease-out motion-reduce:transition-none ${
        hidden ? "opacity-0" : "opacity-100"
      }`}
      style={{ backgroundImage: `url(${poster.placeholder})` }}
    >
      {/* A plain img, not next/image: it must load straight from the HTML with no JavaScript, at high priority. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        id="world-poster"
        src={poster.src}
        alt=""
        fetchPriority="high"
        decoding="async"
        className="size-full object-cover object-center"
      />
      <script
        // Marks the moment the sharp still is on screen, before hydration; markLoad keeps the first `world:photo`.
        dangerouslySetInnerHTML={{
          __html: `(function(){var i=document.getElementById("world-poster");function m(){if(!performance.getEntriesByName("world:photo","mark").length)performance.mark("world:photo")}if(i.complete&&i.naturalWidth)m();else i.addEventListener("load",m)})()`,
        }}
      />
    </div>
  );
}
