import { notFound } from "next/navigation";
import { FEATURES } from "@/constants/features";
import { LifeEpisodeScreen } from "@/domains/life-episode/ui/life-episode-screen";

export default function LifePage() {
  if (!FEATURES.LIFE_EPISODE_ENABLED) notFound();
  return <LifeEpisodeScreen />;
}
