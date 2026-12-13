import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  agentRules: false,
  // 6 MB limits the raw multipart body (cover up to 5 MB plus boundaries and the other fields); the 5 MB cover limit itself is checked in createBook.
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "6mb" } },
  cacheComponents: true,
  partialPrefetching: true,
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
