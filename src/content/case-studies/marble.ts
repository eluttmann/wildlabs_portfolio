import type { CaseStudy } from "@/content/case-study";

/**
 * Marble, built with MKThink (the deck calls it Spatial IQ). Facts from Eric's 2025 portfolio deck, LinkedIn export
 * and Mach9 resume; Eric confirmed "24 hours to 10 seconds" (Dec 6, 2026).
 */
export const marble: CaseStudy = {
  path: "marble",
  tagline: "Decades of data about a place, in seconds.",
  role: "Product management & product design, for MKThink",
  hero: {
    media: {
      kind: "video",
      src: "/work/marble/hero.mp4",
      poster: "/work/marble/hero.webp",
      alt: "Marble zooming from the Hawaiian islands to Diamond Head State Monument, then its trails and facilities",
      width: 1600,
      height: 1034,
    },
    fit: "fit",
  },
  facts: [
    { label: "Role", value: "Product manager & designer" },
    { label: "Client", value: "MKThink" },
    { label: "Years", value: "2023 to 2024" },
    { label: "Team", value: "3 engineers" },
  ],
  blocks: [
    {
      kind: "text",
      heading: "User problem",
      paragraphs: [
        [
          "The people who run campuses and public land invest ",
          { text: "$100M budgets", strong: true },
          " across buildings, environment and people, using data scattered across decades of reports, drawings and spreadsheets.",
        ],
        "With MKThink's CEO, I turned 25 years of architectural consulting into a repeatable software product: a geospatial AI app for institutions like Stanford University and the State of Hawaii.",
      ],
    },
    {
      kind: "figure",
      width: "full",
      figure: {
        media: {
          kind: "image",
          src: "/work/marble/stanford.webp",
          alt: "Marble's system view for Stanford University: a data summary above a 3D aerial map of the campus",
          width: 2400,
          height: 1552,
        },
        caption: "Stanford University, as a system: every building, its data and its documents in one place.",
        fit: "fit",
      },
    },
    {
      kind: "text",
      heading: "Organizing a place",
      paragraphs: [
        "The challenge was organizing system data that never sat together: buildings, environment, finances and organizations. I indexed it by location and by scale, from a room to a country, so any question starts from where it is.",
      ],
    },
    {
      kind: "figures",
      figures: [
        {
          media: {
            kind: "image",
            src: "/work/marble/sketch-1.webp",
            alt: "Pencil sketch of the Inventory layout: a row of key figures above a map, with a tall side panel",
            width: 1600,
            height: 1200,
          },
          caption: "Sketches for the Inventory MVP: key figures first, the map below.",
        },
        {
          media: {
            kind: "image",
            src: "/work/marble/sketch-2.webp",
            alt: "A page of small pencil thumbnails trying different arrangements of map, list and panels",
            width: 1600,
            height: 2134,
          },
          caption: "Layout studies.",
        },
        {
          media: {
            kind: "image",
            src: "/work/marble/sketch-3.webp",
            alt: "Pencil sketch of a site map shaded in two tones, with a legend running from strong awareness to none",
            width: 1600,
            height: 2134,
          },
          caption: "Shading a site by awareness, from strong to none.",
        },
      ],
    },
    {
      kind: "text",
      heading: "Proving it in Hawaii",
      paragraphs: [
        "We validated the concept with Hawaii's Department of Land and Natural Resources: a 3D twin of the state's land, organized so a manager can move from the islands to one park, then to its trails and facilities.",
      ],
    },
    {
      kind: "figures",
      figures: [
        {
          media: {
            kind: "image",
            src: "/work/marble/hawaii-islands.webp",
            alt: "Map of the Hawaiian islands with 52 parks marked and a summary of their amenities",
            width: 2400,
            height: 1552,
          },
          caption: "The state: 52 parks and their amenities.",
        },
        {
          media: {
            kind: "image",
            src: "/work/marble/hawaii-trails.webp",
            alt: "Diamond Head crater from above with its hiking trails drawn in red, yellow and green by condition",
            width: 2400,
            height: 1552,
          },
          caption: "One park: Diamond Head's trails, colored by condition.",
        },
      ],
    },
    {
      kind: "text",
      heading: "The product",
      paragraphs: [
        "We tested the MVP with spatial views and a generative AI chat that answers from both structured data and unstructured documents, including PDF drawings. It works at site scale and building scale.",
      ],
    },
    {
      kind: "figures",
      figures: [
        {
          media: {
            kind: "image",
            src: "/work/marble/risk.webp",
            alt: "Ocean Plant site view: a risk rating of Relatively High beside an aerial photo of the buildings",
            width: 2400,
            height: 1552,
          },
          caption: "Risk at site scale.",
        },
        {
          media: {
            kind: "image",
            src: "/work/marble/site.webp",
            alt: "Stanford University site view: key counts above an aerial photo of the campus",
            width: 2400,
            height: 1552,
          },
          caption: "A site, summarized.",
        },
        {
          media: {
            kind: "image",
            src: "/work/marble/building.webp",
            alt: "Building view with a data table and an AI chat answering a question about square footage",
            width: 2400,
            height: 1552,
          },
          caption: "A building, with chat over its data.",
        },
        {
          media: {
            kind: "image",
            src: "/work/marble/documents.webp",
            alt: "Stanford University: an AI answer quoting a campus framework plan, beside the source document",
            width: 2400,
            height: 1552,
          },
          caption: "Answers drawn from decades of reports and drawings, with the source beside them.",
        },
      ],
    },
    {
      kind: "impact",
      heading: "Impact",
      items: [
        { figure: "10 seconds", label: "to find data that used to take 24 hours" },
        { figure: "Up to 8%", label: "of weekly billable hours freed for higher-value work" },
        { figure: "25 years", label: "of consulting turned into a product" },
      ],
    },
  ],
};
