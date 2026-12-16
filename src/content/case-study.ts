/**
 * Long-form project pages (e.g. /ombi). Each case study hangs off its project in projects.ts, so
 * projects.ts stays the one content source for 2D, 3D and the chat.
 * Copy comes from the old 2D site (2d.ericluttmann.com) with house-style fixes only.
 */
import type { ExhibitMedia } from "@/content/projects";

/** A run of inline text: plain, or a link and/or emphasis. */
export type Run = string | { text: string; href?: string; strong?: boolean };
/** One paragraph or list item: a plain string, or runs when it carries links or emphasis. */
export type Rich = string | Run[];

export type ListItem = Rich | { text: Rich; items: Rich[] };

/** `width` and `height` on figure media are the source pixel size; the layout sets the display size. */
export interface Figure {
  media: ExhibitMedia;
  caption?: string;
  /**
   * How full-width media fits one desktop screen, so the words around it stay in view. `crop` (default; places, like
   * a home or a city) fills the width and trims around `focus`. `fit` (interfaces: screen recordings, product views)
   * shrinks inside the margins and is never cropped. Phones show media whole either way.
   */
  fit?: "crop" | "fit";
  /** What a crop keeps, as a CSS object-position: "50% 100%" keeps the bottom edge (a prompt bar, say). */
  focus?: string;
}

export type CaseStudyBlock =
  | { kind: "text"; heading?: string; paragraphs: Rich[] }
  | { kind: "list"; heading?: string; ordered?: boolean; items: ListItem[] }
  /**
   * Titled sub-points under one heading (Key design elements, Takeaways). `intro` sets a paragraph above a point's
   * items, e.g. a design challenge stated before the decisions that resolved it.
   */
  | { kind: "points"; heading?: string; points: { title: string; intro?: Rich; ordered?: boolean; items: Rich[] }[] }
  | { kind: "quotes"; heading?: string; quotes: { text: string; by: string }[] }
  /**
   * `measure` keeps tall media (phones) in the reading column; default spans the media width; `full` runs edge to
   * edge for the moments the page is built around (a place, a product in motion).
   */
  | { kind: "figure"; figure: Figure; width?: "measure" | "media" | "full" }
  /**
   * Figures side by side. `width: "measure"` keeps a pair of phone screens in the reading column; `caption` sits
   * under the whole group, for figures that tell one moment together.
   */
  | { kind: "figures"; figures: Figure[]; width?: "measure"; caption?: string }
  /**
   * A new chapter of the page (DBC's Order and Manage), set off by a hairline. `eyebrow` is a small label above the
   * title, in the fact labels' style, for a chapter outside the main story (Pillar's "Other Pillar work"). The one
   * place an eyebrow is allowed (Eric, Dec 16, 2026).
   */
  | { kind: "chapter"; title: string; eyebrow?: string }
  /**
   * Results, said in words: a large figure with what it means beneath (e.g. "80,000" / "monthly active users").
   * Never a +, − or ≈ on a figure; direction and approximation belong in the label.
   */
  | { kind: "impact"; heading?: string; items: { figure: string; label: string }[]; source?: Rich }
  /** A video hosted elsewhere, shown as a poster until the visitor presses play. */
  | { kind: "embed"; provider: "youtube"; id: string; title: string; poster: string; caption?: Rich };

/** A short fact about the work (Role, Team, When), set in a row under the page's opening. */
export interface CaseStudyFact {
  label: string;
  value: string;
}

export interface CaseStudy {
  /** URL segment, kept from the old 2D site so its links can redirect one to one (e.g. "dbc" is /dbc). */
  path: string;
  tagline: string;
  role: string;
  /**
   * "Highlights": two to four bullets for the skim reader, each what Eric did and what it changed, with the figure
   * in bold. Set under the tagline, above "About <company>" and the hero (see docs/case-study-template.md, section 2).
   */
  highlights?: Rich[];
  /**
   * "About <company>": one cited sentence on the company the work was for, set under the tagline and above the
   * hero. Only when the company is notable to a reader (see docs/case-study-template.md, section 3).
   */
  about?: { company: string; text: Rich };
  /** Plays under the title, before any text: the place, or the product in motion. */
  hero?: Figure;
  /**
   * `full` (default) runs a place edge to edge; `media` keeps a screen recording in the media band, where its
   * interface reads at a natural size instead of as a giant screenshot; `wide` gives a product still more room
   * (up to 1400px), shown whole and never cropped.
   */
  heroWidth?: "full" | "media" | "wide";
  facts?: CaseStudyFact[];
  blocks: CaseStudyBlock[];
}
