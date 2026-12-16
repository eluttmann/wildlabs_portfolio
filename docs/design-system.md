# Design system: the 2D world

The 2D gallery (`/?view=2d`) and the project pages (`/ombi`, `/autoresearcher`, `/world-lens`, `/marble`, `/langchain`, `/dbc`, `/vr`) share one
system, taken from the Framer home page: white walls, black type, the work does the talking. The 3D
world is the home page (`/`, rewritten to `/world` in `next.config.ts` since Nov 12); see
[The 3D home's overlay](#the-3d-homes-overlay) for the type and labels drawn over it.

Tokens live in `src/app/globals.css`. Colours are mirrored in `src/design/tokens.ts`; the type scale,
widths and breakpoints are DOM-only.

## Principles

1. **Exhibits fill the screen; reading pages start reading.** Each gallery exhibit fills the viewport. On a
   project page the story begins on the first screen: slim nav, left-aligned title block, and the
   header takes no more than about a third of the viewport (first paragraph around 300px down on a
   900px-tall screen, as on the old 2D site). Never give a reading page a full-height hero.
2. **Type and space make the hierarchy.** No cards, shadows, borders or badges. A hairline (`border-line`)
   only marks a new chapter or the end of a page.
3. **The object is the hero.** Media is larger than the text next to it and breaks out of the reading column.
4. **Quiet colour.** Black, two greys, white. The one accent is link blue, and only on inline links.
5. **Say it in words.** No `+`, `−` or `≈` on figures ("more than 250 interviews"), and spell out domain
   acronyms on first use.
6. **No eyebrows.** Lead with the headline. Labels on links and figures ("Next project", captions) are fine. One
   exception: a case-study chapter about related work may carry one, in the fact-label style ("Other Pillar work").
7. **One 24px frame.** The home's first screen sits in an even 24px frame on every edge, at every size: the full
   nav's row is pinned 24px from the top with the painting, toggle and ABOUT hanging from that one top line, and
   the hero's bottom row (ワイルド, ERIC LUTTMANN, © 2026) sits 24px from the bottom on the same side edges (Dec 13).
8. **Left-align text that wraps.** Centre a headline only while it holds its designed lines (three, from `tablet`
   up). Below `tablet` it wraps further, so its lines go flush left: phones and small tablets in portrait (Dec 13).
9. **Optical centre.** A headline alone on a screen sits a little above the true middle: the gallery hero is
   raised a tenth of the screen height (centre about 46 to 47.5% down) (Dec 13).

## Colour

| Token | Value | Use |
|---|---|---|
| `paper` | `#ffffff` | Page background |
| `ink` | `#111111` | Titles, linked titles, emphasis |
| `ink-soft` | `#333333` | Body copy, descriptions |
| `ink-muted` | `#86868b` | Credits, roles, captions, list markers |
| `ink-2` | `#5b5d60` | Hover state on linked titles |
| `line` | `#d3d4d2` | Hairlines |
| `link` | `#0099ff` | Inline links in copy |
| `selection` / `on-selection` | `ink` / `paper` | Highlighted text: ink with white type, in place of the browser's blue (Dec 14) |

**Highlighting text.** Selected text turns ink with white type on every surface, as on openai.com: the 2D gallery,
project pages and the 3D home's project window. Images and video take no tint. Controls are not copy, so black pill
buttons (`bg-ink` with text) are `select-none`, and the highlight never disappears into them. In the 3D home the
whole world is `select-none`, so dragging to look around never highlights the headline or footer; the project
window opts back in with `select-text`.

## Type

Helvetica Neue stack only. Each role has a size below `wide` (`-sm`) and one from `wide` up.

| Token | Size / line | Weight | Role |
|---|---|---|---|
| `text-display` | 48 / 52 | Bold | Exhibit titles, chapter titles, project page titles (`tablet` up) |
| `text-display-sm` | 36 / 40 | Bold | The same below `wide` |
| `text-heading` | 28 / 34 | Bold | Section headings on project pages |
| `text-lede` / `-sm` | 24 / 30, 20 / 26 | Regular, medium for quotes | Taglines, exhibit descriptions, pull quotes |
| `text-body` / `-sm` | 19 / 30, 17 / 27 | Regular | Paragraphs and lists |
| `text-caption` / `-sm` | 16 / 20, 14 / 18 | Regular | Credits, roles, captions |

The gallery hero headline (40px, bold, all caps, 0.02em tracking) and intro (48px, medium) are one-offs
kept from Framer. On phones the headline is `min(40px, 8.8vw)` so UNDERSTANDING always fits, broken after each
line's first word (ENABLE / ACCESS TO / UNDERSTANDING / & ACTION / THROUGH / SPATIAL AI) in a centred box with
flush-left lines, and the name is centred near the bottom of the screen.

Small labels never go below 11px (Apple's smallest caption size). Uppercase reads larger than sentence case at
the same size, so pair an 11px uppercase label with 12px sentence case to match their capitals.

## Layout

| Token | Value | Use |
|---|---|---|
| `max-w-measure` | 680px | Reading column for text (about 70 characters) |
| `max-w-media` | 1080px | Media, figure grids, chapter rules, page footer |
| `max-w-wide` | 1400px | A product still as a case study hero (`heroWidth: "wide"`), shown whole |
| `tablet:` | 810px | Larger type steps, nav size |
| `wide:` | 1200px | Two-column exhibits, desktop type scale |

Both widths sit inside `w-[87vw]`, so phones keep a 6.5% margin each side. Project-page sections are
spaced `gap-16` (64px), `gap-24` (96px) from `wide` up.

## Components

| Component | File | Role |
|---|---|---|
| `GalleryNav` | `src/components/gallery/GalleryNav.tsx` | Painting (home), view toggle, ABOUT. Full bar on both homes, items top-aligned 24px down; `compact` (slim, centred) on reading pages. Shared by 2D and 3D so nothing moves when the view toggles |
| `GalleryHero` | `src/components/gallery/GalleryHero.tsx` | Gallery first screen: headline, then the ワイルド / ERIC LUTTMANN / © 2026 row |
| `WorldCredit` | `src/components/world/WorldCredit.tsx` | "World model rendered with" and the provider's logo, in the 3D home's footer |
| `GalleryExhibit` | `src/components/gallery/GalleryExhibit.tsx` | One project per screen; links to its page or outside site |
| `Media` | `src/components/gallery/Media.tsx` | Image or silent looping video at the media's aspect ratio |
| `CaseStudyPage` | `src/components/case-study/CaseStudyPage.tsx` | Compact nav; on a page with facts, an opening spread from `wide` up (title, tagline and Highlights left; facts as a spec sheet, then "About <company>", right; as wide as the hero), stacked below `wide`; then hero, blocks, next project |
| `CaseStudyBlockView` | `src/components/case-study/CaseStudyBlocks.tsx` | Renders text, list, points, quotes, figure(s), chapter, impact, embed |
| `ProjectCard` | `src/components/world/ProjectCard.tsx` | A project's glass card in the 3D world: its `cover` and `cardTitle` (else `title`) and role |
| `ProjectWindow` | `src/components/world/ProjectWindow.tsx` | The window a card opens: cover, `title`, the exhibit's credits and description (with its link), and the case study link |

## The 3D home's overlay

Everything drawn over the world is white (`text-paper`) with a soft shadow (`text-shadow-sm`), legible on sky,
granite and grass.

- **Headline:** centred over the sky on arrival, fades at the visitor's first move.
- **Footer:** where you are and what rendered it. The place (`world.label`, 11px uppercase, 0.14em tracking) and
  the world-model credit (12px sentence case, 90% white) split to the two corners on a shared baseline from
  `tablet` up, and stack on one left edge on phones. The footer clears the iPhone home indicator.
- **World-model credit:** shows visitors how the place was made, the way an AI product shows which model ran
  (education and self-branding more than attribution, Eric, Dec 13). No link. Each world names its provider in
  `renderedBy` (`src/components/world/worlds.ts`); the providers are in `src/components/world/worldModels.ts`:
  World Labs (Marble, then Atlas), Google DeepMind (Genie 4, for the live meadow) and Odyssey. A logo is a white,
  transparent WebP cropped tight at `public/brands/<id>.webp`, set on the text's baseline at 15px; a provider
  without one shows its name.

## Adding a project page

What a page says, and in what order, is in [`case-study-template.md`](./case-study-template.md). This section covers how it is built.

1. Write `src/content/case-studies/<project>.ts` as a `CaseStudy` (types in `src/content/case-study.ts`). Optional
   fields: `highlights` (bullets shown as "Highlights" under the tagline, above "About <company>"), `about`
   (`{ company, text }`, shown as "About <company>" under the tagline and above the hero),
   `hero`, `heroWidth` (`full` for a place, `media` for a screen recording, `wide` for a product still) and `facts`.
2. Attach it to the project in `src/content/projects.ts` as `caseStudy`.
3. Add `src/app/(2d)/<path>/page.tsx` (copy an existing one). The gallery exhibit links there automatically.
4. Put media in `public/work/<path>/`: WebP at up to 2× display width, MP4 muted with `+faststart`.
5. Full-width media (a full hero, or a figure with `width: "full"`) is held to one desktop screen so the words around it
   stay in view: the screen height less 460px at the opening (title and facts) or 240px further down (text before,
   caption after). Places crop to fill the width, around `focus` (a CSS object-position). Interfaces set `fit: "fit"`:
   they shrink inside the margins and are never cropped, and their caption centres under them from tablet up. Phones
   show media whole.
6. Phone screens go in pairs: a `figures` block with `width: "measure"` sets two side by side in the reading column
   (about 330px each), and `caption` sits once under the pair when they show one moment together.

### A project's names and images

One project shows in three places, each with its own fields in `src/content/projects.ts`:

| Where | Title | Image | Words |
|---|---|---|---|
| 2D gallery | `exhibit.title` (the Framer wall label) | `exhibit.media` | `exhibit.description` with its `descriptionLink`, `exhibit.credits` |
| 3D glass card | `cardTitle`, else `title` | `cover`, else the exhibit's image or poster | `role` |
| 3D window and case study | `title` | `cover` (window), `caseStudy.hero` (page) | The exhibit's description and credits (window), the case study (page) |

A card cover is a WebP in `public/projects/<slug>/`: 16:9 at 1600 × 900, or 1:2 with `format: "portrait"` (Ombi's is
640 × 1280), with an optional muted loop in `video`. It shows
the work itself, never a device mockup: the glass is the frame.
