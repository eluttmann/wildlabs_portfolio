import type { Metadata } from "next";
import Link from "next/link";
import { CaseStudyBlockView, FigureView, RichText } from "@/components/case-study/CaseStudyBlocks";
import { GalleryNav } from "@/components/gallery/GalleryNav";
import type { CaseStudy } from "@/content/case-study";
import { caseStudyByPath, caseStudyProjects } from "@/content/projects";

export function caseStudyMetadata(path: string): Metadata {
  const project = caseStudyByPath(path);
  return { title: `Wild Labs: ${project.title}`, description: `${project.title}: ${project.caseStudy.tagline.replace(/\.$/, "")}.` };
}

/** A project page: slim nav and title, then the story in a reading column with media breaking out wider. */
export function CaseStudyPage({ path }: { path: string }) {
  const project = caseStudyByPath(path);
  const { caseStudy } = project;
  const next = caseStudyProjects[(caseStudyProjects.indexOf(project) + 1) % caseStudyProjects.length];

  return (
    <>
      <GalleryNav compact />
      <main className="pb-24 wide:pb-32">
        {caseStudy.facts ? (
          <OpeningSpread caseStudy={caseStudy} title={project.title} />
        ) : (
          <>
            {/* Sits on the reading column's left edge so the story starts on the first screen, as on the old site. */}
            <header className="mx-auto flex w-[87vw] max-w-measure flex-col items-start gap-2 pt-8 pb-12 tablet:pt-12">
              <h1 className="text-display-sm font-bold text-balance tablet:text-display">{project.title}</h1>
              <p className="text-lede-sm text-ink-soft wide:text-lede">{caseStudy.tagline}</p>
              <p className="text-caption-sm text-ink-muted wide:text-caption">{caseStudy.role}</p>
            </header>
            {(caseStudy.highlights || caseStudy.about) && (
              <div className="mb-12 flex flex-col items-center gap-12 wide:mb-16 wide:gap-16">
                {caseStudy.highlights && (
                  <CaseStudyBlockView block={{ kind: "list", heading: "Highlights", items: caseStudy.highlights }} />
                )}
                {caseStudy.about && (
                  <CaseStudyBlockView
                    block={{ kind: "text", heading: `About ${caseStudy.about.company}`, paragraphs: [caseStudy.about.text] }}
                  />
                )}
              </div>
            )}
          </>
        )}

        {/* The place or the product in motion, before the story starts. */}
        {caseStudy.hero &&
          (caseStudy.heroWidth === "wide" ? (
            <FigureView figure={caseStudy.hero} className="mx-auto mb-16 w-[94vw] max-w-wide wide:mb-24" wide eager />
          ) : caseStudy.heroWidth === "media" ? (
            <FigureView figure={caseStudy.hero} className="mx-auto mb-16 w-[87vw] max-w-media wide:mb-24" eager />
          ) : (
            <FigureView figure={caseStudy.hero} className="mb-16 w-full wide:mb-24" full screen="opening" eager />
          ))}

        <div className="flex flex-col items-center gap-16 wide:gap-24">
          {caseStudy.blocks.map((block, i) => (
            <CaseStudyBlockView key={i} block={block} />
          ))}
        </div>

        <nav
          aria-label="More work"
          className="mx-auto mt-24 flex w-[87vw] max-w-media flex-col gap-8 border-t border-line pt-16 tablet:flex-row tablet:items-end tablet:justify-between wide:mt-32"
        >
          <Link href={`/${next.caseStudy.path}`} className="group">
            <span className="block text-caption-sm text-ink-muted wide:text-caption">Next project</span>
            <span className="text-display-sm font-bold group-hover:underline wide:text-display">{next.title}</span>
          </Link>
          <Link href="/?view=2d" className="text-caption font-bold tracking-[0.02em] uppercase hover:underline">
            All work
          </Link>
        </nav>
      </main>
    </>
  );
}

/**
 * The page's opening, for a page with facts. On wide screens it is a spread as wide as the hero, so a visitor can skim
 * before the visuals: the story's hook on the left (title, tagline, highlights) and a spec sheet on the right (the
 * facts as a list, then "About <company>" in smaller type). Below `wide` it stacks in reading order: title,
 * highlights, About, facts.
 */
/**
 * One body size across the spread (19px from `wide` up) and one label style for its sections, so the two columns read
 * as one piece: four sizes in view (title, tagline, body, fact labels). Below `wide` the labels are the story's
 * section headings, as before.
 */
const spreadLabel = "mb-4 text-heading font-bold text-ink wide:mb-3 wide:text-body";

function OpeningSpread({ caseStudy, title }: { caseStudy: CaseStudy; title: string }) {
  const { facts = [], highlights, about } = caseStudy;
  const width = caseStudy.heroWidth === "media" ? "wide:max-w-media" : "wide:w-[94vw] wide:max-w-wide";
  // With only a title on the left, it sits on the facts' last line instead of floating above a long list.
  const align = highlights || about ? "wide:items-start" : "wide:items-end";
  return (
    <div
      className={`mx-auto mb-12 w-[87vw] max-w-measure pt-8 tablet:pt-12 wide:mb-16 wide:grid wide:grid-cols-12 wide:gap-x-12 ${width} ${align}`}
    >
      {/* Capped at the reading column's width, so Highlights wrap at a comfortable length, as the story below does. */}
      <div className="flex flex-col gap-12 wide:col-span-7 wide:max-w-measure">
        <header className="flex flex-col items-start gap-2">
          <h1 className="text-display-sm font-bold text-balance tablet:text-display">{title}</h1>
          <p className="text-lede-sm text-ink-soft wide:text-lede">{caseStudy.tagline}</p>
        </header>
        {highlights && (
          <section>
            <h2 className={spreadLabel}>Highlights</h2>
            <CaseStudyBlockView block={{ kind: "list", items: highlights }} className="w-full" />
          </section>
        )}
      </div>

      <div className="mt-12 flex flex-col gap-12 wide:col-span-5 wide:mt-0 wide:gap-8">
        {about && (
          <section className="wide:order-2">
            <h2 className={spreadLabel}>About {about.company}</h2>
            <p className="text-body-sm text-ink-soft wide:text-body">
              <RichText value={about.text} />
            </p>
          </section>
        )}
        {/* Role, craft, years: a row of pairs on small screens, a spec sheet with hairlines on wide ones. */}
        <dl className="grid grid-cols-2 gap-x-8 gap-y-6 tablet:grid-cols-4 wide:order-1 wide:grid-cols-1 wide:gap-0 wide:border-b wide:border-line">
          {facts.map((fact) => (
            <div key={fact.label} className="wide:grid wide:grid-cols-3 wide:gap-x-4 wide:border-t wide:border-line wide:py-3">
              <dt className="text-caption-sm text-ink-muted wide:text-caption wide:leading-[30px]">{fact.label}</dt>
              <dd className="mt-1 text-body-sm text-ink wide:col-span-2 wide:mt-0 wide:text-body">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
