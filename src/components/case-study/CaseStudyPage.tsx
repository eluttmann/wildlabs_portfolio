import type { Metadata } from "next";
import Link from "next/link";
import { CaseStudyBlockView, FigureView } from "@/components/case-study/CaseStudyBlocks";
import { GalleryNav } from "@/components/gallery/GalleryNav";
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
        {/* Sits on the reading column's left edge so the story starts on the first screen, as on the old site. */}
        <header className="mx-auto flex w-[87vw] max-w-measure flex-col items-start gap-2 pt-8 pb-12 tablet:pt-12">
          <h1 className="text-display-sm font-bold text-balance tablet:text-display">{project.title}</h1>
          <p className="text-lede-sm text-ink-soft wide:text-lede">{caseStudy.tagline}</p>
          {!caseStudy.facts && <p className="text-caption-sm text-ink-muted wide:text-caption">{caseStudy.role}</p>}
        </header>

        {/* The skim first (what Eric did and what it changed), then who the work was for, before the hero. */}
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

        {/* Role, craft, years: what Eric did, read with the opening and before the hero. */}
        {caseStudy.facts && (
          <dl className="mx-auto mb-12 grid w-[87vw] max-w-measure grid-cols-2 gap-x-8 gap-y-6 tablet:grid-cols-4 wide:mb-16">
            {caseStudy.facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-caption-sm text-ink-muted wide:text-caption">{fact.label}</dt>
                <dd className="mt-1 text-body-sm text-ink wide:text-body">{fact.value}</dd>
              </div>
            ))}
          </dl>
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
