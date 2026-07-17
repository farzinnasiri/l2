import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "L2 | Turn understanding into language you can use",
  description:
    "Build usable language through meaningful reading, personal memory, practice, and conversation.",
};

export default function LandingOneLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
