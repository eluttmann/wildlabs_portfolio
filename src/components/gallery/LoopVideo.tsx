"use client";

import { useEffect, useRef } from "react";

/**
 * A silent looping video that only loads and plays while it is on screen, so a page with several clips doesn't fetch
 * them all up front. With reduced motion it holds on its poster. `eager` starts loading at once (the page's hero).
 */
export function LoopVideo({
  src,
  poster,
  label,
  eager = false,
  focus,
}: {
  src: string;
  poster: string;
  label: string;
  eager?: boolean;
  /** CSS object-position for the crop. */
  focus?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;

    const sync = () => {
      if (visible && !still.matches) {
        if (!video.getAttribute("src")) video.src = src;
        video.play().catch(() => {}); // Autoplay can be refused (Low Power Mode); the poster stays.
      } else {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(video);
    still.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      still.removeEventListener("change", sync);
    };
  }, [src]);

  return (
    <video
      ref={ref}
      className="size-full object-cover"
      style={{ objectPosition: focus }}
      poster={poster}
      aria-label={label}
      muted
      loop
      playsInline
      preload={eager ? "auto" : "none"}
      // The hero gets its source in the markup so the browser can start on it before hydration.
      src={eager ? src : undefined}
    />
  );
}
