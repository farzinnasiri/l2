"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { createWideEvent } from "@/lib/wide-events";
import type { CommitmentBeatId } from "./commitment-content";

type NarrationStatus = "idle" | "loading" | "playing" | "complete";

export function useCommitmentNarration() {
  const assets = useQuery(api.commitmentNarration.list, {});
  const urls = useMemo(
    () => new Map(assets?.map((asset) => [asset.beatId, asset.url]) ?? []),
    [assets],
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const interruptEventRef = useRef<(() => void) | null>(null);
  const requestRef = useRef(0);
  const [activeBeat, setActiveBeat] = useState<CommitmentBeatId | null>(null);
  const [status, setStatus] = useState<NarrationStatus>("idle");

  const stop = useCallback(() => {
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
  }, []);

  const play = useCallback((beatId: CommitmentBeatId) => {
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
    audio.onplaying = () => {
      if (requestId === requestRef.current) setStatus("playing");
    };
    audio.onended = () => {
      if (requestId !== requestRef.current) return;
      audioRef.current = null;
      setStatus("complete");
      finishEvent();
    };
    audio.onerror = () => {
      if (requestId !== requestRef.current) return;
      audioRef.current = null;
      setStatus("complete");
      finishEvent("Commitment narration playback failed");
    };
    void audio.play().catch((error: unknown) => {
      if (requestId !== requestRef.current) return;
      audioRef.current = null;
      setStatus("complete");
      finishEvent(error instanceof Error ? error.message : "Commitment narration playback was blocked");
    });
  }, [urls]);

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
    play,
    replay: play,
    stop,
  };
}
