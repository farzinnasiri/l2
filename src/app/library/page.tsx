"use client";

import { useAuth } from "@/domains/identity/ui/auth-context";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TermList } from "@/components/term-list";
import { AddTermModal } from "@/components/add-term-modal";
import { Term } from "@/types";
import ProtectedRoute from "@/domains/identity/ui/protected-route";
import { APP_HEADER, APP_SHELL, PAGE_CONTAINER } from "@/constants/ui";
import type { Id } from "../../../convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { LanguageProfileSwitcher } from "@/domains/learning-profile/ui/language-profile-switcher";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { L2Mark } from "@/components/l2-mark";
import { LanguageGlyphBackground } from "@/components/language-glyph-background";

export default function LibraryPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [latestTerm, setLatestTerm] = useState<Term | null>(null);
  const [masteryMissionId, setMasteryMissionId] = useState<Id<"masteryMissions"> | null>(null);
  const openMission = useMutation(api.mastery.openMission);
  const { learningProfileId } = useLanguage();
  const missionOpened = useRef(false);

  useEffect(() => {
    setLatestTerm(null);
    setMasteryMissionId(null);
  }, [learningProfileId]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (!user || !learningProfileId || missionOpened.current) return;
    const missionId = new URLSearchParams(window.location.search).get("mission") as Id<"masteryMissions"> | null;
    if (!missionId) return;
    missionOpened.current = true;
    void openMission({ learningProfileId, missionId }).then((launch) => {
      if (launch.kind === "capture") setMasteryMissionId(missionId);
    });
  }, [learningProfileId, openMission, user]);

  if (loading || !user) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  return (
    <ProtectedRoute>
      <main className={`${APP_SHELL} relative isolate overflow-hidden pb-24`}>
        <LanguageGlyphBackground />
        <header className={`${APP_HEADER} sticky top-0 z-40`}>
          <div className={`${PAGE_CONTAINER} flex items-center justify-between py-3`}>
            <div className="flex items-center gap-3">
              <L2Mark className="size-10" priority />
              <div>
                <h1 className="text-2xl font-bold tracking-tight">L2</h1>
                <p className="text-xs font-medium text-muted-foreground">Phrase bank</p>
              </div>
            </div>
            <LanguageProfileSwitcher />
          </div>
        </header>

        <div className={`${PAGE_CONTAINER} relative z-10 pt-5`}>
          <TermList latestTerm={latestTerm} />
        </div>

        <div className="fixed bottom-24 right-[max(1.25rem,calc((100vw-48rem)/2-5rem))] z-40 flex flex-col items-center gap-3">
          <AddTermModal onTermAdded={setLatestTerm} masteryMissionId={masteryMissionId ?? undefined} defaultOpen={Boolean(masteryMissionId)} />
        </div>
      </main>
    </ProtectedRoute>
  );
}
