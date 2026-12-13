import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ResetViewButton } from "@/components/world/ResetViewButton";

/** The bio page (src/app/(2d)/about), moved here from the Framer site on Nov 12. */
const ABOUT_URL = "/about";

/**
 * The site's top bar, shared by 2D and 3D so nothing moves when the view toggles: the Wildey painting goes
 * home, ABOUT opens the bio, and `children` sits centred between them (the view toggle on the home page).
 * `compact` is the slim bar for reading pages, so the story starts on the first screen. `linkHome={false}` is for
 * the 3D home, which is already home: there the painting flies the camera back to the starting viewpoint instead.
 * `className` lets 3D float the bar over the world.
 *
 * The full bar keeps its height (15svh on phones, 12svh from tablet up, which the home hero fills the rest of the
 * screen against), but its row sits at the top with a 24px inset, the same as its side edges, so the painting sits in
 * a true corner at every size. The toggle and ABOUT hang from the same top line as the painting (Eric, Dec 13, 2026).
 */
export function GalleryNav({
  compact = false,
  linkHome = true,
  className = "",
  children,
}: {
  compact?: boolean;
  linkHome?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const painting = (alt: string, wrapper: string) => (
    <Image
      src="/exhibits/wildey.webp"
      alt={alt}
      width={88}
      height={92}
      sizes={compact ? "44px" : "88px"}
      preload
      className={`rounded-[5px] object-cover ${wrapper} ${
        compact ? "h-[46px] w-[44px]" : "h-[55px] w-[52px] tablet:h-[92px] tablet:w-[88px]"
      }`}
    />
  );

  return (
    <header
      className={`grid grid-cols-[1fr_auto_1fr] px-6 ${compact ? "items-center py-4" : "h-[15svh] content-start items-start pt-6 tablet:h-[12svh]"} ${className}`}
    >
      {linkHome ? (
        <Link href="/" aria-label="Wild Labs, home" className="justify-self-start">
          {painting("", "")}
        </Link>
      ) : (
        <ResetViewButton className="justify-self-start">{painting("", "")}</ResetViewButton>
      )}
      <div>{children}</div>
      <Link
        href={ABOUT_URL}
        className={`justify-self-end font-bold hover:underline ${compact ? "text-caption tracking-[0.02em]" : "text-[20px] leading-none"}`}
      >
        ABOUT
      </Link>
    </header>
  );
}
