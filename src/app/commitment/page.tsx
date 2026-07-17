import type { Metadata } from "next";
import { CommitmentExperience } from "@/components/onboarding/commitment-experience";

export const metadata: Metadata = {
  title: "A promise between us | L2",
};

export default function CommitmentPage() {
  return <CommitmentExperience />;
}
