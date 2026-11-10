import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  turbopack: {
    root: process.cwd(),
  },
  webpack(config, { dev }) {
    // Keep local production caches small without changing the CI cache policy.
    if (
      !dev &&
      !process.env.CI &&
      config.cache &&
      typeof config.cache === "object" &&
      config.cache.type === "filesystem"
    ) {
      config.cache.compression = "gzip";
    }
    return config;
  },
};

export default withPWA(nextConfig);
