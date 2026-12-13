import type { CaseStudy } from "@/content/case-study";

/**
 * Facts from Eric (Dec 13, 2026): Founding Product Builder 2025 to 2026, fire and wind, and the impact figures are
 * cleared to publish. Media is Pillar's own (webapp-pillar `public/`): the Mariposa sample home, the homeowner
 * feature render and the self-rendered Palisades scenario video. No partner logos or partner-made renders.
 */
export const pillar: CaseStudy = {
  path: "pillar",
  tagline: "Prove a home is built to survive a disaster, and get it insured.",
  role: "Founding Product Builder",
  hero: {
    media: {
      kind: "image",
      src: "/projects/pillar/cover.webp",
      alt: "A white stucco home with a clay tile roof and fire-resistant planting below the mountains",
      width: 1600,
      height: 900,
    },
  },
  facts: [
    { label: "Role", value: "Founding Product Builder" },
    { label: "Craft", value: "Product, design & engineering" },
    { label: "Years", value: "2025 to 2026" },
    { label: "Risks", value: "Wildfire and wind" },
  ],
  blocks: [
    {
      kind: "text",
      heading: "The problem",
      paragraphs: [
        [
          "In places most exposed to disaster, like the wildfire country of California and the hurricane coast around Miami, insurers are pulling back. ",
          { text: "Homeowners can't get insurance, even when their home is built to survive.", strong: true },
          " An insurer has no simple way to see that a roof, a vent or a strip of gravel along the walls is the thing that keeps a fire out.",
        ],
      ],
    },
    {
      kind: "figure",
      figure: {
        media: {
          kind: "image",
          src: "/work/pillar/embers.webp",
          alt: "An illustrated house catching fire as embers spread across the ground and onto its roof",
          width: 1366,
          height: 936,
        },
        caption: "Most homes lost to wildfire are lit by embers, not the fire front: through a vent, a gutter or the base of a wall.",
      },
    },
    {
      kind: "text",
      heading: "The solution",
      paragraphs: [
        "Pillar lets a homeowner show an insurer that their home is built disaster-safe, using the photos on their phone and the architectural drawings they already have.",
        "Spatial AI reads both against the standards insurers trust, like the Insurance Institute for Business & Home Safety (IBHS) Wildfire Prepared Home for fire and FORTIFIED for wind, then finds each feature that matters on the home and says what is left to do.",
      ],
    },
    {
      kind: "figure",
      figure: {
        media: {
          kind: "image",
          src: "/work/pillar/features.webp",
          alt: "A stucco home with labels on its roof, vents, wall base and the defensible space around it",
          width: 1572,
          height: 819,
        },
        caption: "Every feature an insurer asks about, found on the home and explained in a line.",
      },
    },
    {
      kind: "figures",
      figures: [
        {
          media: {
            kind: "image",
            src: "/work/pillar/floorplan.webp",
            alt: "The floor plan of a three-bedroom home",
            width: 1200,
            height: 1200,
          },
          caption: "Drawings show what a photo can't, inside the walls and under the roof.",
        },
        {
          media: {
            kind: "image",
            src: "/work/pillar/vent.webp",
            alt: "A close-up of a fine-mesh vent under a clay tile roof",
            width: 1200,
            height: 1200,
          },
          caption: "Photos prove the details, like a vent fine enough to stop an ember.",
        },
      ],
    },
    {
      kind: "points",
      heading: "The design challenge",
      points: [
        {
          title: "A building standard, made for a homeowner",
          items: [
            "The standards run to dozens of requirements written for inspectors. The work was to turn them into a short walk around the house that anyone can finish on a phone.",
          ],
        },
        {
          title: "One home, many readers",
          items: [
            "The same findings have to read clearly to a homeowner, a broker and an insurer, each looking for something different.",
          ],
        },
        {
          title: "Plain words about money",
          items: ["Say what a homeowner saves or pays in words and colour, never with a sign to decode."],
        },
      ],
    },
    { kind: "chapter", title: "Pacific Palisades" },
    {
      kind: "text",
      paragraphs: [
        "One home is only as safe as the street around it. After the Palisades fire, Pillar turned a fire simulation of the whole neighbourhood, 8,402 homes, into a plan a community can act on: which work, on which homes, stops the fire.",
      ],
    },
    {
      kind: "figure",
      width: "measure",
      figure: {
        media: {
          kind: "video",
          src: "/work/pillar/palisades.mp4",
          poster: "/work/pillar/palisades.webp",
          alt: "Fire spreading down into the Pacific Palisades on a satellite map, then receding as each round of work is added",
          width: 720,
          height: 1280,
        },
        caption: "Clearing vegetation, then hardening the homes on the edge, then the homes inside: each step pulls the fire back.",
      },
    },
    {
      kind: "impact",
      heading: "Impact",
      items: [
        { figure: "$20M", label: "of homes processed" },
        { figure: "200,000", label: "square feet of homes processed" },
      ],
    },
  ],
};
