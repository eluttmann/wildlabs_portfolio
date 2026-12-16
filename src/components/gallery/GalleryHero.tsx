import { ASK_ENABLED } from "@/components/shell/askFlag";
import { Headline } from "@/components/shell/Headline";

/**
 * First screen of the gallery: the thesis in the middle, the signature line along the bottom edge.
 *
 * On phones it fills the screen below the nav (15svh), so the intro waits below the fold. The headline is the shared
 * Headline, centred at 28px as in the 3D home (Eric, Dec 16; it replaces the flush-left, first-word breaks of Dec 13),
 * and the name is centred just above the fold.
 *
 * From tablet up it's the three centred lines, and the hero runs to the fold (below the 12svh nav). The signature row
 * mirrors the nav: 24px from the sides and 24px from the bottom, as the painting is 24px from the top and sides, so the
 * first screen sits in one even 24px frame (Eric, Dec 13, 2026). While the floating ask bar is on, the hero stops 80px
 * short of the fold so the bar never covers the signature.
 */
const TABLET_HEIGHT = ASK_ENABLED ? "tablet:h-[calc(88svh-80px)]" : "tablet:h-[88svh]";

export function GalleryHero() {
  return (
    <section className={`relative flex h-[85svh] items-center justify-center px-6 ${TABLET_HEIGHT}`}>
      {/* Raised by a tenth of the screen from the hero's centre, so it sits at the optical middle of the page rather
          than below it (Eric, Dec 13, 2026). */}
      <Headline as="h1" className="-translate-y-[10svh]" />
      <div className="absolute inset-x-6 bottom-6 grid grid-cols-3 items-center text-[25px] leading-none font-bold">
        <span lang="ja" className="hidden wide:block">
          ワイルド
        </span>
        {/* Centred on its column even when it's wider than a third of the row, so it never drifts right. */}
        <p className="col-span-3 text-center text-[24px] tracking-[0.02em] whitespace-nowrap tablet:col-span-1 tablet:col-start-2 tablet:justify-self-center tablet:text-[31.25px]">
          ERIC LUTTMANN
        </p>
        <span className="hidden justify-self-end wide:block">© 2026</span>
      </div>
    </section>
  );
}
