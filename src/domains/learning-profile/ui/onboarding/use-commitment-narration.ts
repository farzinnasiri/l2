"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import { createWideEvent } from "@/platform/observability/wide-events";
import { COMMITMENT_NARRATION } from "@/domains/learning-profile/commitment-narration";
import type { CommitmentBeatId } from "./commitment-content";

type NarrationStatus = "idle" | "loading" | "playing" | "complete";

// Streaming audio can start before duration metadata is available. The estimate keeps visual
// focus moving during that brief window; the media duration replaces it as soon as it is finite.
const ESTIMATED_DURATION_BY_BEAT = new Map(
  COMMITMENT_NARRATION.map(({ beatId, text }) => [
    beatId,
    Math.max(4, text.trim().split(/\s+/).length / 2.2),
  ]),
);

export function useCommitmentNarration() {
  const assets = useQuery(api.domains.learning_profile.commitment_narration_interface.list, {});
  const urls = useMemo(
    () => new Map(assets?.map((asset) => [asset.beatId, asset.url]) ?? []),
    [assets],
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const interruptEventRef = useRef<(() => void) | null>(null);
  const requestRef = useRef(0);
  const [activeBeat, setActiveBeat] = useState<CommitmentBeatId | null>(null);
  const [status, setStatus] = useState<NarrationStatus>("idle");
  const [progress, setProgress] = useState(0);

  const stopProgressTracking = useCallback(() => {
    if (progressTimerRef.current === null) return;
    window.clearInterval(progressTimerRef.current);
    progressTimerRef.current = null;
  }, []);

  const stop = useCallback(() => {
    stopProgressTracking();
    requestRef.current += 1;
    interruptEventRef.current?.();
    interruptEventRef.current = null;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    }
    setActiveBeat(null);
    setStatus("idle");
    setProgress(0);
  }, [stopProgressTracking]);

  const play = useCallback((beatId: CommitmentBeatId) => {
    stopProgressTracking();
    const requestId = ++requestRef.current;
    interruptEventRef.current?.();
    interruptEventRef.current = null;
    const previous = audioRef.current;
    if (previous) {
      previous.pause();
      previous.removeAttribute("src");
      previous.load();
    }

    setActiveBeat(beatId);
    setStatus("loading");
    setProgress(0);
    const event = createWideEvent("tts_playback")
      .set("tts.source", "commitment")
      .set("tts.sequence", false)
      .set("tts.voice", "female-1")
      .set("commitment.beat", beatId)
      .startTiming("total");
    const url = urls.get(beatId);
    if (!url) {
      setStatus("complete");
      event.endTiming("total").failure("Commitment narration asset unavailable").emit();
      return;
    }

    let eventFinished = false;
    const finishEvent = (error?: string) => {
      if (eventFinished) return;
      eventFinished = true;
      if (interruptEventRef.current === interruptEvent) interruptEventRef.current = null;
      if (error) event.endTiming("total").failure(error).emit();
      else event.endTiming("total").success().emit();
    };
    const interruptEvent = () => {
      event.set("tts.interrupted", true);
      finishEvent();
    };
    interruptEventRef.current = interruptEvent;

    const audio = new Audio(url);
    audio.preload = "auto";
    audioRef.current = audio;
    const updateProgress = () => {
      if (requestId !== requestRef.current) return;
      const duration = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : ESTIMATED_DURATION_BY_BEAT.get(beatId);
      if (!duration) return;
      setProgress(Math.min(audio.currentTime / duration, 1));
    };
    audio.onplaying = () => {
      if (requestId !== requestRef.current) return;
      setStatus("playing");
      updateProgress();
      stopProgressTracking();
      progressTimerRef.current = window.setInterval(updateProgress, 250);
    };
    audio.ontimeupdate = updateProgress;
    audio.onended = () => {
      if (requestId !== requestRef.current) return;
      stopProgressTracking();
      audioRef.current = null;
      setProgress(1);
      setStatus("complete");
      finishEvent();
    };
    audio.onerror = () => {
      if (requestId !== requestRef.current) return;
      stopProgressTracking();
      audioRef.current = null;
      setStatus("complete");
      finishEvent("Commitment narration playback failed");
    };
    void audio.play().catch((error: unknown) => {
      if (requestId !== requestRef.current) return;
      stopProgressTracking();
      audioRef.current = null;
      setStatus("complete");
      finishEvent(error instanceof Error ? error.message : "Commitment narration playback was blocked");
    });
  }, [stopProgressTracking, urls]);

  useEffect(() => {
    if (!assets) return;
    const preloads = assets.map((asset) => {
      const audio = new Audio();
      audio.preload = "auto";
      audio.src = asset.url;
      audio.load();
      return audio;
    });
    return () => preloads.forEach((audio) => {
      audio.removeAttribute("src");
      audio.load();
    });
  }, [assets]);

  useEffect(() => stop, [stop]);

  return {
    assetsReady: assets !== undefined,
    activeBeat,
    status,
    progress,
    play,
    replay: play,
    stop,
  };
}
