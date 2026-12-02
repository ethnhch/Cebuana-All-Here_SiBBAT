import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workshop proxy serves the app under /app/ on port 8081.
  basePath: "/app",
  allowedDevOrigins: ["**.cloudfront.net"],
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
