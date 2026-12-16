import type { CaseStudy } from "@/content/case-study";

/**
 * LangGraph Studio at LangChain (Jan to Apr 2025). Facts from Eric's LinkedIn export and Mach9 resume. LangChain's
 * download figure is from langchain.com (checked Dec 6, 2026); the launch video and the generative UI post are
 * LangChain's own (Eric, Dec 6, 2026). LangGraph Studio has since been renamed LangSmith Studio. The design challenges
 * are from Eric's own draft and answers (Dec 14, 2026). The LangChain context line (Eric, Dec 14, 2026): monthly downloads
 * from langchain.com (Dec 13, 2026), Forbes AI 50 (2025), Sequoia led the Series A (Sequoia's own posts), and CapitalG,
 * formerly Google Capital, led the $300M Series C (SiliconANGLE, Nov 12, 2026, citing the Wall Street Journal).
 */
export const langchain: CaseStudy = {
  path: "langchain",
  tagline: "A studio where developers watch AI agents reason through loops and workflows.",
  role: "Product design for LangGraph Studio",
  about: {
    company: "LangChain",
    text: [
      { text: "LangChain", href: "https://www.langchain.com/" },
      " is an agent development platform with 350 million downloads a month, was on the Forbes AI 50 list and is backed by Sequoia and Google's CapitalG.",
    ],
  },
  heroWidth: "media",
  hero: {
    media: {
      kind: "video",
      src: "/work/langchain/studio.mp4",
      poster: "/work/langchain/studio.webp",
      alt: "LangGraph Studio: an agent's graph on the left and its conversation thread running on the right",
      width: 1440,
      height: 972,
    },
  },
  facts: [
    { label: "Role", value: "Product designer" },
    { label: "Company", value: "LangChain" },
    { label: "Year", value: "2025" },
    { label: "Product", value: "LangSmith Studio" },
  ],
  blocks: [
    {
      kind: "text",
      heading: "User problem",
      paragraphs: [
        [
          "An AI agent is a loop of model calls, tools and decisions that's hard to see from the code. LangGraph Studio, now LangSmith Studio, lets a team ",
          { text: "visualize, run and debug that loop", strong: true },
          ". Enterprise teams at Apple, Visa, Uber, Replit and LinkedIn use it to build complex agents.",
        ],
        "I designed the studio's redesign for its public launch, and ran research with enterprise teams including AT&T, Visa, Bridgewater and GitLab.",
      ],
    },
    {
      kind: "embed",
      provider: "youtube",
      id: "Mi1gSlHwZLM",
      title: "LangSmith Studio v2: The Ultimate Agent Development Environment",
      poster: "/work/langchain/launch-poster.webp",
      caption: "The launch: Studio v2, LangChain's agent development environment.",
    },
    {
      kind: "points",
      heading: "The design challenge",
      points: [
        {
          title: "The agent system and single prompt all at once",
          items: [
            "AI engineers need the whole flow of an agent to see what's going wrong, a single prompt to fix it, then the whole flow again to check the fix.",
            "I designed preset zoom levels: select a node, open its accordion to edit the prompt inside, then rerun the whole system. The graph stays highlighted as you drill down, so the path you came in by never disappears.",
            "The graph animates as a run moves through it, so you watch the flow of processing, not only the result.",
          ],
        },
        {
          title: "Iterate on a prompt without leaving the run",
          items: [
            "Changing a prompt used to mean leaving the run you were debugging, and losing its context.",
            "The prompt playground opens inline: edit the prompt and rerun it against a dataset right where the run happened.",
          ],
        },
      ],
    },
    {
      kind: "points",
      heading: "What I shipped",
      points: [
        { title: "Studio redesign", items: ["Simplified the studio so you move from the whole agent to a single prompt and back."] },
        { title: "Prompt playground", items: ["Edit a prompt inline and rerun it against a dataset without leaving the run."] },
        {
          title: "Agent architecture builder",
          items: ["Draw an agent's graph without code, then export it. A low-code path for people in sales, operations and marketing."],
        },
        {
          title: "Generative UI",
          items: [
            [
              "A prototype of agents that answer with interface, not only text. LangChain went on to ",
              {
                text: "launch native generative UI in LangGraph",
                href: "https://www.linkedin.com/posts/native-generative-ui-support-in-langgraph-share-7306007824306708480-KJSq/",
              },
              ".",
            ],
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
            src: "/work/langchain/dataset.mp4",
            poster: "/work/langchain/dataset.webp",
            alt: "The prompt playground: a dataset of inputs and reference outputs, with results filling in as it runs",
            width: 872,
            height: 720,
          },
          caption: "The playground, editing a prompt against a dataset inline.",
        },
        {
          media: {
            kind: "video",
            src: "/work/langchain/builder.mp4",
            poster: "/work/langchain/builder.webp",
            alt: "The builder: nodes and conditional edges drawn on a canvas, then the generated code for the agent",
            width: 1060,
            height: 720,
          },
          caption: "The builder: draw the graph, get the code.",
        },
      ],
    },
    {
      kind: "figure",
      figure: {
        media: {
          kind: "image",
          src: "/work/langchain/generative-ui.webp",
          alt: "A generative UI answer to 'Book a hotel to NYC in 10 days': a row of hotel cards with photos and ratings",
          width: 1800,
          height: 892,
        },
        caption: "Generative UI: the agent answers a booking request with cards you can act on.",
      },
    },
    {
      kind: "impact",
      heading: "LangChain at scale",
      items: [
        { figure: "350M", label: "open source downloads a month, and rising" },
        { figure: "1B", label: "open source downloads in all, and rising" },
        { figure: "AI 50", label: "Forbes' list of top AI companies, 2025" },
      ],
      source: ["Downloads from ", { text: "langchain.com", href: "https://www.langchain.com/" }, ", December 2026."],
    },
  ],
};
