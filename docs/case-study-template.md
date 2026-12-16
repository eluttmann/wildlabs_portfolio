# Case study template

How to write a project page (a case study) for the Wild Labs portfolio: which sections, in what order, what each must
answer, and the rules every page follows. It covers the **story**. How a page is **built** (content file, route, media
sizes, type scale) is in [`design-system.md`](./design-system.md#adding-a-project-page); the content shape is
`src/content/case-study.ts`.

Use it when writing a new case study, or revising one, in this repo or from any other (see "Using this from Claude
Code" at the end).

## Who reads it, and how

1. **The skim (30 seconds).** A hiring manager, founder or investor reads the title, tagline, highlights, facts,
   headings, bold sentences, captions and impact figures, and nothing else. **Those alone must tell the whole story.**
2. **The read (3 to 5 minutes).** Someone deciding whether to talk to Eric reads the paragraphs, to learn how he thinks:
   what was hard, what he decided, and why.

Write for the skim first. Then make every paragraph earn the read.

## The structure

Sections in this order. **Required** ones appear on every page. **Optional** ones appear when the project has the
material. Headings are plain and literal ("User problem", not "Setting the stage"); a section may use a more specific
heading when it says more (World Lens's chapter is "Down to the building").

| # | Section | Required | Block (`case-study.ts`) | Answers |
|---|---|---|---|---|
| 1 | Opening | Yes | `tagline`, `facts`, `hero` | What is this, and what was my part? |
| 2 | Highlights | Optional | `highlights` | What did I do, and what did it change, in a few lines? |
| 3 | About <company> | Optional | `about` | Who was this for, and why does their scale matter? |
| 4 | User problem | Yes | `text` | Who was stuck, on what, and what did it cost them? |
| 5 | The solution | Yes | `text` + `figure` | What did we make, in one breath, and what does it look like? |
| 6 | My role | Yes | `points` or `list` | What did I own, decide and ship? |
| 7 | The design challenge | Yes | `points` | What was hard, and how did I resolve it? |
| 8 | The work | Yes | `figure` / `figures` | What does the product look like in use? |
| 9 | Chapter | Optional | `chapter` + blocks | What happened at a different scale, or in a second act? |
| 10 | Proof | Optional | `quotes` | What did users or customers say, in their words? |
| 11 | Impact | Yes | `impact` | What changed, in numbers I'm cleared to publish? |
| 12 | Takeaways | Yes | `points` or `text` | What did I learn, and what would I do next? |

"Next project" closes the page automatically.

### 1. Opening

- **Title:** the project's `title` in `projects.ts`. The 3D card may show a shorter `cardTitle`, and the 2D gallery its
  own wall label; the page always uses `title`.
- **Tagline:** the outcome for the user, in one sentence of under about 12 words. Say what someone can now do, not
  what the product is. Yes: "Simulate a disaster before it happens to analyze risk and costs." No: "An AI-powered
  geospatial risk platform."
- **Facts:** four short label and value pairs under the tagline (under About, when a page has it) and above the
  hero, always starting with **Role**, then **Craft** (the disciplines, e.g. "Product, design & engineering"), then
  **Years** (or **Year**), then the one fact that frames the work best (**Location**, **Scale**, **Client**, **Team**).
- **Hero:** the place, or the product in motion, after the facts. A place (a home, a city) crops to fill the width;
  an interface (a screen recording) uses `fit: "fit"` and is never cropped. See `design-system.md`, rule 5.
- **On desktop** (from 1200px wide), a page with facts opens as a two-column spread so a visitor can skim before the
  visuals: the title, tagline and Highlights on the left; the facts as a spec sheet, then "About <company>" in smaller
  type, on the right. Keep Highlights to two or three bullets so the two sides stay close in height.

### 2. Highlights (optional)

- The page's short version, for a reader who stops after the first screen: two to four bullets, each what Eric did
  and what it changed, as prose rather than fragments. Heading: "Highlights".
- Set it with the `highlights` field (a list of `Rich` items), not a block: the page renders it under the tagline,
  above "About <company>" and the hero.
- Start each bullet with a verb ("Designed", "Went from", "Helped"), since the page is about Eric; no "Eric" or "I".
- Put the figure in bold (`{ text: "200,000 square feet", strong: true }`), so a skim of the bold alone still reads.
- Cleared, sourced figures only, as in Impact. A figure can appear in both; Highlights is the summary, Impact the
  full account.
- Use it when the page's results would otherwise first appear far down; skip it when the tagline and facts already
  carry the outcome.
- Example: Pillar, "Designed and built a 0-to-1 AI tool that reviews engineering drawings, used to evaluate
  **200,000 square feet** of California homes for fire safety." / "Went from concept to revenue in **four months**,
  and helped clients save **25% on insurance** on projects featured in Dezeen and the Los Angeles Times."

### 3. About <company> (optional)

- One sentence on the company the work was for: what it is, its scale, and one or two marks of credibility (a
  ranking, its backers). Heading: "About" and the company's name ("About LangChain").
- Set it with the `about` field (`{ company, text }`), not a block: the page renders it under the tagline and above
  the hero, so the reader knows whose world it is before the product plays.
- Only when the company is notable to a reader; skip it for Eric's own ventures, where the opening already says it.
- Cited facts only, each source in the header comment. It frames the problem; it is not the impact of Eric's work.
- Example: LangChain, "LangChain is an agent development platform with 350 million downloads a month, was on the
  Forbes AI 50 list and is backed by Sequoia and Google's CapitalG."

### 4. User problem

- One or two short paragraphs. Name who was stuck, on what, and the stakes in money, time or risk.
- **One bold sentence** carries the problem on its own for the skim reader.
- Context that adds credibility (design partners, customers, where it ran) can follow as one plain line. The company's
  own scale goes in "About <company>", above.
- Example: World Lens, "Real estate, supply chain and construction teams react to complex risks after they happen,
  **leaving millions of dollars of assets exposed.**"

### 5. The solution

- One paragraph: what the product does, in plain words, from the user's side.
- Follow it with the product in action: a figure (ideally a short loop) that shows the core idea working.
- No feature lists here; the work section shows features.

### 6. My role

- What Eric personally owned, decided and shipped, in 3 to 5 titled points, each led by a verb ("Designed …",
  "Built …", "Set …"). This is the section a reader is looking for; never leave it implied by the facts row.
- Name the team around the work honestly ("with a team of 3 engineers").
- Earlier pages call this "Role: Founding Product Designer" or "What I shipped"; new pages use **"My role"**.

### 7. The design challenge

- 2 to 4 titled points. Each one names a **tension** (two things that pull against each other), then the
  **decision** and why.
- A good title says the tension: "A building standard, made for a homeowner". A weak title names a topic: "Usability".
- Rules of style are not design challenges. "Say money in words, not signs" belongs inside a point about trust, not on
  its own.

### 8. The work

- Figures that show the product in use, in story order. Pair related views with `figures`.
- **Every caption says what to notice**, in one sentence, so the captions alone retell the page. Yes: "Every
  feature an insurer asks about, found on the home and explained in a line." No: "The dashboard."
- A short heading may introduce a group of figures ("Down to the building", "Proving it in Hawaii").

### 9. Chapter (optional)

- A second act: a shift in scale (city to building, one home to a neighborhood), a second product, or a later version.
- Opens with `chapter` (a hairline and a large title), then one paragraph saying **why this act matters to the
  problem**, then its figures. Tie it back to the problem in the first sentence.
- When the chapter is related work rather than the same story, give it an `eyebrow` above the title (Pillar's
  "Other Pillar work") and place it after Impact, so its figures aren't read as this project's results. This is the
  only eyebrow the template allows.

### 10. Proof (optional)

- Short quotes from real users or customers, attributed by role and place ("Facilities director, a university campus"), never invented or
  paraphrased into quotation marks.

### 11. Impact

- Two or three figures, each large, with what it means in words beneath: "80,000" / "monthly active users".
- **Only figures Eric has cleared to publish.** Record who cleared them and when in the file's header comment.
- Never a `+`, `−` or `≈` on a figure. Say direction and approximation in the label ("about 200 homes", "a third
  faster").

### 12. Takeaways

- 2 or 3 lessons, each one sentence of what was learned and one of how it changed the next decision. Honest beats
  heroic: what didn't work, and what Eric would do next, is the most credible part of the page.

## Writing rules

- **Facts come only from sources.** Every claim traces to Eric, a deck, a resume or the product itself. List the
  sources in the case-study file's header comment (see `world-lens.ts`). Never invent figures, users, partners or
  results; the site's chat answers from this content and must not repeat an invention. A missing fact becomes a
  question to Eric, not a guess.
- **Plain words.** Short sentences, active voice, no jargon a homeowner or hiring manager would stop on.
- **Expand an acronym on first use**: "Insurance Institute for Business & Home Safety (IBHS)". Domain acronyms are not
  exempt.
- **US spelling**, as across the site: "color", "neighborhood", "organizing".
- **Numbers in words around them**: no `+`, `−` or `≈` on figures, in body copy or impact.
- **No eyebrows** (small labels above a heading). Lead with the heading. One exception: a related-work chapter's
  `eyebrow` (section 9).
- **First person for Eric's part** ("I designed …") and "we" for the team's.
- **Permissions:** partner names, logos and partner-made media appear only with permission. Show nobody's private
  address, permit set or personal data. Blur or omit baked-in third-party credits Eric hasn't cleared.

## Length

- About 600 to 1,000 words of body copy, and 6 to 10 figures. A reader should reach Impact in under five minutes.
- If a section runs past three paragraphs, it wants a figure or a cut.

## Before opening a PR

- [ ] The skim test: read only the tagline, highlights, facts, headings, bold sentences, captions and impact. Does it tell the story?
- [ ] All required sections are present, in order.
- [ ] "My role" says what Eric decided and shipped, with verbs.
- [ ] Each design challenge names a tension and a decision.
- [ ] Every caption says what to notice.
- [ ] Every fact and figure has a source in the header comment; impact figures are cleared.
- [ ] Acronyms expanded, US spelling, no `+`/`−`/`≈`, no eyebrows (except a related-work chapter's).
- [ ] No partner branding, private addresses or personal data without permission.
- [ ] Media follows `design-system.md` (WebP/MP4 sizes; places crop, interfaces fit).
- [ ] `pnpm check` passes, and the page reads well at 1440×900 and on a phone.

## File skeleton

```ts
import type { CaseStudy } from "@/content/case-study";

/** Sources: <who/what, and when>. Impact figures cleared by Eric on <date>. Media: <whose, any permissions>. */
export const project: CaseStudy = {
  path: "project",
  tagline: "<What a user can now do, in one sentence.>",
  role: "<Role>",
  // Optional: highlights: ["<Verb-first: what you did>", ["<What it changed:> ", { text: "<figure>", strong: true }]],
  // Optional: about: { company: "<Company>", text: "<One cited sentence of company context.>" },
  hero: { media: { /* place or product in motion */ } /* , fit: "fit" for an interface */ },
  facts: [
    { label: "Role", value: "<Role>" },
    { label: "Craft", value: "<Disciplines>" },
    { label: "Years", value: "<YYYY to YYYY>" },
    { label: "<Location | Scale | Client | Team>", value: "<…>" },
  ],
  blocks: [
    { kind: "text", heading: "User problem", paragraphs: [/* who, what, stakes; one bold sentence */] },
    { kind: "text", heading: "The solution", paragraphs: [/* one paragraph */] },
    { kind: "figure", figure: { media: { /* product in action */ }, caption: "<What to notice>" } },
    { kind: "points", heading: "My role", points: [/* 3 to 5, verb first */] },
    { kind: "points", heading: "The design challenge", points: [/* 2 to 4 tensions and decisions */] },
    // The work: figure / figures, captions that say what to notice
    // Optional: { kind: "chapter", title: "<Second act>" }, then its blocks
    // Optional: { kind: "quotes", heading: "What customers said", quotes: [...] }
    { kind: "impact", heading: "Impact", items: [/* cleared figures, meaning in words */] },
    { kind: "points", heading: "Takeaways", points: [/* 2 to 3 lessons */] },
  ],
};
```

## Using this from Claude Code

- **In this repo**, `CLAUDE.md` points here, so every session knows the template exists.
- **From any repo on this machine**, the user-level skill `case-study` (`~/.claude/skills/case-study/SKILL.md`) loads
  this file by its absolute path, `/Users/eric/build/wildlabs_portfolio/docs/case-study-template.md`. This file is
  the one source; the skill only points to it, so there's nothing to keep in step.
