import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";
import { BASE_PATH } from "./lib/paths";

const nextConfig: NextConfig = {
  basePath: BASE_PATH || undefined,
  allowedDevOrigins: ["**.cloudfront.net"],
  experimental: {
    turbopackPluginRuntimeStrategy: "workerThreads",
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

export default withSerwist(nextConfig);
