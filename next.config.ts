import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";
import { BASE_PATH } from "./lib/paths";

const nextConfig: NextConfig = {
  basePath: BASE_PATH,
  allowedDevOrigins: ["**.cloudfront.net"],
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
