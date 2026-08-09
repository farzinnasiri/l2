"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, Clock, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { SURFACE_CARD } from "@/constants/ui";
import type { ReadingLabSession } from "@/domains/reading/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

type ReadingLabSessionCardProps = {
  session: ReadingLabSession;
  onClick: () => void;
};

export function ReadingLabSessionCard({ session, onClick }: ReadingLabSessionCardProps) {
  const reduceMotion = useReducedMotion();
  const { playSound } = useSoundEffects();
  const title = session.title ?? session.topic ?? "Untitled reading";
  const progress = session.consumedAt ? 100 : Math.min(100, Math.max(0, session.readProgress ?? 0));
  const isComplete = Boolean(session.consumedAt);
  const isInProgress = !isComplete && progress > 0;
  const readTimeMinutes = Math.max(1, Math.ceil((session.estimatedReadTime ?? 60) / 60));
  const formatLabel = session.request.format.replace(/_/g, " ");

  const openReading = () => {
    playSound("navigation.forward");
    onClick();
  };

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, x: -100 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      whileHover={reduceMotion ? undefined : { scale: 1.01 }}
      whileTap={reduceMotion ? undefined : { scale: 0.99 }}
      onClick={openReading}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        openReading();
      }}
      role="button"
      tabIndex={0}
      aria-label={`Open ${title}`}
      className={cn(
        SURFACE_CARD,
        "relative cursor-pointer p-4 transition-all hover:border-border hover:bg-card/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-semibold">{title}</h3>
          {session.hook && (
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground/80">💡 {session.hook}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-muted-foreground">
            <span className="whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-tight text-muted-foreground">
              {formatLabel}
            </span>
            <span className="text-muted-foreground/50">•</span>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <Clock className="size-3.5" />
              <span>{readTimeMinutes} min</span>
            </span>
          </div>
        </div>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
          <FlaskConical className="size-4" />
        </span>
      </div>

      <div className="relative h-1.5 overflow-hidden rounded-full bg-muted">
        <motion.div
          className={cn("absolute inset-y-0 left-0 rounded-full", isComplete ? "bg-success" : "bg-primary")}
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: reduceMotion ? 0 : 0.3 }}
        />
      </div>

      <div className="mt-3 flex min-h-5 items-center">
        {progress === 0 && (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">NEW</span>
        )}
        {isInProgress && <span className="text-xs text-muted-foreground">{progress}% complete</span>}
        {isComplete && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-success-foreground">
            <Check className="size-3.5" /> Completed
          </span>
        )}
      </div>
    </motion.div>
  );
}
