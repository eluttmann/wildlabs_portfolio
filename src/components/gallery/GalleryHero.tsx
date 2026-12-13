import { HEADLINE_LINES } from "@/content/site";

/**
 * First screen of the gallery: the thesis in the middle, the signature line along the bottom edge. From tablet up the
 * section stops 80px short of the fold so the floating ask bar never covers the signature.
 *
 * Below the tablet breakpoint (phones, and small tablets in portrait) the headline wraps past its three designed lines,
 * so it sets flush left on the page's 24px edge, shared with the logo above and the intro below, and its size follows
 * the screen so "UNDERSTANDING" always fits. From tablet up the three lines are fixed and even, so they stay centred.
 */
export function GalleryHero() {
  return (
    <section className="relative flex h-[75svh] items-center px-6 tablet:h-[calc(88svh-80px)] tablet:justify-center">
      <h1 className="text-[clamp(28px,9.2vw,40px)] leading-[1.15] font-bold tracking-[0.02em] text-balance uppercase tablet:w-[640px] tablet:text-center tablet:text-[40px] tablet:leading-[1.2]">
        {HEADLINE_LINES.map((line) => (
          <span key={line} className="tablet:block">
            {line}{" "}
          </span>
        ))}
      </h1>
      <div className="absolute inset-x-6 bottom-4 text-[25px] font-bold tablet:grid tablet:grid-cols-3 tablet:items-center">
        <span lang="ja" className="hidden wide:block">
          ワイルド
        </span>
        {/* Centred on its column even when it's wider than a third of the row, so it never drifts right. */}
        <p className="text-[24px] tracking-[0.02em] whitespace-nowrap tablet:col-start-2 tablet:justify-self-center tablet:text-[31.25px]">
          ERIC LUTTMANN
        </p>
        <span className="hidden justify-self-end wide:block">© 2026</span>
      </div>
    </section>
  );
}
