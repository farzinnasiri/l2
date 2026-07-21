"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { L2Face, type L2Expression } from "@/platform/sensory/l2-face/l2-face";
import { Button } from "@/components/ui/button";
import type { CoachSchedulePresentation } from "../schedule-draft";
import styles from "./coach-schedule-designer.module.css";

export function CoachScheduleShell({
  firstName,
  presentation,
  expression,
  step,
  direction,
  nextLabel,
  nextDisabled,
  onExit,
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
            <ArrowLeft className="size-4" /> Exit
          </Button>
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
                transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: [0.22, 1, 0.36, 1] }}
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
                transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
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
                    transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: [0.22, 1, 0.36, 1] }}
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
            <motion.div
              key={`${step}-${nextLabel}`}
              initial={{ scale: reduceMotion ? 1 : 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={styles.nextButtonSlot}
            >
              <Button
                size="lg"
                sound={step < 2 ? "navigation.forward" : "notification.success"}
                onClick={onNext}
                disabled={nextDisabled}
                className={styles.nextButton}
              >
                {nextLabel}
                {step < 2 && <ArrowRight className="size-5" />}
              </Button>
            </motion.div>
          </footer>
        </section>
      </div>
    </main>
  );
}
