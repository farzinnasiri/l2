"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Check, LockKeyhole, Route, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { cardSurface, daylightShadow } from "@/components/ui/card-surface";
import {
  EVERYDAY_BANDS,
  EVERYDAY_JOURNEY_POLICY,
  everydayBand,
} from "@/domains/vocabulary/everyday-journey";
import { EverydayJourneyStartDialog } from "@/domains/vocabulary/ui/everyday-journey-start-dialog";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import {
  captureEverydayJourneyFailure,
  captureEverydayJourneyInteraction,
} from "@/domains/vocabulary/client/everyday-journey-observability";
import { toast } from "sonner";
import { useAutoOverlay } from "@/platform/browser/auto-overlay-provider";

type EverydayJourney = FunctionReturnType<typeof api.domains.vocabulary.everyday_journey.get>;

export function EverydayJourneyCard({ learningProfileId, journey, embedded = false }: {
  learningProfileId: Id<"learningProfiles">;
  journey: EverydayJourney;
  embedded?: boolean;
}) {
  const unlockNextPriority = useMutation(api.domains.vocabulary.everyday_journey.unlockNextPriority);
  const [working, setWorking] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [autoUnlockEligible, setAutoUnlockEligible] = useState(false);
  const discoveryCaptured = useRef(false);
  const promptedPriority = useRef<number | null>(null);
  const autoPresentation = useRef(false);
  const reduceMotion = useReducedMotion();
  const { playSound } = useSoundEffects();
  const {
    granted: autoOverlayGranted,
    consume: consumeAutoOverlay,
    complete: completeAutoOverlay,
  } = useAutoOverlay(
    `everyday-unlock:${journey?.id ?? "none"}:${journey?.activePriority ?? 0}`,
    autoUnlockEligible,
    "everydayUnlock",
  );

  useEffect(() => {
    if (journey !== null || discoveryCaptured.current) return;
    discoveryCaptured.current = true;
    captureEverydayJourneyInteraction(String(learningProfileId), "discovery_shown");
  }, [journey, learningProfileId]);

  useEffect(() => {
    if (!journey?.canUnlockNext || promptedPriority.current === journey.activePriority) {
      setAutoUnlockEligible(false);
      return;
    }
    const promptKey = `l2:everyday-1000:unlock-prompted:${journey.id}:${journey.activePriority}`;
    try {
      if (window.localStorage.getItem(promptKey)) {
        setAutoUnlockEligible(false);
        return;
      }
    } catch {
      // The in-memory guard still prevents repeated prompts during this visit.
    }
    setAutoUnlockEligible(true);
  }, [journey]);

  useEffect(() => {
    if (!autoOverlayGranted || !journey?.canUnlockNext) return;
    promptedPriority.current = journey.activePriority;
    const promptKey = `l2:everyday-1000:unlock-prompted:${journey.id}:${journey.activePriority}`;
    try {
      window.localStorage.setItem(promptKey, "true");
    } catch {
      // The in-memory guard still prevents repeated prompts during this visit.
    }
    autoPresentation.current = true;
    consumeAutoOverlay();
    setUnlockOpen(true);
    captureEverydayJourneyInteraction(String(learningProfileId), "unlock_prompted", {
      "everyday.priority": journey.activePriority,
      "everyday.mastered": journey.bands[journey.activePriority - 1].mastered,
    });
  }, [autoOverlayGranted, consumeAutoOverlay, journey, learningProfileId]);

  const finishAutoPresentation = () => {
    if (!autoPresentation.current) return;
    autoPresentation.current = false;
    setAutoUnlockEligible(false);
    completeAutoOverlay();
  };

  const mastered = useMemo(
    () => journey?.bands.reduce((total, band) => total + band.mastered, 0) ?? 0,
    [journey],
  );

  if (!journey) {
    return (
      <>
        <section className={cn("rounded-2xl border border-border/70 bg-card", cardSurface, daylightShadow)}>
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Journey</p>
              <div className="mt-2 flex items-center gap-2">
                <Route className="size-5 shrink-0 text-primary" />
                <h2 className="text-xl font-bold tracking-tight">Everyday 1000</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Learn the words you’ll hear and use most.
              </p>
            </div>
            <Button className="shrink-0 rounded-full" onClick={() => setStartOpen(true)}>
              Start this Journey
            </Button>
          </div>
        </section>

        <EverydayJourneyStartDialog
          key="everyday-start"
          learningProfileId={learningProfileId}
          open={startOpen}
          onOpenChange={setStartOpen}
        />
      </>
    );
  }

  const unlock = async () => {
    setWorking(true);
    try {
      await unlockNextPriority({ learningProfileId });
      setUnlockOpen(false);
      finishAutoPresentation();
      playSound("hero.milestone");
      toast.success("The next Everyday 1000 band is open");
    } catch (error) {
      playSound("notification.error");
      captureEverydayJourneyFailure(
        String(learningProfileId),
        "unlock_failed",
        error,
        { "everyday.priority": journey.activePriority },
      );
      toast.error(error instanceof Error ? error.message : "Could not unlock the next band");
    } finally {
      setWorking(false);
    }
  };

  const activeBand = everydayBand(journey.activePriority);
  const activeProgress = journey.bands[journey.activePriority - 1];
  const nextBand = EVERYDAY_BANDS.find(
    (band) => band.priority === journey.activePriority + 1,
  ) ?? null;
  const openUnlock = () => {
    autoPresentation.current = false;
    captureEverydayJourneyInteraction(String(learningProfileId), "unlock_opened", {
      "everyday.priority": journey.activePriority,
    });
    setUnlockOpen(true);
  };
  const closeUnlock = () => {
    if (unlockOpen) {
      captureEverydayJourneyInteraction(String(learningProfileId), "unlock_dismissed", {
        "everyday.priority": journey.activePriority,
      });
    }
    setUnlockOpen(false);
    finishAutoPresentation();
  };

  return (
    <>
      <section className={cn("overflow-hidden", !embedded && ["rounded-2xl border border-border/70 bg-card", cardSurface, daylightShadow])}>
        <div className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-semibold text-primary">
                <Route className="size-4" />
                Everyday 1000
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {activeBand.label} · {activeProgress.introduced}/{EVERYDAY_JOURNEY_POLICY.termsPerPriority} introduced
              </p>
            </div>
            <div className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold tabular-nums text-primary">
              {mastered}/1000
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2" aria-label="Everyday 1000 journey progress">
            {journey.bands.map((band) => {
              const config = EVERYDAY_BANDS[band.priority - 1];
              const percent = Math.min(
                100,
                (band.mastered / EVERYDAY_JOURNEY_POLICY.termsPerPriority) * 100,
              );
              return (
                <div
                  key={band.priority}
                  className="min-w-0"
                  role="progressbar"
                  aria-label={`${config.label}: ${band.mastered} of ${EVERYDAY_JOURNEY_POLICY.termsPerPriority} Terms Mastered`}
                  aria-valuemin={0}
                  aria-valuemax={EVERYDAY_JOURNEY_POLICY.termsPerPriority}
                  aria-valuenow={band.mastered}
                >
                  <div className="relative h-2 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      initial={reduceMotion ? false : { width: 0 }}
                      animate={{ width: `${percent}%` }}
                      transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-y-0 left-0 rounded-full"
                      style={{ backgroundColor: config.color }}
                    />
                  </div>
                  <div className="mt-2 flex items-center gap-1">
                    {band.unlocked ? (
                      band.mastered >= EVERYDAY_JOURNEY_POLICY.masteredToUnlock ? <Check className="size-3 shrink-0 text-success" /> : <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: config.color }} />
                    ) : <LockKeyhole className="size-3 shrink-0 text-muted-foreground" />}
                    <span className={cn("truncate text-[10px] font-semibold", band.active ? "text-foreground" : "text-muted-foreground")}>{config.label}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {(journey.canUnlockNext || journey.status === "complete") && (
            <div className="mt-4 flex items-center justify-end border-t border-border/60 pt-3">
              {journey.canUnlockNext ? (
                <Button className="shrink-0 rounded-full" onClick={openUnlock}>Unlock</Button>
              ) : (
                <Sparkles className="size-6 shrink-0 text-success" />
              )}
            </div>
          )}
        </div>
      </section>

      <EverydayJourneyStartDialog
        key="everyday-start"
        learningProfileId={learningProfileId}
        open={startOpen}
        onOpenChange={setStartOpen}
      />

      <Dialog open={unlockOpen} onOpenChange={(open) => open ? openUnlock() : closeUnlock()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ready for {nextBand?.label ?? "the next band"}</DialogTitle>
            <DialogDescription>
              You’ve Mastered {activeProgress.mastered} {activeBand.label} Terms. The rest stay in review.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-3 rounded-xl bg-success-soft p-4 text-success-foreground">
            <Check className="size-5" />
            <span className="text-sm font-semibold">{activeProgress.mastered}/{EVERYDAY_JOURNEY_POLICY.termsPerPriority} Mastered</span>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeUnlock}>Not yet</Button>
            <Button disabled={working || !nextBand} onClick={() => void unlock()}>
              {working ? "Unlocking…" : `Unlock ${nextBand?.label ?? "next band"}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
