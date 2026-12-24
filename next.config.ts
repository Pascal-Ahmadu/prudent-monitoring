import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Makes Cloudflare bindings (D1, R2) available to `next dev` via getCloudflareContext().
initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  // cacheComponents / partialPrefetching are disabled: OpenNext on Cloudflare does not
  // fully support Cache Components yet (opennextjs-cloudflare#1318), and every portal
  // page is per-user dynamic data read from D1, so there is nothing to statically cache.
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
