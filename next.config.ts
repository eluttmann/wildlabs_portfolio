import type { NextConfig } from "next";

// PostHog ingest hosts, proxied under /ingest so analytics isn't blocked as third-party.
const posthogRegion = process.env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "eu" : "us";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // PostHog's API paths end in a slash; don't redirect them.
  skipTrailingSlashRedirect: true,
  partialPrefetching: true,
  // The home page is the 3D world by default (Nov 12, Eric); `/?view=2d` serves the 2D gallery under the same URL.
  // Before the filesystem, so it wins over the static `/` page, which stays the 2D gallery. Old `/?view=3d` links
  // still land on the world.
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", missing: [{ type: "query", key: "view", value: "2d" }], destination: "/world" }],
      afterFiles: [
        { source: "/ingest/static/:path*", destination: `https://${posthogRegion}-assets.i.posthog.com/static/:path*` },
        { source: "/ingest/array/:path*", destination: `https://${posthogRegion}-assets.i.posthog.com/array/:path*` },
        { source: "/ingest/:path*", destination: `https://${posthogRegion}.i.posthog.com/:path*` },
      ],
      fallback: [],
    };
  },
  // The 2D gallery moved from /gallery to the home page, and then behind `?view=2d`.
  async redirects() {
    return [
      { source: "/gallery", destination: "/?view=2d", permanent: true },
      // AutoProspector was renamed AutoResearcher (Dec 6, 2026).
      { source: "/autoprospector", destination: "/autoresearcher", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
