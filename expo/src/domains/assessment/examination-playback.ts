import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { useFocusEffect } from "expo-router";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { File, Paths } from "expo-file-system";
import { setLearningAudioMode } from "@/platform/audio/foreground-mode";

type Clip = { key: string; url?: string; base64?: string; mimeType?: string };
let nextFile = 0;

export function useExaminationPlayback() {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [clip, setClip] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const revision = useRef(0);
  const cached = useRef<File | null>(null);

  const invalidate = useCallback(() => {
    revision.current++;
    deleteCached(cached.current);
    cached.current = null;
  }, []);

  const stop = useCallback(() => {
    player.pause();
    invalidate();
    setClip(null);
    setLoading(false);
    setFailed(false);
  }, [invalidate, player]);

  useFocusEffect(useCallback(() => stop, [stop]));
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") stop();
    });
    return () => {
      subscription.remove();
      invalidate();
    };
  }, [invalidate, stop]);

  async function toggle(next: Clip) {
    const wasPlaying = clip === next.key && status.playing;
    stop();
    if (wasPlaying) return;
    const turn = revision.current;
    setClip(next.key);
    setLoading(true);
    try {
      let uri = next.url;
      if (next.base64) {
        if (Platform.OS === "web") {
          uri = `data:${next.mimeType ?? "audio/webm"};base64,${next.base64}`;
        } else {
          const extension = next.mimeType === "audio/webm" ? "webm" : "m4a";
          const file = new File(Paths.cache, `l2-examination-${Date.now()}-${nextFile++}.${extension}`);
          cached.current = file;
          file.create();
          await file.write(next.base64, { encoding: "base64" });
          if (revision.current !== turn) {
            deleteCached(file);
            return;
          }
          uri = file.uri;
        }
      }
      if (!uri) throw new Error("Audio unavailable");
      await setLearningAudioMode();
      if (revision.current !== turn || AppState.currentState !== "active") return;
      player.replace(uri);
      player.play();
    } catch {
      if (revision.current === turn) setFailed(true);
    } finally {
      if (revision.current === turn) setLoading(false);
    }
  }

  return {
    clip, loading, playing: status.playing, position: status.currentTime, duration: status.duration, error: clip && !loading && (failed || status.error),
    toggle, stop,
    pause: () => player.pause(),
    resume: async () => {
      if (status.didJustFinish || status.currentTime >= status.duration) await player.seekTo(0);
      player.play();
    },
    seek: (seconds: number) => player.seekTo(seconds),
  };
}

function deleteCached(file: File | null) {
  try { if (file?.exists) file.delete(); } catch { /* The OS can reclaim the cache. */ }
}
