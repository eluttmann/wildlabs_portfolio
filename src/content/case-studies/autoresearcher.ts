import type { CaseStudy } from "@/content/case-study";

/**
 * AutoResearcher at Omni Labs (Jan to Sep 2023), formerly shown here as AutoProspector; Eric renamed it (Dec 6, 2026).
 * Facts from the old 2D site, Eric's 2025 portfolio deck, LinkedIn export and Mach9 resume. The design vision,
 * prototype testing, onboarding and design system role line is from Eric's 2026 resume (Dec 16, 2026).
 */
export const autoresearcher: CaseStudy = {
  path: "autoresearcher",
  tagline: "Research that took sales teams days, done in minutes by an agent.",
  role: "Founding Product Designer at Omni Labs",
  heroWidth: "media",
  hero: {
    media: {
      kind: "video",
      src: "/work/autoresearcher/research.mp4",
      poster: "/work/autoresearcher/research.webp",
      alt: "AutoResearcher working through a list of target accounts, opening each company's LinkedIn page as it researches",
      width: 1600,
      height: 920,
    },
  },
  facts: [
    { label: "Role", value: "Founding product designer" },
    { label: "Company", value: "Omni Labs" },
    { label: "Year", value: "2023" },
    { label: "For", value: "Sales & go-to-market teams" },
  ],
  blocks: [
    {
      kind: "text",
      heading: "User problem",
      paragraphs: [
        [
          "Sales teams spend days researching the companies and people they want to reach, one browser tab at a time. AutoResearcher ",
          { text: "does that research in batch, in minutes", strong: true },
          ", so people make the human decisions up front and let compute handle the manual work.",
        ],
        "The MVP lived in Google Sheets. My job was to redesign it as a version 1 web app.",
      ],
    },
    {
      kind: "points",
      heading: "Designing an ambient agent",
      points: [
        {
          title: "The Mario star",
          items: [
            "We benchmarked products that supercharge a workflow, the way the star does in Super Mario. That feeling became the bar for research: set it going, and the work speeds up around you.",
          ],
        },
        {
          title: "One page for the whole workflow",
          items: [
            "Queue the prompts, run the automations and see the results in a single page, instead of jumping between a spreadsheet and browser tabs.",
          ],
        },
      ],
    },
    {
      kind: "figure",
      figure: {
        media: {
          kind: "video",
          src: "/work/autoresearcher/batch.mp4",
          poster: "/work/autoresearcher/batch.webp",
          alt: "A list of companies with AI columns filling in row by row as the agent researches each one",
          width: 1600,
          height: 952,
        },
        caption: "A batch of accounts, researched while you watch.",
      },
    },
    {
      kind: "figures",
      figures: [
        {
          media: {
            kind: "image",
            src: "/work/autoresearcher/finding-contacts.webp",
            alt: "Finding Contacts: a table of people by company, title and location, with a progress bar along the bottom",
            width: 2400,
            height: 1552,
          },
          caption: "Version 1: the agent finds the right contacts at each account.",
        },
        {
          media: {
            kind: "image",
            src: "/work/autoresearcher/reactions.webp",
            alt: "Chat messages from a customer demo: So cool. I'm freaking out, this is dope. The computer is alive. It's like a lil robot man.",
            width: 860,
            height: 912,
          },
          caption: "The chat during a customer demo. Names hidden.",
        },
      ],
    },
    {
      kind: "quotes",
      heading: "What customers said",
      quotes: [
        {
          // "[AutoResearcher]" replaces the product's earlier name, Omni, in the original quote.
          text: "[AutoResearcher] helped us 3X our revenue added & pipelined. We 10Xed our volume from 3,000 calls to 30,000 calls a month",
          by: "Jon Pike, Luma Health, Sr. Director of Go-to-Market Ops",
        },
        {
          text: "It’s like magic. Like a little robot man inside my computer doing everything for me.",
          by: "Terry H, Orum, VP of Engagement",
        },
      ],
    },
    {
      kind: "impact",
      heading: "Impact",
      items: [
        { figure: "3X", label: "revenue added and pipelined at Luma Health" },
        { figure: "10X", label: "call volume, from 3,000 to 30,000 a month" },
        { figure: "Minutes", label: "for research that used to take days" },
      ],
    },
    {
      kind: "text",
      heading: "Customers & investors",
      paragraphs: [
        "Customers include Alchemy, Orum, Luma Health, Gainsight, Carta and Dooly.",
        "Investors include Homebrew (Hunter Walk), BoxGroup, Jack Altman, Scott Belsky, and the founders of Behance, Airtable, Flexport, Carta, Lattice, NerdWallet, WePay and Tilt.",
      ],
    },
    {
      kind: "list",
      heading: "Role: Founding Product Designer",
      items: [
        "Designed the information architecture, UX and product design, and the customer success experience",
        "Owned the design vision, prototype user testing, onboarding and the design system",
        "Brought the prompting workflow into a single page: queue AI prompts, run automations, see the data",
        "Designed the prompt input and settings for researching company and contact data at scale",
        "Managed the product roadmap and backlog, wrote product specs, and brought Scrum into product development",
      ],
    },
  ],
};
