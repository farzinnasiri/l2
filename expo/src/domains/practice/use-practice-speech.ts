import { useCallback, useRef, useState } from "react";
import { useAction } from "convex/react";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { File, Paths } from "expo-file-system";
import { useFocusEffect } from "expo-router";
import { Platform } from "react-native";
import { api } from "@backend/_generated/api";
import { FEATURES } from "@l2/constants/features";
import { LANGUAGES, type LanguageCode } from "@l2/domains/learning-profile/languages";
import { DEFAULT_VOICE } from "@l2/platform/audio/tts-config";
import { loadSpeech, speechWav } from "@/domains/vocabulary/speech-wav";
import { setLearningAudioMode } from "@/platform/audio/foreground-mode";
import { useL2 } from "@/shell/l2-provider";

let nextClip = 0;

export function usePreparePracticeSpeech(language: LanguageCode) {
  const { profile } = useL2();
  const ready = profile?.setupStatus === "completed";
  const generate = useAction(api.platform.ai.interface.generateSpeech);
  const voiceId = profile?.voice ?? DEFAULT_VOICE;
  const speed = profile?.speed === "slow" || profile?.speed === "fast" ? profile.speed : "normal";

  return useCallback((text: string) => {
    if (!ready || !text || !FEATURES.TTS_ENABLED) return;
    const request = loadSpeech({ text, language: LANGUAGES[language].label, voiceId, speed }, generate);
    void request.catch(() => {});
    return request;
  }, [generate, language, ready, speed, voiceId]);
}

export function usePracticeSpeech(language: LanguageCode) {
  const prepare = usePreparePracticeSpeech(language);
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const latest = useRef(0);
  const focused = useRef(false);
  const release = useRef<(() => void) | null>(null);
  const [clip, setClip] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const stop = useCallback(() => {
    latest.current += 1;
    try { player.pause(); } catch { /* The task may have released the player. */ }
    if (focused.current) setLoading(false);
  }, [player]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      stop();
      release.current?.();
      release.current = null;
    };
  }, [stop]));

  const play = useCallback(async (text: string) => {
    if (!focused.current) return;
    const prepared = prepare(text);
    if (!prepared) return;
    stop();
    const request = latest.current;
    setClip(text);
    setLoading(true);
    setFailed(false);
    let dispose: (() => void) | undefined;
    try {
      const pcm = await prepared;
      if (latest.current !== request) return;
      const bytes = speechWav(pcm);
      await setLearningAudioMode();
      if (latest.current !== request) return;
      let uri: string;
      if (Platform.OS === "web") {
        uri = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
        dispose = () => URL.revokeObjectURL(uri);
      } else {
        const file = new File(Paths.cache, `l2-practice-${Date.now()}-${nextClip++}.wav`);
        file.create();
        dispose = () => { try { if (file.exists) file.delete(); } catch { /* The cache can be reclaimed by the OS. */ } };
        await file.write(bytes);
        uri = file.uri;
      }
      if (latest.current !== request) return;
      player.replace({ uri });
      release.current?.();
      release.current = dispose;
      dispose = undefined;
      player.play();
    } catch {
      if (latest.current === request) setFailed(true);
    } finally {
      dispose?.();
      if (latest.current === request) setLoading(false);
    }
  }, [player, prepare, stop]);

  return { prepare, play, stop, clip, loading, playing: status.playing, failed: failed || !!status.error };
}
