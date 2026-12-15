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
 * revenue, 25% insurance savings, and the Dezeen and Los Angeles Times coverage.
 *
 * To confirm with Eric: "My role" wording (and the team line), and the three takeaways, which read his documented
 * decisions as lessons.
 */
export const pillar: CaseStudy = {
  path: "pillar",
  tagline: "Prove a home is built to survive a disaster, and get it insured.",
  role: "Founding Product Builder",
  highlights: [
    "Designed a 0-to-1 AI tool that reviews engineering drawings.",
    [{ text: "200,000 square feet", strong: true }, " of California homes evaluated for fire safety."],
    ["Went from concept to revenue in ", { text: "four months", strong: true }, "."],
    [
      "Helped clients save ",
      { text: "25% on insurance", strong: true },
      ", on projects featured in Dezeen and the Los Angeles Times.",
    ],
  ],
  about: {
    company: "Pillar",
    text: [
      { text: "Pillar", href: "https://buildwithpillar.com/" },
      "'s spatial AI software helps homeowners build disaster-safe and insurable homes in high risk areas like California and Florida. Pillar AI evaluates components against fire safe and hurricane physical engineering standards.",
    ],
  },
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
          "In the places most exposed to disaster, like the wildfire country of California and the hurricane coast around Miami, insurers are pulling back. ",
          { text: "Homeowners can't get insurance, even when their home is built to survive.", strong: true },
        ],
        "An insurer has no simple way to see that a roof, a vent or a strip of gravel along the walls is the thing that keeps a fire or a storm out, and a homeowner has no simple way to show it.",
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
        "Pillar turns the photos on a homeowner's phone and the architectural drawings they already have into proof an insurer can read. AI checks the home against the standards insurers trust, the Insurance Institute for Business & Home Safety (IBHS) Wildfire Prepared Home for fire and FORTIFIED for wind, then says what already meets the standard, what's left to do, what it costs, and how to pay for it.",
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
      kind: "points",
      heading: "The design challenge",
      points: [
        {
          title: "A building standard, made for a homeowner",
          items: [
            "The standards are written for inspectors, with dozens of requirements. I turned them into a short walk around the house that anyone can finish on a phone, and a list that starts with what's already done.",
          ],
        },
        {
          title: "One proof, many readers",
          items: [
            "A homeowner, an agent and an insurer each need something different from the same review. Pillar checks every result before an agent sees it, and the agent and the homeowner each get their own journey instead of sharing one set of screens.",
          ],
        },
        {
          title: "Persuasive, but honest about money",
          items: [
            "Savings get a homeowner to act; a promise they can't keep loses them. Every estimate says it's a range, not a quote, money is said in words and color rather than signs, and no grant is counted unless it's guaranteed.",
          ],
        },
        {
          title: "Fire today, wind tomorrow",
          items: [
            "Built for wildfire first, the product had to stretch to hurricanes without starting over. A new risk changes the configuration, not the screens.",
          ],
        },
      ],
    },
    {
      kind: "points",
      heading: "My role",
      points: [
        {
          title: "Built the product, end to end",
          items: [
            "As the founding product builder I led product, design and engineering, and wrote most of the code, from the first commit to the last release.",
          ],
        },
        {
          title: "Designed the AI plan review",
          items: [
            "It reads a home's drawings against the IBHS standard, requirement by requirement, and returns a punch list: what already meets the standard, and the recommended steps, as a report a homeowner can download.",
          ],
        },
        {
          title: "Designed the photo inspection",
          items: [
            "A homeowner photographs their home; the review turns the photos into findings, a scope of work and a cost range that leads straight into financing.",
          ],
        },
        {
          title: "Built the way in, through brokers",
          items: [
            "An insurance agent adds one home, or a whole book of them, and each homeowner gets their own link that opens on what they could save on insurance.",
          ],
        },
      ],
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
    { kind: "chapter", title: "Pacific Palisades" },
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
    {
      kind: "impact",
      heading: "Impact",
      items: [
        { figure: "$20M", label: "of homes processed" },
        { figure: "200,000", label: "square feet of homes processed" },
      ],
    },
    {
      kind: "points",
      heading: "Takeaways",
      points: [
        {
          title: "Meet homeowners through people they already trust",
          items: [
            "Homeowners rarely came to us on their own, so we stopped asking them to. The product was rebuilt to reach them through their insurer, their agent or their contractor.",
          ],
        },
        {
          title: "Build for the next risk from the start",
          items: [
            "Moving from wildfire to wind showed which parts were really about fire. Keeping the risk in configuration, not in the screens, is what let one product serve both.",
          ],
        },
        {
          title: "Trust is the product",
          items: [
            "In insurance and financing, an honest range beats a confident number. Every estimate now says what it doesn't know.",
          ],
        },
      ],
    },
  ],
};
