"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, AudioLines, RotateCcw } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { L2Face } from "@/components/l2-face/l2-face";
import { useOnboarding } from "@/components/onboarding-provider";
import { useSoundEffects } from "@/components/sound-effects-provider";
import { Button } from "@/components/ui/button";
import { createWideEvent } from "@/lib/wide-events";
import type { L2Expression } from "@/types/l2-expression";
import { CommitmentBeatCopy, CommitmentSignature } from "./commitment-beat-content";
import { COMMITMENT_BEATS } from "./commitment-content";
import { CommitmentProgress, CommitmentSeal } from "./commitment-visuals";
import { useCommitmentNarration } from "./use-commitment-narration";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const OPENING_EXPRESSIONS: readonly L2Expression[] = ["neutral", "thinking", "happy", "winking"];

function firstName(name?: string | null) {
  if (!name || name.includes("@")) return "there";
  return name.trim().split(/[\s._-]+/).filter(Boolean)[0] || "there";
}

export function CommitmentExperience() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { user } = useAuth();
  const { profile } = useOnboarding();
  const { playSound } = useSoundEffects();
  const narration = useCommitmentNarration();
  const [started, setStarted] = useState(false);
  const [openingExpressionIndex, setOpeningExpressionIndex] = useState(0);
  const [beatIndex, setBeatIndex] = useState(0);
  const [signature, setSignature] = useState("");
  const [sealing, setSealing] = useState(false);
  const sealingRef = useRef(false);
  const milestoneTimer = useRef<number | null>(null);
  const navigationTimer = useRef<number | null>(null);
  const learnerName = useMemo(
    () => firstName(profile?.displayName ?? user?.displayName),
    [profile?.displayName, user?.displayName],
  );
  const beat = COMMITMENT_BEATS[beatIndex];

  useEffect(() => {
    createWideEvent("commitment_flow_view").success().emit();
    return () => {
      if (milestoneTimer.current !== null) window.clearTimeout(milestoneTimer.current);
      if (navigationTimer.current !== null) window.clearTimeout(navigationTimer.current);
    };
  }, []);

  useEffect(() => {
    if (started || reduceMotion) return;
    const timer = window.setInterval(() => {
      setOpeningExpressionIndex((current) => (current + 1) % OPENING_EXPRESSIONS.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [reduceMotion, started]);

  const trackBeat = (index: number) => {
    createWideEvent("commitment_beat_view")
      .set("commitment.beat", COMMITMENT_BEATS[index].id)
      .set("commitment.position", index + 1)
      .success()
      .emit();
  };

  const begin = () => {
    playSound("overlay.open");
    setStarted(true);
    trackBeat(0);
    narration.play(COMMITMENT_BEATS[0].id);
  };

  const move = (direction: 1 | -1) => {
    const nextIndex = beatIndex + direction;
    if (nextIndex < 0) {
      playSound("navigation.backward");
      setStarted(false);
      narration.stop();
      return;
    }
    if (nextIndex >= COMMITMENT_BEATS.length) return;
    playSound(direction > 0 ? "navigation.forward" : "navigation.backward");
    setBeatIndex(nextIndex);
    trackBeat(nextIndex);
    narration.play(COMMITMENT_BEATS[nextIndex].id);
  };

  const sign = () => {
    const signedName = signature.trim();
    if (signedName.length < 2 || sealingRef.current) return;
    sealingRef.current = true;
    playSound("interaction.confirm");
    createWideEvent("commitment_signed")
      .set("commitment.signature_length", signedName.length)
      .set("commitment.beats_viewed", COMMITMENT_BEATS.length)
      .success()
      .emit();
    setSealing(true);
    milestoneTimer.current = window.setTimeout(() => playSound("hero.milestone"), reduceMotion ? 0 : 260);
    navigationTimer.current = window.setTimeout(() => router.push("/home"), reduceMotion ? 450 : 1750);
  };

  const leave = () => {
    playSound("navigation.backward");
    narration.stop();
    router.push("/home");
  };

  const narrationComplete = narration.activeBeat === beat.id && narration.status === "complete";
  const narrationInProgress = narration.activeBeat === beat.id
    && (narration.status === "loading" || narration.status === "playing");
  const narrationSpeaking = narration.activeBeat === beat.id && narration.status === "playing";

  return (
    <main className="relative min-h-dvh overflow-x-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_16%_12%,color-mix(in_oklch,var(--primary)_9%,transparent),transparent_28%),radial-gradient(circle_at_88%_84%,color-mix(in_oklch,var(--success)_7%,transparent),transparent_30%)]" />

      <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5 sm:px-8 lg:px-10">
        <header className="flex items-center justify-between gap-4 border-b border-border/70 py-4 sm:py-5">
          <button
            type="button"
            onClick={leave}
            className="inline-flex items-center gap-2 rounded-md py-2 pr-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" />
            Leave
          </button>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <span className="sm:hidden">Our promise</span>
            <span className="hidden sm:inline">A promise between us</span>
          </p>
          <div className="w-[4.25rem] text-right text-xs font-semibold tabular-nums text-muted-foreground">
            {started ? `${String(beatIndex + 1).padStart(2, "0")} / ${String(COMMITMENT_BEATS.length).padStart(2, "0")}` : "L2"}
          </div>
        </header>

        {!started ? (
          <section className="flex flex-1 flex-col items-center justify-center py-12 text-center sm:py-16">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
            >
              <L2Face expression={OPENING_EXPRESSIONS[openingExpressionIndex]} size="card" />
            </motion.div>
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduceMotion ? 0 : 0.12, duration: 0.44, ease: EASE_OUT }}
              className="mt-9 max-w-2xl"
            >
              <p className="text-sm font-semibold text-primary">Before we begin</p>
              <h1 className="mt-3 text-balance text-4xl font-bold tracking-[-0.045em] sm:text-5xl lg:text-6xl">
                Can we make a deal?
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-lg leading-8 text-muted-foreground sm:text-xl">
                Not terms and conditions. Just something honest between you and me.
              </p>
              <Button
                onClick={begin}
                size="lg"
                disabled={!narration.assetsReady}
                className="mt-8 h-12 rounded-full px-7 text-base font-semibold shadow-lg shadow-primary/15"
              >
                {narration.assetsReady ? "Okay, tell me" : "Getting ready…"}
                <ArrowRight className="size-5" />
              </Button>
            </motion.div>
          </section>
        ) : (
          <div className="flex flex-1 flex-col py-7 sm:py-10 lg:py-12">
            <div className="mb-7 flex justify-center lg:mb-9">
              <CommitmentProgress current={beatIndex} />
            </div>

            <div className="grid flex-1 items-start gap-8 lg:grid-cols-[minmax(15rem,0.72fr)_minmax(0,1.28fr)] lg:items-center lg:gap-14">
              <aside className="flex items-center justify-center gap-5 lg:flex-col lg:gap-6">
                <motion.div
                  key={beat.expression}
                  initial={reduceMotion ? false : { opacity: 0, scale: 0.92, rotate: -3 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ duration: 0.42, ease: EASE_OUT }}
                >
                  <L2Face
                    expression={beat.expression}
                    size="card"
                    className="!w-[clamp(7rem,28vw,9rem)] lg:!w-[clamp(11rem,18vw,14.5rem)]"
                  />
                </motion.div>
                <motion.button
                  type="button"
                  onClick={() => narration.replay(beat.id)}
                  disabled={narrationInProgress}
                  aria-label={narrationInProgress ? "L2 is speaking" : "Hear this again"}
                  key={beat.aside}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduceMotion ? 0 : 0.18, duration: 0.3, ease: EASE_OUT }}
                  className="relative inline-flex max-w-52 items-center gap-2 rounded-xl border border-border/80 bg-card px-4 py-3 text-left text-sm font-medium shadow-sm transition-colors hover:border-foreground/20 disabled:cursor-default disabled:hover:border-border/80 before:absolute before:-left-2 before:top-1/2 before:size-3 before:-translate-y-1/2 before:rotate-45 before:border-b before:border-l before:border-border/80 before:bg-card lg:before:-top-2 lg:before:left-1/2 lg:before:-translate-x-1/2 lg:before:translate-y-0 lg:before:border-l lg:before:border-t lg:before:border-b-0"
                >
                  <span>{narrationInProgress ? "I’m speaking…" : beat.aside}</span>
                  {narrationInProgress ? (
                    <AudioLines className="size-4 shrink-0 animate-pulse text-primary" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                </motion.button>
              </aside>

              <AnimatePresence mode="wait">
                <motion.article
                  key={beat.id}
                  initial={reduceMotion ? false : { opacity: 0, x: 22 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -14 }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                  className="min-w-0"
                  aria-live="polite"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{beat.eyebrow}</p>
                  <h2 className="mt-3 text-balance text-4xl font-bold tracking-[-0.045em] sm:text-5xl lg:text-[3.55rem] lg:leading-[1.02]">
                    {beat.title}
                  </h2>
                  <div className="mt-7 sm:mt-9">
                    {beat.id === "signature" ? (
                      <CommitmentSignature
                        value={signature}
                        onChange={setSignature}
                        onSign={sign}
                        disabled={signature.trim().length < 2 || !narrationComplete}
                        narrationSpeaking={narrationSpeaking}
                      />
                    ) : (
                      <CommitmentBeatCopy
                        id={beat.id}
                        name={learnerName}
                        narrationProgress={narration.progress}
                        narrationSpeaking={narrationSpeaking}
                      />
                    )}
                  </div>
                </motion.article>
              </AnimatePresence>
            </div>

            {beat.id !== "signature" && (
              <div className="mt-9 flex items-center justify-between gap-4 border-t border-border/70 py-5 sm:mt-12">
                <Button variant="ghost" onClick={() => move(-1)} className="rounded-full text-muted-foreground">
                  <ArrowLeft className="size-4" />
                  Back
                </Button>
                <Button
                  onClick={() => move(1)}
                  size="lg"
                  disabled={!narrationComplete}
                  className="h-12 rounded-full px-6 text-base font-semibold shadow-lg shadow-primary/15 sm:px-8"
                >
                  {narrationInProgress ? "L2 is speaking…" : beat.action}
                  <ArrowRight className="size-5" />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <AnimatePresence>{sealing && <CommitmentSeal name={signature.trim()} />}</AnimatePresence>
    </main>
  );
}
