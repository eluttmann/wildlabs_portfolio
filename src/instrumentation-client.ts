import posthog from "posthog-js";

// Product analytics (PostHog). Runs once in the browser before the app is interactive.
// The project key is public by design (it can only send events). With no key set, e.g. a fresh
// clone or a preview without the env var, analytics stays off and nothing is loaded.
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

// Internal traffic. Visiting any page with `?internal=1` marks this browser as internal (Eric's own
// visits); `?internal=0` clears it. Internal browsers still send events, tagged `is_internal: true`,
// so instrumentation can be checked live, and PostHog's "internal and test users" filter drops
// them from metrics. Tagged per event, not per person, because visitors have no person profiles.
const INTERNAL_STORAGE_KEY = "wl_internal";

function isInternalBrowser(): boolean {
  try {
    const flag = new URLSearchParams(window.location.search).get("internal");
    if (flag === "1") window.localStorage.setItem(INTERNAL_STORAGE_KEY, "1");
    if (flag === "0") window.localStorage.removeItem(INTERNAL_STORAGE_KEY);
    return window.localStorage.getItem(INTERNAL_STORAGE_KEY) === "1";
  } catch {
    // Storage can be blocked (privacy modes); treat the visit as external.
    return false;
  }
}

if (key) {
  try {
    const internal = isInternalBrowser();
    posthog.init(key, {
      // Same-origin proxy (see `next.config.ts`) so ad blockers don't drop events.
      api_host: "/ingest",
      ui_host: process.env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "https://eu.posthog.com" : "https://us.posthog.com",
      // Pinned config snapshot: SPA pageviews and pageleaves on history changes, anonymous
      // visitors without person profiles. Bump the date deliberately, not by upgrading.
      defaults: "2026-08-30",
      // Runs on every event, including the first pageview captured during init.
      before_send: (event) => {
        if (event && internal) event.properties = { ...event.properties, is_internal: true };
        return event;
      },
    });
  } catch {
    // Analytics must never break the site.
  }
}
