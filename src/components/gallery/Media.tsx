import Image from "next/image";
import { LoopVideo } from "@/components/gallery/LoopVideo";
import type { ExhibitMedia } from "@/content/projects";

/**
 * An image or a silent looping video in a box of the media's aspect ratio. `capped` stops it growing
 * past the media's own width (gallery exhibits); otherwise the layout decides the width.
 */
export function Media({
  media,
  sizes,
  capped = false,
  eager = false,
  focus,
  className = "",
}: {
  media: ExhibitMedia;
  sizes: string;
  capped?: boolean;
  /** Load at once: the page's opening media. */
  eager?: boolean;
  /** What a crop keeps, as a CSS object-position (case-study figures sized to the screen). */
  focus?: string;
  /** Extra classes on the frame, e.g. a height cap that turns the box into a crop. */
  className?: string;
}) {
  const frame = {
    aspectRatio: `${media.width} / ${media.height}`,
    maxWidth: capped ? media.width : undefined,
    borderRadius: media.kind === "image" ? media.radius : undefined,
  };
  return (
    <div className={`relative w-full overflow-hidden ${className}`} style={frame}>
      {media.kind === "image" ? (
        <Image
          src={media.src}
          alt={media.alt}
          fill
          sizes={sizes}
          preload={eager}
          className="object-cover"
          style={{ objectPosition: focus }}
        />
      ) : (
        <LoopVideo src={media.src} poster={media.poster} label={media.alt} eager={eager} focus={focus} />
      )}
    </div>
  );
}
