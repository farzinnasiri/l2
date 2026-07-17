import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "L2 | A language coach that remembers",
  description:
    "L2 connects meaningful reading, focused practice, conversation, and specific feedback around your life and schedule.",
};

export default function LandingThreeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
