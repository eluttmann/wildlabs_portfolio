import posthog from "posthog-js";

// Product analytics (PostHog). Runs once in the browser before the app is interactive.
// The project key is public by design (it can only send events). With no key set, e.g. a fresh
// clone or a preview without the env var, analytics stays off and nothing is loaded.
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

if (key) {
  try {
    posthog.init(key, {
      // Same-origin proxy (see `next.config.ts`) so ad blockers don't drop events.
      api_host: "/ingest",
      ui_host: process.env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "https://eu.posthog.com" : "https://us.posthog.com",
      // Pinned config snapshot: SPA pageviews and pageleaves on history changes, anonymous
      // visitors without person profiles. Bump the date deliberately, not by upgrading.
      defaults: "2026-08-30",
    });
  } catch {
    // Analytics must never break the site.
  }
}
