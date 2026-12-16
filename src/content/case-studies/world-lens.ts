import type { CaseStudy } from "@/content/case-study";

/**
 * Facts from Eric's 2025 portfolio deck (World Lens section), the Mach9 resume and Eric (Dec 6, 2026): co-founder,
 * and the impact figures are cleared to publish. My role is from Eric's 2026 resume (World Lens, Apr to Sep 2025),
 * added at his request (Dec 16, 2026).
 */
export const worldLens: CaseStudy = {
  path: "world-lens",
  tagline: "Simulate a disaster before it happens, then see what it costs.",
  role: "Co-founder: product, design & engineering",
  hero: {
    media: {
      kind: "video",
      src: "/work/world-lens/prompt.mp4",
      poster: "/work/world-lens/prompt.webp",
      alt: "World Lens over the Bay Area under cloud: a prompt box, suggested scenarios, then a simulation starting",
      width: 1600,
      height: 900,
    },
    // Its prompt bar and scenario chips sit along the bottom, so a crop only trims sky.
    focus: "50% 100%",
  },
  facts: [
    { label: "Role", value: "Co-founder" },
    { label: "Craft", value: "Product, design & engineering" },
    { label: "Year", value: "2025" },
    { label: "Scale", value: "City to building" },
  ],
  blocks: [
    {
      kind: "text",
      heading: "User problem",
      paragraphs: [
        [
          "Real estate, supply chain and construction teams react to complex risks after they happen, ",
          { text: "leaving millions of dollars of assets exposed.", strong: true },
        ],
        "Design partners: U.S. Special Operations Command, U.S. Navy, Wilson Construction and DPR Construction.",
      ],
    },
    {
      kind: "text",
      heading: "The solution",
      paragraphs: [
        "World Lens is a geospatial AI product that simulates a disaster in a real place, so a team can see the risk and price the response before it's needed. Start from a prompt or a suggested scenario, and the world sets up the simulation.",
      ],
    },
    {
      kind: "figure",
      width: "full",
      figure: {
        media: {
          kind: "video",
          src: "/work/world-lens/hero.mp4",
          poster: "/work/world-lens/hero.webp",
          alt: "A digital twin of San Francisco: the camera passes under the Bay Bridge towards the downtown skyline",
          width: 1920,
          height: 824,
        },
        caption: "Every simulation runs in a digital twin of a real place: here, San Francisco from under the Bay Bridge.",
      },
    },
    {
      kind: "points",
      heading: "My role",
      points: [
        {
          title: "Designed the simulation",
          items: [
            "Designed a physical AI simulation: a digital twin that assesses the cost and impact of emergency response in cities and supply chains.",
          ],
        },
        {
          title: "Crafted the run",
          items: [
            "Crafted the run experience for a four-stage agent, from input through simulation and visualization to analysis, with real-world visuals and a risk matrix.",
          ],
        },
        {
          title: "Built the 3D and AI interaction",
          items: [
            "Built it with Three.js, React Three Fiber, Vercel and the OpenAI API, so a person can chat with language models and geospatial models.",
          ],
        },
      ],
    },
    {
      kind: "points",
      heading: "The design challenge",
      points: [
        {
          title: "A multi-step agent, start to finish",
          items: [
            "Every run moves through four stages: input, simulation, visualization, then analysis. The question was how to keep a person with it the whole way.",
          ],
        },
        {
          title: "The two-step dance",
          items: [
            "Run automatically until the risk matrix is ready.",
            "Move between stages with smooth transitions, so the camera never jerks.",
            "Say what is happening at each step, so the person stays connected to the work.",
          ],
        },
      ],
    },
    {
      kind: "figures",
      figures: [
        {
          media: {
            kind: "video",
            src: "/work/world-lens/agents.mp4",
            poster: "/work/world-lens/agents.webp",
            alt: "A 7.0 San Francisco earthquake simulation: a list of agents beside the map, then the affected area in red",
            width: 1354,
            height: 988,
          },
          caption: "Version 1: agents play out a 7.0 earthquake in San Francisco to weigh emergency response investment.",
        },
        {
          media: {
            kind: "video",
            src: "/work/world-lens/analysis.mp4",
            poster: "/work/world-lens/analysis.webp",
            alt: "The camera drops through cloud onto San Francisco's waterfront while a risk matrix and analysis fill the panel",
            width: 1600,
            height: 900,
          },
          caption: "A generated risk matrix and PDF report turn the simulation into a takeaway a team can act on.",
        },
      ],
    },
    {
      kind: "text",
      heading: "Down to the building",
      paragraphs: [
        "Construction teams need to see risk at the level of the building they're putting up, not the city. Version 2 brings the simulation down to a single site.",
      ],
    },
    {
      kind: "figures",
      figures: [
        {
          media: {
            kind: "video",
            src: "/work/world-lens/building.mp4",
            poster: "/work/world-lens/building.webp",
            alt: "A construction site in a city block with a risk heat map spreading across it in red, yellow and blue",
            width: 1076,
            height: 604,
          },
          caption: "Version 2: risk as a heat map across a live construction site.",
        },
        {
          media: {
            kind: "image",
            src: "/work/world-lens/building-laptop.webp",
            alt: "World Lens on a laptop: a building's systems in 3D with an issue list and costs beside it",
            width: 2400,
            height: 1350,
          },
          caption: "Each issue on the building comes with its cost and time to fix.",
        },
      ],
    },
    {
      kind: "impact",
      heading: "Impact",
      items: [
        { figure: "80,000", label: "monthly active users" },
        { figure: "650", label: "simulations run every week" },
        { figure: "$1.3M", label: "investment offer" },
      ],
    },
  ],
};
