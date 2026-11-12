"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { L2Face, type L2Expression } from "@/platform/sensory/l2-face/l2-face";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { CoachSchedulePresentation } from "../schedule-draft";
import styles from "./coach-schedule-designer.module.css";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function CoachScheduleShell({
  firstName,
  presentation,
  expression,
  step,
  direction,
  nextLabel,
  nextDisabled,
  onExit,
  exitLabel = "Exit",
  setupProgress,
  onBack,
  onNext,
  children,
}: {
  firstName: string;
  presentation: CoachSchedulePresentation;
  expression: L2Expression;
  step: 0 | 1 | 2;
  direction: 1 | -1;
  nextLabel: string;
  nextDisabled?: boolean;
  onExit: () => void;
  exitLabel?: string;
  /** Overall onboarding progress when the designer is one setup step. */
  setupProgress?: { value: number; label: string };
  onBack: () => void;
  onNext: () => void;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <nav className={styles.utilityBar} aria-label="Coach schedule setup">
          <Button variant="ghost" sound="navigation.backward" onClick={onExit} className={styles.exitButton}>
            <ArrowLeft className="size-4" /> {exitLabel}
          </Button>
          {setupProgress && (
            <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-3 pl-4">
              <Progress value={setupProgress.value} aria-label={setupProgress.label} className="h-1.5 max-w-48 flex-1 bg-muted" />
              <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">{setupProgress.label}</span>
            </div>
          )}
        </nav>

        <header className={styles.companionHeader}>
          <div className={styles.companionCopy}>
            <h1>Hey {firstName}, it’s L2.</h1>
            <p>
              <span>I’ll be fully available </span>
              <strong>{presentation.dayPhrase}</strong>
              <span>, for </span>
              <strong>{presentation.durationPhrase}</strong>
              <span>, </span>
              <strong>{presentation.timePhrase}</strong>
              <span>.</span>
            </p>
          </div>
          <div className={styles.faceCompanion}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={presentation.coachLine}
                className={styles.coachBubble}
                initial={{ y: reduceMotion ? 0 : 4, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: reduceMotion ? 0 : -3, opacity: 0 }}
                transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: MOTION_EASE_OUT }}
              >
                {presentation.coachLine}
              </motion.p>
            </AnimatePresence>
            <div className={styles.face} aria-hidden="true">
              <L2Face expression={expression} size="companion" />
            </div>
          </div>
        </header>

        <section className={styles.workspace}>
          <div className={styles.progressRow}>
            <span>{step + 1} of 3</span>
            <div className={styles.progressTrack} aria-hidden="true">
              {[0, 1, 2].map((index) => (
                <span key={index} data-active={index <= step} />
              ))}
            </div>
          </div>

          <div className={styles.stepViewport}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                className={[
                  styles.stepMotion,
                  step === 0 ? styles.commitmentViewport : "",
                  step === 1 ? styles.scheduleViewport : "",
                ].filter(Boolean).join(" ")}
                initial={{ x: reduceMotion ? 0 : direction * 14, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: reduceMotion ? 0 : direction * -10, opacity: 0 }}
                transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: MOTION_EASE_OUT }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>

          <footer className={styles.bottomNav}>
            <div className={styles.backButtonSlot}>
              <AnimatePresence initial={false}>
                {step > 0 && (
                  <motion.div
                    initial={{ scale: reduceMotion ? 1 : 0.94, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: reduceMotion ? 1 : 0.94, opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: MOTION_EASE_OUT }}
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      sound="navigation.backward"
                      onClick={onBack}
                      className={styles.backButton}
                      aria-label="Back"
                    >
                      <ArrowLeft className="size-6" />
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className={styles.nextButtonSlot}>
              <Button
                size="lg"
                sound={step < 2 ? "navigation.forward" : "notification.success"}
                onClick={onNext}
                disabled={nextDisabled}
                className={styles.nextButton}
              >
                {nextLabel}
                <ArrowRight className="size-5" />
              </Button>
            </div>
          </footer>
        </section>
      </div>
    </main>
  );
}
