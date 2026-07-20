import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api",
        "/chat",
        "/digest",
        "/home",
        "/library",
        "/onboarding",
        "/practice",
        "/settings",
        "/sign-in",
        "/sign-up",
      ],
    },
    sitemap: "https://myl2.app/sitemap.xml",
  };
}
