import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "L2 | A language-learning relationship",
  description:
    "L2 remembers what you read, what you tried to say, and where you got stuck, then turns it into the next useful conversation.",
};

export default function LandingOneLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
