"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";
import {
  captureEverydayJourneyFailure,
  captureEverydayJourneyInteraction,
} from "@/domains/vocabulary/client/everyday-journey-observability";
import {
  EVERYDAY_BANDS,
  EVERYDAY_JOURNEY_POLICY,
} from "@/domains/vocabulary/everyday-journey";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { localDateContext } from "@/platform/local-date";
import { toast } from "sonner";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const EASE_OUT = MOTION_EASE_OUT;

type StartPhase = "invitation" | "preparing" | "ready";

const PREPARATION_STEPS = [
  { label: "Finding your first ten Terms", progress: 28 },
  { label: "Checking your Term Library", progress: 62 },
  { label: "Adding today’s Practice", progress: 88 },
  { label: "Ready", progress: 100 },
] as const;

function wait(duration: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, duration));
}

export function EverydayJourneyStartDialog({
  learningProfileId,
  open,
  onOpenChange,
}: {
  learningProfileId: Id<"learningProfiles">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { language } = useLanguage();
  const languageLabel = LANGUAGES[language].label;
  const activate = useMutation(api.domains.vocabulary.everyday_journey.activate);
  const reduceMotion = useReducedMotion() === true;
  const { playSound } = useSoundEffects();
  const [phase, setPhase] = useState<StartPhase>("invitation");
  const [preparationStep, setPreparationStep] = useState(0);
  const previousOpen = useRef(false);

  useEffect(() => {
    if (open && !previousOpen.current) {
      setPhase("invitation");
      setPreparationStep(0);
      captureEverydayJourneyInteraction(String(learningProfileId), "activation_opened", {
        "everyday.source": "home",
      });
    }
    previousOpen.current = open;
  }, [learningProfileId, open]);

  useEffect(() => {
    if (phase !== "preparing") return;
    const timers = [
      window.setTimeout(() => setPreparationStep(1), 560),
      window.setTimeout(() => setPreparationStep(2), 1180),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [phase]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && phase === "preparing") return;
    if (!nextOpen) {
      captureEverydayJourneyInteraction(
        String(learningProfileId),
        phase === "ready" ? "first_practice_deferred" : "activation_dismissed",
        { "everyday.source": "home" },
      );
      setPhase("invitation");
      setPreparationStep(0);
    }
    onOpenChange(nextOpen);
  };

  const startJourney = async () => {
    setPhase("preparing");
    setPreparationStep(0);
    captureEverydayJourneyInteraction(String(learningProfileId), "activation_started", {
      "everyday.source": "home",
    });
    try {
      await Promise.all([
        activate({ learningProfileId, ...localDateContext() }),
        wait(reduceMotion ? 1200 : 1850),
      ]);
      setPreparationStep(3);
      await wait(reduceMotion ? 0 : 240);
      setPhase("ready");
      playSound("hero.milestone");
    } catch (error) {
      setPhase("invitation");
      setPreparationStep(0);
      playSound("notification.error");
      captureEverydayJourneyFailure(
        String(learningProfileId),
        "activation_failed",
        error,
        { "everyday.source": "home" },
      );
      toast.error(error instanceof Error ? error.message : "Could not start the Journey");
    }
  };

  const startFirstPractice = () => {
    captureEverydayJourneyInteraction(String(learningProfileId), "first_practice_started", {
      "everyday.source": "activation",
      "everyday.priority": 1,
      "everyday.step": 1,
    });
    playSound("navigation.forward");
    onOpenChange(false);
    router.push("/practice?mode=smart&scope=everyday_1000&size=10");
  };

  const currentPreparation = PREPARATION_STEPS[preparationStep];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="overflow-hidden p-0 sm:max-w-xl"
        showCloseButton={phase !== "preparing"}
        onEscapeKeyDown={(event) => {
          if (phase === "preparing") event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (phase === "preparing") event.preventDefault();
        }}
      >
        <div className="grid min-h-[24rem] grid-cols-[5.5rem_minmax(0,1fr)] gap-5 p-5 sm:min-h-[25rem] sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:gap-7 sm:p-7">
          <motion.aside
            layout
            className="flex items-start justify-center pt-1 sm:items-center sm:pt-0"
            transition={{ duration: reduceMotion ? 0 : 0.28, ease: EASE_OUT }}
          >
            <motion.div
              key={phase}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.92, rotate: -3 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.36, ease: EASE_OUT }}
            >
              <L2Face
                expression={phase === "preparing" ? "thinking" : phase === "ready" ? "excited" : "happy"}
                size="card"
                className="!w-[4.75rem] sm:!w-[7rem]"
              />
            </motion.div>
          </motion.aside>

          <div className="flex min-w-0 flex-col justify-center">
            <AnimatePresence mode="wait" initial={false}>
              {phase === "invitation" && (
                <motion.div
                  key="invitation"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -10 }}
                  transition={{ duration: reduceMotion ? 0 : 0.26, ease: EASE_OUT }}
                >
                  <DialogHeader className="text-left">
                    <DialogTitle className="text-2xl tracking-tight">Hi there!</DialogTitle>
                    <DialogDescription className="text-base leading-7">
                      Every day you’ll learn 10 of the most useful {languageLabel} words.
                    </DialogDescription>
                  </DialogHeader>
                  <p className="mt-4 text-sm leading-6 text-muted-foreground">
                    Finish today’s practice and the next set unlocks. Stick with it and you’ll know the 1,000 words you’ll hear and use most often.
                  </p>
                  <p className="mt-4 font-semibold">Ready to start?</p>
                  <DialogFooter className="mt-7 sm:justify-start">
                    <DialogClose asChild>
                      <Button variant="outline">Not now</Button>
                    </DialogClose>
                    <Button sound="interaction.confirm" onClick={() => void startJourney()}>
                      Start this Journey
                      <ArrowRight />
                    </Button>
                  </DialogFooter>
                </motion.div>
              )}

              {phase === "preparing" && (
                <motion.div
                  key="preparing"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -10 }}
                  transition={{ duration: reduceMotion ? 0 : 0.26, ease: EASE_OUT }}
                  aria-live="polite"
                >
                  <DialogHeader className="text-left">
                    <DialogTitle className="text-2xl tracking-tight">Getting your first ten ready</DialogTitle>
                    <DialogDescription>
                      I’m setting up your {languageLabel} path.
                    </DialogDescription>
                  </DialogHeader>

                  <div className="mt-8">
                    <Progress value={currentPreparation.progress} aria-label="Journey preparation progress" />
                    <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={currentPreparation.label}
                          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -5 }}
                          transition={{ duration: reduceMotion ? 0 : 0.2, ease: EASE_OUT }}
                          className="font-medium"
                        >
                          {currentPreparation.label}
                        </motion.span>
                      </AnimatePresence>
                      <span className="tabular-nums text-muted-foreground">{currentPreparation.progress}%</span>
                    </div>
                  </div>
                </motion.div>
              )}

              {phase === "ready" && (
                <motion.div
                  key="ready"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.3, ease: EASE_OUT }}
                >
                  <DialogHeader className="text-left">
                    <div className="mb-1 flex size-8 items-center justify-center rounded-full bg-success-soft text-success-foreground">
                      <Check className="size-4" />
                    </div>
                    <DialogTitle className="text-2xl tracking-tight">You’re on your way</DialogTitle>
                    <DialogDescription className="text-base">
                      Your first ten {languageLabel} Terms are ready.
                    </DialogDescription>
                  </DialogHeader>

                  <div className="mt-7 grid grid-cols-4 gap-2" aria-label="Everyday 1000 Journey path">
                    {EVERYDAY_BANDS.map((band, index) => (
                      <div key={band.priority} className="min-w-0">
                        <div className="flex items-center">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: index === 0 ? band.color : "var(--muted)" }}
                          />
                          {index < EVERYDAY_BANDS.length - 1 && <span className="h-px flex-1 bg-border" />}
                        </div>
                        <p className="mt-2 text-[11px] font-semibold tabular-nums text-muted-foreground">
                          {band.priority * EVERYDAY_JOURNEY_POLICY.termsPerPriority}
                        </p>
                      </div>
                    ))}
                  </div>

                  <DialogFooter className="mt-8 sm:justify-start">
                    <DialogClose asChild>
                      <Button variant="outline">I’ll start later</Button>
                    </DialogClose>
                    <Button autoFocus onClick={startFirstPractice}>
                      Practice my first 10
                      <ArrowRight />
                    </Button>
                  </DialogFooter>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
