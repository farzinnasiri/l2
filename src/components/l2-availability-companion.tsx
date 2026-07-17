"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { L2Face } from "@/components/l2-face/l2-face";
import { cn } from "@/lib/utils";
import { coachAvailabilitySpeech } from "@/lib/coach/availability-presentation";
import type { CoachAvailabilityView } from "@/types/coach-availability";
import type { L2Expression } from "@/types/l2-expression";
import styles from "./l2-availability-companion.module.css";

export function L2AvailabilityCompanion({
  availability,
  expression,
  size,
  placement,
  showSpeech = true,
}: {
  availability: CoachAvailabilityView | undefined;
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
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={styles.bubbleAnchor}
    >
      {availability?.scheduleRequired ? (
        <Link
          href="/onboarding?edit=coachHours"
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
