"use client";

import { useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Loader2, Pause, Play, Volume2 } from "lucide-react";
import { Speed } from "@/platform/audio/model";
import {
  type TTSSegment,
  type TTSSequenceOptions,
  useTTS,
} from "@/platform/audio/tts-context";
import { playbackNavigationPosition } from "@/domains/reading/playback";
import {
  captureReadingPlaybackControl,
  type ReadingPlaybackAction,
} from "@/domains/reading/client/playback-observability";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const PLAYBACK_SPEEDS: Array<{ value: Speed; label: string; shortLabel: string }> = [
  { value: Speed.Slow, label: "Slow", shortLabel: "0.8×" },
  { value: Speed.Normal, label: "Normal", shortLabel: "1×" },
  { value: Speed.Fast, label: "Fast", shortLabel: "1.2×" },
];

type TelemetryContext = TTSSequenceOptions["telemetryContext"];

export function SequenceListeningControls({
  segments,
  label,
  startIndex = 0,
  onComplete,
  telemetryContext,
  showLabel = false,
  positionDisplay = "count",
}: {
  segments: TTSSegment[];
  label: string;
  startIndex?: number;
  onComplete?: () => void;
  telemetryContext?: TelemetryContext;
  showLabel?: boolean;
  positionDisplay?: "count" | "progress";
}) {
  const reduceMotion = useReducedMotion();
  const playableSegments = useMemo(
    () => segments.filter((segment) => segment.text.trim().length > 0),
    [segments],
  );
  const {
    playSequence,
    pause,
    resume,
    stop,
    speed,
    isPlaying,
    isPaused,
    isLoading,
    currentSpeed,
    activeSegmentId,
    activeSourceSegmentId,
    sequenceIndex,
  } = useTTS();

  const segmentIds = useMemo(
    () => new Set(playableSegments.map((segment) => segment.id)),
    [playableSegments],
  );
  const isActive = activeSourceSegmentId !== null && segmentIds.has(activeSourceSegmentId);
  const isThisPlaying = isPlaying && isActive;
  const isThisPaused = isPaused && isActive;
  const isThisLoading = isLoading && isActive;
  const isEngaged = isActive && (isThisPlaying || isThisPaused || isThisLoading);
  const selectedSpeed = isActive ? currentSpeed ?? speed : speed;
  const navigation = useMemo(
    () => playbackNavigationPosition(
      playableSegments,
      isActive ? activeSourceSegmentId : null,
      isActive && sequenceIndex !== null ? sequenceIndex : startIndex,
    ),
    [activeSourceSegmentId, isActive, playableSegments, sequenceIndex, startIndex],
  );

  const playFrom = (index: number, action: ReadingPlaybackAction, nextSpeed = selectedSpeed) => {
    const segmentId = playableSegments[index]?.id;
    if (!segmentId) return;
    captureReadingPlaybackControl(action, telemetryContext, segmentId);
    void playSequence(playableSegments, {
      speedOverride: nextSpeed,
      startIndex: index,
      onComplete,
      telemetryContext,
    });
  };

  const togglePause = () => {
    if (isThisPlaying) {
      captureReadingPlaybackControl("pause", telemetryContext, activeSegmentId ?? undefined);
      void pause();
      return;
    }
    if (isThisPaused) {
      captureReadingPlaybackControl("resume", telemetryContext, activeSegmentId ?? undefined);
      void resume();
      return;
    }
  };

  const togglePlayer = () => {
    if (isEngaged) {
      captureReadingPlaybackControl("collapse", telemetryContext, activeSegmentId ?? undefined);
      stop();
      return;
    }
    if (!isLoading) playFrom(navigation.currentIndex, "start");
  };

  const selectedSpeedIndex = PLAYBACK_SPEEDS.findIndex((option) => option.value === selectedSpeed);
  const nextSpeed = PLAYBACK_SPEEDS[(selectedSpeedIndex + 1) % PLAYBACK_SPEEDS.length];
  const progressPercent = Math.round(
    ((navigation.currentPosition + 1) / Math.max(navigation.navigationIndexes.length, 1)) * 100,
  );
  const playerLabel = isEngaged
    ? `Stop and collapse ${label} audio`
    : `Play ${label} audio`;
  const pauseLabel = isThisPlaying
    ? `Pause ${label} audio`
    : isThisPaused
      ? `Resume ${label} audio`
      : `Loading ${label} audio`;

  return (
    <div className={cn("flex min-w-0 items-center gap-0.5 rounded-full", isEngaged && "bg-primary/8 p-0.5")}>
      <button
        type="button"
        onClick={togglePlayer}
        aria-label={playerLabel}
        disabled={isLoading && !isActive}
        className={cn(
          "flex h-9 shrink-0 items-center justify-center gap-2 rounded-full px-2.5 text-xs font-semibold transition-colors active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          isEngaged ? "text-primary" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
          showLabel && "sm:w-24",
        )}
      >
        <Volume2 className="size-4" />
        {showLabel && <span className="hidden sm:inline">Listen</span>}
      </button>
      <AnimatePresence initial={false}>
        {isEngaged && (
          <motion.div
            initial={{ opacity: 0, width: 0, x: -4 }}
            animate={{ opacity: 1, width: "auto", x: 0 }}
            exit={{ opacity: 0, width: 0, x: -4 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: MOTION_EASE_OUT }}
            className="flex min-w-0 items-center overflow-hidden whitespace-nowrap"
          >
            <button
              type="button"
              onClick={() => navigation.previousIndex !== null && playFrom(navigation.previousIndex, "previous")}
              disabled={navigation.previousIndex === null}
              className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
              aria-label="Previous sentence"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={togglePause}
              aria-label={pauseLabel}
              disabled={isThisLoading}
              className="flex h-9 shrink-0 items-center justify-center gap-2 rounded-full px-2.5 text-xs font-semibold text-primary transition-colors active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-60 sm:w-24"
            >
              {isThisLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : isThisPlaying ? (
                <Pause className="size-4 fill-current" />
              ) : (
                <Play className="size-4 fill-current" />
              )}
              <span className="hidden sm:inline">{isThisPlaying ? "Pause" : isThisPaused ? "Resume" : "Loading"}</span>
            </button>
            <button
              type="button"
              onClick={() => navigation.nextIndex !== null && playFrom(navigation.nextIndex, "next")}
              disabled={navigation.nextIndex === null}
              className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
              aria-label="Next sentence"
            >
              <ChevronRight className="size-4" />
            </button>
            {positionDisplay === "progress" ? (
              <div
                className="mx-2 h-1.5 w-24 overflow-hidden rounded-full bg-primary/15"
                role="progressbar"
                aria-label="Listening progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent}
              >
                <motion.div
                  className="h-full rounded-full bg-primary"
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: reduceMotion ? 0 : 0.2, ease: MOTION_EASE_OUT }}
                />
              </div>
            ) : (
              <span
                className="min-w-9 px-1 text-center text-[11px] font-semibold tabular-nums text-muted-foreground"
                aria-label={`Sentence ${navigation.currentPosition + 1} of ${navigation.navigationIndexes.length}`}
              >
                {navigation.currentPosition + 1}/{navigation.navigationIndexes.length}
              </span>
            )}
            <button
              type="button"
              onClick={() => playFrom(navigation.navigationIndexes[navigation.currentPosition], "speed", nextSpeed.value)}
              className="h-8 min-w-10 rounded-full px-2 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              title={`Playback speed: ${PLAYBACK_SPEEDS[selectedSpeedIndex].label}. Tap to change.`}
              aria-label={`Playback speed ${PLAYBACK_SPEEDS[selectedSpeedIndex].label}. Tap to change.`}
            >
              {PLAYBACK_SPEEDS[selectedSpeedIndex].shortLabel}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
