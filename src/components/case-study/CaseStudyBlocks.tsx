import { type CSSProperties, Fragment } from "react";
import { VideoEmbed } from "@/components/case-study/VideoEmbed";
import { Media } from "@/components/gallery/Media";
import type { CaseStudyBlock, Figure, ListItem, Rich } from "@/content/case-study";

/** Reading column for text, and the wider band media breaks out into. */
const column = "w-[87vw] max-w-measure";
const band = "w-[87vw] max-w-media";
/** Edge to edge, with the caption kept on the media band's left edge. */
const bleed = "w-full";
const body = "text-body-sm text-ink-soft wide:text-body";
const heading = "mb-4 text-heading font-bold text-ink";
const caption = "mt-3 text-caption-sm text-ink-muted wide:text-caption";

/** `className` sets the width of a text, list or points section (default: the reading column). */
export function CaseStudyBlockView({ block, className = column }: { block: CaseStudyBlock; className?: string }) {
  switch (block.kind) {
    case "text":
      return (
        <section className={className}>
          {block.heading && <h2 className={heading}>{block.heading}</h2>}
          <div className="space-y-5">
            {block.paragraphs.map((p, i) => (
              <p key={i} className={body}>
                <RichText value={p} />
              </p>
            ))}
          </div>
        </section>
      );
    case "list":
      return (
        <section className={className}>
          {block.heading && <h2 className={heading}>{block.heading}</h2>}
          <List items={block.items} ordered={block.ordered} />
        </section>
      );
    case "points":
      return (
        <section className={className}>
          {block.heading && <h2 className={heading}>{block.heading}</h2>}
          <div className="space-y-8">
            {block.points.map((point) => (
              <div key={point.title}>
                <h3 className="mb-2 text-body-sm font-bold text-ink wide:text-body">{point.title}</h3>
                {point.intro && (
                  <p className={`mb-3 ${body}`}>
                    <RichText value={point.intro} />
                  </p>
                )}
                {point.items.length === 1 && !point.ordered && !point.intro ? (
                  <p className={body}>
                    <RichText value={point.items[0]} />
                  </p>
                ) : (
                  <List items={point.items} ordered={point.ordered} />
                )}
              </div>
            ))}
          </div>
        </section>
      );
    case "quotes":
      return (
        <section className={column}>
          {block.heading && <h2 className={heading}>{block.heading}</h2>}
          <div className="space-y-10">
            {block.quotes.map((quote) => (
              <figure key={quote.by}>
                <blockquote className="text-lede-sm font-medium text-ink wide:text-lede">“{quote.text}”</blockquote>
                <figcaption className={caption}>{quote.by}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      );
    case "figure":
      if (block.width === "measure")
        return <FigureView figure={block.figure} className={`${column} flex flex-col items-center`} capped />;
      if (block.width === "full") return <FigureView figure={block.figure} className={bleed} full />;
      return <FigureView figure={block.figure} className={band} />;
    case "impact":
      return (
        <section className={band}>
          {block.heading && <h2 className={heading}>{block.heading}</h2>}
          <dl className="grid gap-x-8 gap-y-10 border-t border-line pt-10 tablet:grid-cols-3">
            {block.items.map((item) => (
              <div key={item.label} className="flex flex-col-reverse justify-end gap-2">
                <dt className="text-body-sm text-ink-soft wide:text-body">{item.label}</dt>
                <dd className="text-figure-sm font-bold tracking-[-0.02em] text-ink wide:text-figure">{item.figure}</dd>
              </div>
            ))}
          </dl>
          {block.source && (
            <p className={caption}>
              <RichText value={block.source} />
            </p>
          )}
        </section>
      );
    case "embed":
      return (
        <figure className={band}>
          <VideoEmbed id={block.id} title={block.title} poster={block.poster} />
          {block.caption && (
            <figcaption className={caption}>
              <RichText value={block.caption} />
            </figcaption>
          )}
        </figure>
      );
    case "figures": {
      const odd = block.figures.length % 2 === 1;
      const grid = (
        <div className={`${block.caption ? "" : block.width === "measure" ? column : band} grid gap-x-8 gap-y-12 tablet:grid-cols-2`}>
          {block.figures.map((figure, i) => (
            <FigureView
              key={figure.media.src}
              figure={figure}
              half
              // An odd last figure sits centred under the pair, as on the old site.
              className={odd && i === block.figures.length - 1 ? "tablet:col-span-2 tablet:mx-auto tablet:w-[calc(50%-1rem)]" : ""}
            />
          ))}
        </div>
      );
      return block.caption ? (
        <figure className={block.width === "measure" ? column : band}>
          {grid}
          <figcaption className={caption}>{block.caption}</figcaption>
        </figure>
      ) : (
        grid
      );
    }
    case "chapter":
      return (
        <header className={`${band} flex flex-col items-start gap-2 border-t border-line pt-16 wide:pt-24`}>
          {block.eyebrow && <p className="text-caption-sm text-ink-muted wide:text-caption">{block.eyebrow}</p>}
          <h2 className="text-display-sm font-bold wide:text-display">{block.title}</h2>
        </header>
      );
  }
}

/**
 * Room each full-width figure leaves on a desktop screen, so the words around it stay in view: the title and facts
 * row under a page's opening, the text before and the caption after a figure further down.
 */
const RESERVE = { opening: "460px", page: "240px" } as const;
/** Screen height less the reserve, never under 360px on a short window. */
const screenCap = "tablet:max-h-[max(360px,calc(100svh_-_var(--reserve)))]";
/** As wide as that height allows at the media's own shape, inside the margins and never past the media band. */
const screenFit =
  "tablet:mx-auto tablet:w-[min(87vw,var(--container-media),calc(max(360px,calc(100svh_-_var(--reserve)))*var(--ratio)))]";

export function FigureView({
  figure,
  className,
  capped = false,
  half = false,
  full = false,
  wide = false,
  eager = false,
  screen = "page",
}: {
  figure: Figure;
  className?: string;
  capped?: boolean;
  half?: boolean;
  full?: boolean;
  /** Wider than the media band (a product still as a hero), shown whole. */
  wide?: boolean;
  eager?: boolean;
  /** For `full` figures: the page's opening, or a figure further down. Sets the room left for words. */
  screen?: keyof typeof RESERVE;
}) {
  const { media } = figure;
  const fits = full && figure.fit === "fit";
  const sizes = capped
    ? `${media.width}px`
    : fits
      ? "(min-width: 810px) 1080px, 100vw"
      : full
        ? "100vw"
        : wide
          ? "(min-width: 1490px) 1400px, 94vw"
          : half
            ? "(min-width: 1200px) 540px, (min-width: 810px) 44vw, 87vw"
            : "(min-width: 1200px) 1080px, 87vw";
  const vars = full
    ? ({ "--reserve": RESERVE[screen], "--ratio": `${media.width} / ${media.height}` } as CSSProperties)
    : undefined;
  return (
    <figure className={className} style={vars}>
      <Media
        media={media}
        capped={capped}
        sizes={sizes}
        eager={eager}
        focus={full && !fits ? figure.focus : undefined}
        className={full ? (fits ? screenFit : screenCap) : ""}
      />
      {figure.caption && (
        <figcaption
          // A fitted figure sits narrower than the band and centred, so its caption centres under it from tablet up.
          className={full ? `mx-auto w-[87vw] max-w-media ${caption}${fits ? " tablet:text-center" : ""}` : caption}
        >
          {figure.caption}
        </figcaption>
      )}
    </figure>
  );
}

function List({ items, ordered = false }: { items: ListItem[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`${ordered ? "list-decimal" : "list-disc"} space-y-3 pl-6 marker:text-ink-muted ${body}`}>
      {items.map((item, i) =>
        typeof item === "object" && !Array.isArray(item) ? (
          <li key={i}>
            <RichText value={item.text} />
            <ol className="mt-2 list-[lower-alpha] space-y-1 pl-6">
              {item.items.map((sub, j) => (
                <li key={j}>
                  <RichText value={sub} />
                </li>
              ))}
            </ol>
          </li>
        ) : (
          <li key={i}>
            <RichText value={item} />
          </li>
        ),
      )}
    </Tag>
  );
}

export function RichText({ value }: { value: Rich }) {
  if (typeof value === "string") return value;
  return value.map((run, i) => {
    if (typeof run === "string") return <Fragment key={i}>{run}</Fragment>;
    const text = run.strong ? <strong className="font-semibold text-ink">{run.text}</strong> : run.text;
    return run.href ? (
      <a key={i} href={run.href} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">
        {text}
      </a>
    ) : (
      <Fragment key={i}>{text}</Fragment>
    );
  });
}
