"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useAction } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { createWideEvent } from "@/platform/observability/wide-events";
import type { EpisodePack } from "../episode-pack";
import { episodeVoices } from "../packs/voices";
import { createEpisodeSpeech } from "./episode-speech";
import { createBrowserEpisodeSpeech } from "./browser-episode-speech";

/** Real speech is independent of the turn/transcription mocks. */
export function useEpisodeVoice(pack: EpisodePack, episodeId: { current: string | null }, offline = false) {
  const generateSpeech = useAction(api.domains.life_episode.speech_actions_interface.generateSpeech);
  const { service, player } = useMemo(() => {
    const player = createBrowserEpisodeSpeech(pack.locale);
    const service = createEpisodeSpeech({
      voices: episodeVoices[pack.id] ?? {}, language: pack.language, ...player,
      online: () => !offline && navigator.onLine,
      generate: args => generateSpeech({ ...args, episodeId: episodeId.current ?? undefined }),
      report: result => {
        const event = createWideEvent("tts_playback")
          .set("surface.kind", "life_episode").set("surface.session_id", episodeId.current ?? "starting")
          .set("episode.pack", pack.id).set("tts.speaker", result.speaker).set("tts.cached", result.cached)
          .set("tts.outcome", result.outcome).set("tts.latency_ms", Math.round(result.latencyMs))
          .set("tts.fallback", result.fallback ?? "none");
        if (result.outcome === "unavailable") event.failure("Episode speech unavailable").emit();
        else event.success().emit();
      },
    });
    return { service, player };
  }, [generateSpeech, pack.id, pack.language, pack.locale, episodeId, offline]);
  const state = useSyncExternalStore(service.subscribe, service.getState, () => "idle");
  useEffect(() => () => { service.stop(); player.dispose(); }, [service, player]);
  return { speak: service.speak, stop: service.stop, speaking: state === "speaking", pending: state === "pending" };
}
