import type { CaseStudy } from "@/content/case-study";

/**
 * Sources: Eric (Dec 13, 2026): Founding Product Builder 2025 to 2026, fire and wind, impact figures cleared to
 * publish. Pillar's repo (webapp-pillar, main): shipped surfaces (plan review, photo self-inspection, broker links,
 * FORTIFIED cost estimator, community onboarding, Palisades story), commit history (Eric wrote most of it, Oct 2025 to
 * Dec 2026) and product docs for the decisions behind the design challenges and takeaways ("never direct-to-consumer";
 * "a new peril or use case changes configuration, not screens"; "Our estimate is indicative, not firm").
 * Media: Pillar's own (Mariposa sample home, feature render, self-rendered Palisades scenario video). Partner names
 * other than the public IBHS standards are left out until cleared.
 *
 * The About Pillar overview is Eric's own wording (Dec 15, 2026).
 * Highlights are Eric's own paragraph, set as bullets (Dec 15, 2026): 200,000 square feet, four months from concept to
 * revenue, 25% insurance savings, and the press coverage (Architectural Digest, per Eric, Dec 16, 2026).
 *
 * From Eric's 2026 resume, at his request (Dec 16, 2026): $40M of homes processed (replacing $20M), the Architectural
 * Digest feature (replacing Dezeen and the Los Angeles Times), the "Fire engineers guide accuracy" design challenge (fire
 * chief engineers annotate AI recommendations, building a labeled benchmark for model evals; heading is Eric's) and the
 * second My role point (customer discovery, roadmap, prototyping, metrics, led 2 engineers).
 *
 * The design challenge is Eric's own (Dec 15, 2026), replacing the four drafted from product docs.
 *
 * Hero and card cover: Pillar's walkthrough screen, from Eric's own screenshot (walkthrough_1_fresh, Dec 15, 2026),
 * cropped to the app.
 *
 * The user problem is Eric's own wording (Dec 15, 2026).
 *
 * Plan review screens: Eric's own screenshots (Dec 15, 2026). The owners' names, street address, the architect's title
 * block, the fire department approval stamp and the street name on the site plan are replaced or removed; the residence
 * name and address shown are made up.
 * Offer screens: Eric's own screenshots (Dec 15, 2026), cropped below the browser so the homeowner's share link
 * doesn't show; the real address is replaced with a made-up Santa Barbara one, the same as the photo capture map. Insurer and lender
 * names (Mercury Insurance, Clean Energy Credit Union) are shown as captured: to confirm they're cleared.
 * Photo capture screens: Eric's own phone screenshots (Dec 15, 2026); the address is a made-up Santa Barbara one
 * (2200 Coastline Ridge Rd), shared with the offer screens.
 *
 * Takeaways removed at Eric's request (Dec 15, 2026).
 *
 * My role is Eric's own wording (Dec 15, 2026).
 */
export const pillar: CaseStudy = {
  path: "pillar",
  tagline: "AI engineering drawing review for fire-safe, insurable homes.",
  role: "Founding Product Builder",
  highlights: [
    [
      "Designed and built a 0-to-1 AI tool that reviews engineering drawings, used to evaluate ",
      { text: "200,000 square feet", strong: true },
      " of California homes for fire safety.",
    ],
    [
      "Went from concept to revenue in ",
      { text: "four months", strong: true },
      ", and helped clients save ",
      { text: "25% on insurance", strong: true },
      " on projects featured in Architectural Digest.",
    ],
  ],
  about: {
    company: "Pillar",
    text: [
      { text: "Pillar", href: "https://buildwithpillar.com/" },
      "'s spatial AI software helps homeowners build disaster-safe and insurable homes in high risk areas like California and Florida. Pillar AI evaluates components against fire safe and hurricane physical engineering standards.",
    ],
  },
  heroWidth: "wide",
  hero: {
    media: {
      kind: "image",
      src: "/work/pillar/walkthrough-step1.webp",
      alt: "Pillar's walkthrough of a fire-safe home: hotspots on the house and the first of four steps, fire-safe materials",
      width: 2800,
      height: 1613,
    },
    fit: "fit",
  },
  facts: [
    { label: "Role", value: "Founding Product Builder" },
    { label: "Craft", value: "Product, design & engineering" },
    { label: "Years", value: "2025 to 2026" },
    { label: "Location", value: "SF & LA" },
  ],
  blocks: [
    {
      kind: "text",
      heading: "User problem",
      paragraphs: [
        "Homeowners, fire chief engineers and insurers don't know if components are engineered to keep a fire from damaging the structure of a home.",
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
        "Homeowners upload engineering drawings or photos to evaluate which components of their home are built fire-safe, then share the results with insurers. AI recommends engineering adjustments connected to their location on the home, and says what already meets the standard, what it costs and the financing to pay for it.",
      ],
    },
    {
      kind: "figure",
      figure: {
        media: {
          kind: "image",
          src: "/work/pillar/plan-review.webp",
          alt: "Pillar's plan review of a home: 32 items that already meet the standard, each tied to a drawing sheet, beside a model of the house",
          width: 2160,
          height: 1220,
        },
        caption: "The plan review leads with what already meets the standard, and ties every finding to the drawing sheet it came from.",
      },
    },
    {
      kind: "figure",
      figure: {
        media: {
          kind: "image",
          src: "/work/pillar/plan-review-finding.webp",
          alt: "An open finding in Pillar's plan review: the requirement, a non-compliant status, the action to take and the reasoning, beside the site plan it cites",
          width: 2160,
          height: 1212,
        },
        caption: "Open a finding to see the requirement, the action to take and the reasoning, beside the drawing it cites.",
      },
    },
    {
      kind: "figures",
      width: "measure",
      caption: "A homeowner opens their link and photographs each fire-safety feature, roof to yard.",
      figures: [
        {
          media: {
            kind: "image",
            src: "/work/pillar/photo-capture-map.webp",
            alt: "Pillar on a phone: a drawing of the home with ten features to photograph, five already checked off",
            width: 720,
            height: 1566,
          },
        },
        {
          media: {
            kind: "image",
            src: "/work/pillar/photo-capture-yard.webp",
            alt: "Pillar on a phone: capturing the third of ten photos of the trees and yard, a slope of ornamental grasses",
            width: 720,
            height: 1566,
          },
        },
      ],
    },
    {
      kind: "figure",
      figure: {
        media: {
          kind: "image",
          src: "/work/pillar/offer-savings.webp",
          alt: "Pillar's offer: save $237 a year by moving from the California FAIR Plan to a standard policy, with four steps left to meet the insurer's standards",
          width: 2160,
          height: 1246,
        },
        caption: "The offer: what the homeowner saves on insurance, and the few steps left to earn it.",
      },
    },
    {
      kind: "figure",
      figure: {
        media: {
          kind: "image",
          src: "/work/pillar/offer-monthly.webp",
          alt: "Pillar's estimate: the four remaining upgrades cost $10,900, about $215 a month over five years",
          width: 2160,
          height: 1246,
        },
        caption: "Then what the work costs, and a monthly payment that keeps it within reach.",
      },
    },
    {
      kind: "points",
      heading: "The design challenge",
      points: [
        {
          title: "Understanding for the everyman",
          intro:
            "Fire-safe requirements are written for architects, engineers and inspectors, not for the homeowners who have to meet them.",
          ordered: true,
          items: [
            "Show each requirement and recommendation on the home itself, tied to its drawing or photo, with an example rendering of the fix. A homeowner works through a punch list, and each item opens the drawing or photo it came from.",
            "Lead with what's already done, so the list builds momentum toward finishing.",
          ],
        },
        {
          title: "Fire engineers guide accuracy",
          intro:
            "An AI review is only worth sharing with an insurer if it's right, and the people who can tell are fire chief engineers.",
          items: [
            "I designed a way for fire chief engineers to annotate the AI's recommendations inside the review itself.",
            "Each annotation becomes a labeled example in a benchmark we use to evaluate the model.",
          ],
        },
      ],
    },
    {
      kind: "points",
      heading: "My role",
      points: [
        {
          title: "Designed and built the product",
          items: [
            "As the founding product builder I led product, design and engineering, writing much of the production code for the web app and AI harness infrastructure.",
          ],
        },
        {
          title: "Product management",
          items: ["Owned customer discovery, the product roadmap, prototyping and metrics analysis, and led 2 engineers."],
        },
      ],
    },
    {
      kind: "impact",
      heading: "Impact",
      items: [
        { figure: "$40M", label: "of homes processed" },
        { figure: "200,000", label: "square feet of homes processed" },
        { figure: "25%", label: "saved on insurance costs" },
      ],
    },
    { kind: "chapter", title: "Palisades wildfire simulation", eyebrow: "Other Pillar work" },
    {
      kind: "text",
      paragraphs: [
        "A home is only as insurable as the street around it: a fire that reaches the neighbors reaches it too. After the Palisades fire, Pillar turned a simulation of the whole neighborhood, 8,402 homes, into a plan neighbors can act on together: which work, on which homes, stops the fire.",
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
  ],
};
