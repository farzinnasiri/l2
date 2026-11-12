"use client";

import { motion, useReducedMotion } from "framer-motion";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { cn } from "@/lib/utils";
import { COMMITMENT_BEATS } from "./commitment-content";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const EASE_OUT = MOTION_EASE_OUT;

export function CommitmentProgress({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2" aria-label={`Part ${current + 1} of ${COMMITMENT_BEATS.length}`}>
      {COMMITMENT_BEATS.map((beat, index) => (
        <span
          key={beat.id}
          className={cn(
            "h-1 w-5 rounded-full transition-colors duration-[var(--duration-ui)] ease-[var(--ease-out-quint)] motion-reduce:transition-none",
            index === current ? "bg-primary" : index < current ? "bg-primary/45" : "bg-border",
          )}
        />
      ))}
    </div>
  );
}

export function CommitmentSeal({ name }: { name: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className="fixed inset-0 z-[200] grid place-items-center overflow-hidden bg-background px-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0.01 : 0.24 }}
      role="status"
      aria-live="assertive"
    >
      <motion.div
        className="absolute size-[22rem] rounded-full border border-success/20 sm:size-[30rem]"
        initial={reduceMotion ? false : { opacity: 0, scale: 0.55 }}
        animate={{ opacity: [0, 0.8, 0], scale: [0.55, 1, 1.16] }}
        transition={{ duration: reduceMotion ? 0.01 : 1.2, ease: EASE_OUT }}
      />
      <div className="relative flex flex-col items-center text-center">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.78, rotate: -6 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: reduceMotion ? 0.01 : 0.5, ease: EASE_OUT }}
        >
          <L2Face expression="excited" size="card" />
        </motion.div>
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduceMotion ? 0 : 0.32, duration: 0.38, ease: EASE_OUT }}
          className="mt-7"
        >
          <p className="text-4xl font-bold tracking-[-0.045em] sm:text-5xl">Deal.</p>
          <p className="mt-3 text-lg text-muted-foreground">I’m with you, {name}.</p>
        </motion.div>
      </div>
    </motion.div>
  );
}
