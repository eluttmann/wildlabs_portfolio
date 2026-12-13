import { HEADLINE_LINES } from "@/content/site";

/**
 * First screen of the gallery: the thesis in the middle, the signature line along the bottom edge.
 * On phones it fills the screen below the nav (15svh), set flush left and sized so the longest word fits: the
 * intro waits below the fold and the name sits just above it (Eric, Dec 13, 2026). From tablet up it's centred and stops 80px short of the fold so the floating ask bar
 * never covers the signature.
 */
export function GalleryHero() {
  return (
    <section className="relative flex h-[85svh] items-center px-6 tablet:h-[calc(88svh-80px)] tablet:justify-center">
      <h1 className="w-[344px] max-w-full text-left text-[min(40px,calc((100vw-48px)/8.6))] leading-[1.2] font-bold tracking-[0.02em] uppercase tablet:w-[640px] tablet:text-center tablet:text-[40px]">
        {HEADLINE_LINES.map((line) => (
          <span key={line} className="tablet:block">
            {line}{" "}
          </span>
        ))}
      </h1>
      <div className="absolute inset-x-6 bottom-6 grid grid-cols-3 items-center text-[25px] font-bold tablet:inset-x-[25px] tablet:bottom-4">
        <span lang="ja" className="hidden wide:block">
          ワイルド
        </span>
        <p className="col-span-3 text-left text-[24px] tracking-[0.02em] whitespace-nowrap tablet:col-span-1 tablet:col-start-2 tablet:text-center tablet:text-[31.25px]">
          ERIC LUTTMANN
        </p>
        <span className="hidden justify-self-end wide:block">© 2026</span>
      </div>
    </section>
  );
}
