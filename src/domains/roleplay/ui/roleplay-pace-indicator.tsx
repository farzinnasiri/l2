"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function RoleplayPaceIndicator({
  elapsedMs,
  targetMs,
  submitted,
}: {
  elapsedMs: number;
  targetMs: number;
  submitted: boolean;
}) {
  const ratio = targetMs > 0 ? elapsedMs / targetMs : 0;
  const progress = Math.min(1, ratio);
  const remainingSeconds = Math.max(0, Math.ceil((targetMs - elapsedMs) / 1000));
  const overSeconds = Math.max(0, Math.ceil((elapsedMs - targetMs) / 1000));
  const isOver = ratio > 1;
  const isOnPace = ratio <= 1.15;
  const isApproaching = ratio >= 0.7;
  const label = submitted
    ? isOnPace ? "On pace" : `+${overSeconds}s`
    : isOver ? `+${overSeconds}s` : isApproaching ? `${remainingSeconds}s` : "Pace";
  const circumference = 2 * Math.PI * 11;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex h-8 min-w-[5rem] shrink-0 items-center justify-end gap-1.5 text-[11px] font-bold tabular-nums transition-colors",
        isOver ? "text-learning-warning-foreground" : isApproaching || submitted ? "text-primary" : "text-muted-foreground/65",
      )}
      title={`Conversation pace target: ${Math.round(targetMs / 1000)} seconds`}
      aria-label={`${label}. Conversation pace target ${Math.round(targetMs / 1000)} seconds.`}
    >
      <span className="min-w-[2.8rem] text-right">{label}</span>
      <svg viewBox="0 0 28 28" className="size-7 -rotate-90" aria-hidden="true">
        <circle cx="14" cy="14" r="11" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="2.5" />
        <motion.circle
          cx="14"
          cy="14"
          r="11"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.5"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: circumference * (1 - progress) }}
          transition={{ duration: 0.45, ease: MOTION_EASE_OUT }}
        />
      </svg>
    </motion.div>
  );
}
