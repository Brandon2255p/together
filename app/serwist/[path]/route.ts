import { createSerwistRoute } from "@serwist/turbopack";

// Bundles app/sw.ts with the build's precache list and serves it at /serwist/sw.js (/sw.js rewrites here, see
// next.config.ts). A classic script, not a module: the push subscription's registration has always been one.
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "app/sw.ts",
  useNativeEsbuild: false,
  esbuildOptions: { format: "iife" },
  // the build's assets, and the icons push notifications use
  globPatterns: [".next/static/**/*.{js,css,woff2,svg,png,webp}", "public/*.png"],
});
