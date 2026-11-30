import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  typedRoutes: true,
  env: {
    // the browser's saved screens are dropped when the build changes (app/(app)/_lib/query.tsx). Locally, every
    // restart of the dev server counts as a new build.
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? `local-${Date.now()}`,
  },
  // the service worker is built by a route (app/serwist/[path]) and has always lived at /sw.js
  rewrites: async () => [{ source: "/sw.js", destination: "/serwist/sw.js" }],
};

export default withSerwist(nextConfig);
