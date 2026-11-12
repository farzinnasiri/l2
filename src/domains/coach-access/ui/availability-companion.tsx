"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { cn } from "@/lib/utils";
import { coachAvailabilitySpeech } from "@/domains/coach-access/availability-presentation";
import type { CoachAccessView } from "@/domains/coach-access/model";
import type { L2Expression } from "@/platform/sensory/model";
import styles from "./availability-companion.module.css";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function CoachAvailabilityCompanion({
  availability,
  expression,
  size,
  placement,
  showSpeech = true,
}: {
  availability: CoachAccessView | undefined;
  expression: L2Expression;
  size: "guide" | "companion";
  placement: "home" | "chat";
  showSpeech?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const speech = availability ? coachAvailabilitySpeech(availability) : null;
  const bubble = speech && showSpeech ? (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
      className={styles.bubbleAnchor}
    >
      {availability?.scheduleRequired ? (
        <Link
          href="/onboarding?edit=coachSchedule"
          className={cn(styles.bubble, styles.bubbleLink)}
        >
          {speech}
        </Link>
      ) : (
        <p className={styles.bubble}>{speech}</p>
      )}
    </motion.div>
  ) : null;

  return (
    <div className={cn(styles.root, styles[placement])}>
      <L2Face expression={expression} size={size} />
      {bubble}
    </div>
  );
}
