import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "L2 | Turn language you notice into language you can use",
  description:
    "L2 connects meaningful reading, personal language memory, retrieval, conversation, and specific feedback.",
};

export default function LandingTwoLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
