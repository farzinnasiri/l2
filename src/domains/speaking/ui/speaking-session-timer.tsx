"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Clock3, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatSpeakingDuration } from "@/domains/speaking/model";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function SpeakingSessionTimer({
  elapsedSeconds,
  targetSeconds,
  maximumSeconds,
  extensionSeconds,
  canAddTime,
  onAddTime,
}: {
  elapsedSeconds: number;
  targetSeconds: number;
  maximumSeconds: number;
  extensionSeconds: number;
  canAddTime: boolean;
  onAddTime: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const progress = targetSeconds > 0
    ? Math.min(1, elapsedSeconds / targetSeconds)
    : 0;
  const extraSeconds = Math.min(
    Math.max(0, extensionSeconds),
    Math.max(0, maximumSeconds - targetSeconds),
  );

  return (
    <div className="flex min-h-11 items-center justify-center gap-2">
      <div
        className="relative isolate flex h-10 min-w-36 items-center justify-center overflow-hidden rounded-full border border-primary/15 bg-card/90 px-4 shadow-sm"
        role="progressbar"
        aria-label="Speaking time"
        aria-valuemin={0}
        aria-valuemax={targetSeconds}
        aria-valuenow={Math.min(elapsedSeconds, targetSeconds)}
        title={`${formatSpeakingDuration(Math.max(0, maximumSeconds - elapsedSeconds))} available`}
      >
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 -z-10 origin-left bg-gradient-to-r from-primary/20 via-primary/10 to-amber-400/15"
          initial={false}
          animate={{ scaleX: progress }}
          transition={{ duration: reduceMotion ? 0 : 1, ease: "linear" }}
        />
        {!reduceMotion && progress > 0 && progress < 1 && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-y-0 -z-10 w-14 bg-gradient-to-r from-transparent via-white/25 to-transparent blur-sm"
            animate={{ left: ["-20%", "105%"] }}
            transition={{ duration: 4.8, ease: "easeInOut", repeat: 1, repeatDelay: 1.4 }}
          />
        )}
        <Clock3 className="mr-2 size-3.5 text-primary" aria-hidden="true" />
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {formatSpeakingDuration(elapsedSeconds)}
        </span>
        <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">
          / {formatSpeakingDuration(targetSeconds)}
        </span>
      </div>

      {canAddTime && extraSeconds > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.94, x: reduceMotion ? 0 : -4 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.24, ease: MOTION_EASE_OUT }}
        >
          <Button
            type="button"
            sound="interaction.confirm"
            variant="outline"
            aria-label={`Add ${formatSpeakingDuration(extraSeconds)} of speaking time`}
            className="h-10 rounded-full border-primary/20 bg-card/90 px-3 text-xs font-semibold shadow-sm"
            onClick={onAddTime}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {formatSpeakingDuration(extraSeconds)}
          </Button>
        </motion.div>
      )}
    </div>
  );
}
