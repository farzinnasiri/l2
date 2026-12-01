import type { Metadata } from "next";

import LandingPage from "@/components/landing-page/next-landing-page";

export const metadata: Metadata = {
  title: "L2 | Your language teacher who remembers",
  description:
    "Meet L2: a language teacher who connects what you read, save, practise, and say—then picks up where you left off.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    title: "L2 | Your language teacher who remembers",
    description:
      "A language teacher who connects what you read, save, practise, and say—then picks up where you left off.",
    siteName: "L2",
  },
  twitter: {
    card: "summary",
    title: "L2 | Your language teacher who remembers",
    description:
      "A language teacher who connects what you read, save, practise, and say—then picks up where you left off.",
  },
};

export default LandingPage;
