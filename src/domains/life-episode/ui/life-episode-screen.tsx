"use client";

import Image from "next/image";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { useCoachAccess } from "@/domains/coach-access/ui/coach-access-provider";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useLifeEpisode } from "../client/use-life-episode";
import { EpisodeGame, type HomeLinkProps } from "./episode-game";
import styles from "./life-episode.module.css";

export function LifeEpisodeScreen() {
  const { user, loading: authLoading } = useAuth();
  const { profile, learningProfileId, loading } = useLanguage();
  if (authLoading || loading) return <main className={styles.gate}><Loader2 className="animate-spin" aria-label="Loading your Italian profile" /></main>;
  if (!user) return <main className={styles.gate}><p>Sign in to step into the piazzetta.</p><Button asChild><Link href="/sign-in?redirect_url=%2Flife">Sign in</Link></Button></main>;
  if (!profile || !learningProfileId || profile.learningLanguage !== "it") return <main className={styles.gate}><p>This episode is Italian-only for now.</p><Button asChild variant="outline"><Link href="/home">Back to L2</Link></Button></main>;
  return <ConnectedGame key={String(learningProfileId)} learningProfileId={learningProfileId} proficiency={profile.proficiencyLevel} defaultName={user.displayName?.includes("@") ? "" : user.displayName?.split(" ")[0] ?? ""} />;
}

function HomeLink(props: HomeLinkProps) {
  return <Link {...props} href="/home" />;
}

function ConnectedGame({ learningProfileId, proficiency, defaultName }: {
  learningProfileId: Id<"learningProfiles">; proficiency: number; defaultName: string;
}) {
  const game = useLifeEpisode(learningProfileId, proficiency);
  const { availability, loading } = useCoachAccess();
  return <EpisodeGame game={game} defaultName={defaultName} HomeLink={HomeLink}
    allowed={availability?.capabilities.life_episode_turn.allowed} accessLoading={loading}
    castSrc="/life/cast.png" art={<Image src="/life/piazzetta.png"
      alt="A sunny Italian piazza with your home, a vegetable market, a fountain, a newspaper kiosk and Nino's trattoria"
      fill priority sizes="(max-width: 640px) 190vw, 100vw" className={styles.worldArt} />} />;
}
