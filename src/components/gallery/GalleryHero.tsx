import { ASK_ENABLED } from "@/components/shell/askFlag";
import { HEADLINE_LINES } from "@/content/site";

/**
 * First screen of the gallery: the thesis in the middle, the signature line along the bottom edge.
 *
 * On phones it fills the screen below the nav (15svh), so the intro waits below the fold. The headline breaks after
 * each line's first word (ENABLE / ACCESS TO / UNDERSTANDING / …) so its box is as wide as its longest line; that box
 * is centred while the lines inside stay flush left, and the name is centred just above the fold (Eric, Dec 13, 2026).
 * The type scales with the screen so UNDERSTANDING takes about 80% of its width, leaving even margins either side.
 *
 * From tablet up it's the three centred lines, and the hero runs to the fold (below the 12svh nav), with the signature
 * row mirroring the nav: the same 24px side edges, and inset from the bottom as far as the logo sits from the top
 * (half of what's left of the 12svh bar around the 92px logo), never under 16px (Eric, Dec 13, 2026). While the
 * floating ask bar is on, the hero stops 80px short of the fold so the bar never covers the signature.
 */
const TABLET_HEIGHT = ASK_ENABLED ? "tablet:h-[calc(88svh-80px)]" : "tablet:h-[88svh]";

export function GalleryHero() {
  return (
    <section className={`relative flex h-[85svh] items-center justify-center px-6 ${TABLET_HEIGHT}`}>
      <h1 className="w-fit max-w-full text-left text-[min(40px,8.8vw)] leading-[1.2] font-bold tracking-[0.02em] uppercase tablet:w-[640px] tablet:text-center tablet:text-[40px]">
        {HEADLINE_LINES.map((line) => {
          const [first, ...rest] = line.split(" ");
          return (
            <span key={line} className="block">
              <span className="block tablet:inline">{first}</span>{" "}
              <span className="block tablet:inline">{rest.join(" ")}</span>
            </span>
          );
        })}
      </h1>
      <div className="absolute inset-x-6 bottom-6 grid grid-cols-3 items-center text-[25px] leading-none font-bold tablet:bottom-[max(16px,calc((12svh_-_92px)/2))]">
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
