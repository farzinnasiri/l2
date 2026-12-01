"use client";

import { useAction } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { posthog } from "@/platform/observability/posthog";
import { useTTS } from "@/platform/audio/tts-context";
import { convertBlobToBase64 } from "@/platform/audio/encoding";
import { useAudioRecorder } from "@/platform/audio/use-audio-recorder";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { useLifeEpisodeController } from "./use-life-episode-controller";

const createId = () => crypto.randomUUID();
const isForeground = () => !document.hidden;
const capture = (event: string, payload: Record<string, unknown>) => { posthog.capture(event, payload); };

export function useLifeEpisode(learningProfileId: Id<"learningProfiles">, proficiency: number) {
  const turn = useAction(api.domains.life_episode.actions_interface.turn);
  const transcribe = useAction(api.platform.ai.interface.transcribe);
  const recorder = useAudioRecorder();
  const tts = useTTS();
  const { enabled: sound, setEnabled: setSound, playSound } = useSoundEffects();

  return useLifeEpisodeController(learningProfileId, proficiency, {
    ...tts, turn, createId, isForeground, capture, sound, setSound, playSound,
    recording: recorder.isRecording, recordingError: recorder.error,
    startRecording: recorder.startRecording, cancelRecording: recorder.cancelRecording,
    finishRecording: async () => {
      const blob = await recorder.stopRecording();
      if (!blob?.size) return;
      return transcribe({ base64Audio: await convertBlobToBase64(blob), mimeType: blob.type });
    },
  });
}
