"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * A YouTube video behind its poster. Nothing from YouTube loads until the visitor presses play; then the
 * privacy-enhanced player replaces the poster in the same 16:9 frame.
 */
export function VideoEmbed({ id, title, poster }: { id: string; title: string; poster: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-ink">
      {playing ? (
        <iframe
          className="absolute inset-0 size-full"
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group absolute inset-0 size-full cursor-pointer"
          aria-label={`Play video: ${title}`}
        >
          <Image src={poster} alt="" fill sizes="(min-width: 1200px) 1080px, 87vw" className="object-cover" />
          <span className="absolute inset-0 bg-ink/20 transition-colors duration-300 group-hover:bg-ink/10" />
          <span className="absolute top-1/2 left-1/2 flex size-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-paper/90 shadow-lg transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none">
            {/* Play triangle, nudged right so it reads as centred. */}
            <svg viewBox="0 0 24 24" className="ml-1 size-8 fill-ink" aria-hidden>
              <path d="M7 4.5v15l12.5-7.5z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
