import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  agentRules: false,
  // 6 MB limits the raw multipart body (cover up to 5 MB plus boundaries and the other fields); the 5 MB cover limit itself is checked in createBook.
  // proxyClientMaxBodySize: Next buffers each request body for the proxy (/library/:path* and the auth pages) up to this size and then
  // stops reading (warning in the log, the request goes on with the partial body). 6 MB is the lowest safe value: the same as the
  // Server Action limit, so a 5 MB cover upload (plus multipart overhead) is never truncated; the default would be 10 MB.
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "6mb" }, proxyClientMaxBodySize: "6mb" },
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
