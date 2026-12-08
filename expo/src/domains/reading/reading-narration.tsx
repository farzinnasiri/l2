import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useFocusEffect, useIsFocused } from "expo-router";
import { useAction } from "convex/react";
import { useAudioPlayer } from "expo-audio";
import { File, Paths } from "expo-file-system";
import { api } from "@backend/_generated/api";
import { LANGUAGES, type LanguageCode } from "@shared/learning-profile/languages";
import type { ReadingSentence } from "@shared/reading/model";
import { DEFAULT_VOICE } from "@/platform/audio/tts-config";
import { Label, useColors } from "@/components/ui";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Volume2 } from "lucide-react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { motionTiming } from "@/theme/motion";
import { ReadingIcon, ReadingProgress } from "./reading-tile";
import { setLearningAudioMode } from "@/platform/audio/foreground-mode";
import { useL2 } from "@/shell/l2-provider";
import { loadSpeech, speechWav } from "@/domains/vocabulary/speech-wav";

const speeds = ["slow", "normal", "fast"] as const;
const speedLabels = { slow: "0.8×", normal: "1×", fast: "1.2×" };
let nextFile = 0;

type Cursor = { index: number; translated: boolean };
type Playback = { cursor: Cursor; phase: "loading" | "playing" | "paused" | "failed" };
type Prepared = { dispose: () => void };

export function useReadingNarration({ sentences, language, translations, previewPosition, onPosition, onComplete }: {
  sentences: ReadingSentence[];
  language: LanguageCode;
  translations: boolean;
  previewPosition?: number;
  onPosition?: (index: number) => void;
  onComplete?: () => void;
}) {
  const speak = useAction(api.platform.ai.interface.generateSpeech);
  const player = useAudioPlayer(null);
  const focused = useIsFocused();
  const { profile } = useL2();
  const [speedOverride, setSpeed] = useState<(typeof speeds)[number]>();
  const speed = speedOverride ?? (profile?.speed === "slow" || profile?.speed === "fast" ? profile.speed : "normal");
  const [playback, setPlayback] = useState<Playback | null>(null);
  const current = useRef<Playback | null>(null);
  const prepared = useRef<Prepared | null>(null);
  const revision = useRef(0);
  const voiceId = profile?.voice ?? DEFAULT_VOICE;
  const loadSentence = useCallback((text: string, translated: boolean, speed: (typeof speeds)[number]) => {
    const args = { text, language: translated ? "English" : LANGUAGES[language].label, voiceId, speed };
    return loadSpeech(args, speak);
  }, [language, speak, voiceId]);

  useEffect(() => {
    if (!focused || previewPosition === undefined || AppState.currentState !== "active") return;
    const text = sentences.slice(previewPosition).find((sentence) => sentence.text.trim())?.text;
    if (text) void loadSentence(text, false, speed).catch(() => {});
  }, [focused, loadSentence, previewPosition, sentences, speed]);

  const update = useCallback((value: Playback | null) => {
    current.current = value;
    setPlayback(value);
  }, []);

  const stop = useCallback(() => {
    revision.current++;
    player.pause();
    prepared.current?.dispose();
    prepared.current = null;
    update(null);
  }, [player, update]);

  useFocusEffect(useCallback(() => stop, [stop]));
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") stop();
    });
    return () => subscription.remove();
  }, [stop]);

  async function start(cursor: Cursor, voiceSpeed = speed) {
    stop();
    const turn = revision.current;
    const sentence = sentences[cursor.index];
    const languageText = cursor.translated ? sentence?.translation : sentence?.text;
    if (!languageText?.trim() || AppState.currentState !== "active") return;
    update({ cursor, phase: "loading" });
    if (!cursor.translated) onPosition?.(cursor.index);
    try {
      const pcm = await loadSentence(languageText, cursor.translated, voiceSpeed);
      if (revision.current !== turn) return;
      const audio = await prepareSpeech(pcm);
      if (revision.current !== turn) {
        audio.dispose();
        return;
      }
      prepared.current = audio;
      await setLearningAudioMode();
      if (revision.current !== turn) return;
      player.replace(audio.uri);
      update({ cursor, phase: "playing" });
      player.play();
      const translation = !cursor.translated && translations ? sentence.translation : undefined;
      const ahead = translation?.trim()
        ? { text: translation, translated: true }
        : { text: sentences.slice(cursor.index + 1).find((next) => next.text.trim())?.text, translated: false };
      if (ahead.text) void loadSentence(ahead.text, ahead.translated, voiceSpeed).catch(() => {});
    } catch {
      if (revision.current === turn) update({ cursor, phase: "failed" });
    }
  }

  function playFrom(index: number, voiceSpeed = speed) {
    const playable = sentences.findIndex((sentence, candidate) => candidate >= index && sentence.text.trim());
    if (playable >= 0) void start({ index: playable, translated: false }, voiceSpeed);
  }

  const onFinished = useEffectEvent(() => {
    const active = current.current;
    if (!active || active.phase !== "playing") return;
    const { index, translated } = active.cursor;
    if (!translated && translations && sentences[index]?.translation.trim()) {
      void start({ index, translated: true });
    } else if (sentences.slice(index + 1).some((sentence) => sentence.text.trim())) {
      playFrom(index + 1);
    } else {
      stop();
      onComplete?.();
    }
  });

  useEffect(() => {
    const listener = player.addListener("playbackStatusUpdate", (status) => {
      const active = current.current;
      if (!active) return;
      if (status.error && active.phase === "playing") {
        update({ ...active, phase: "failed" });
      } else if (status.didJustFinish) {
        onFinished();
      }
    });
    return () => listener.remove();
  }, [player, update]);

  function toggle(index: number) {
    const active = current.current;
    if (!active) {
      playFrom(index);
    } else if (active.phase === "playing") {
      update({ ...active, phase: "paused" });
      player.pause();
    } else if (active.phase === "paused" || (active.phase === "failed" && prepared.current && player.isLoaded)) {
      update({ ...active, phase: "playing" });
      player.play();
    } else if (active.phase === "failed") {
      void start(active.cursor);
    }
  }

  function changeSpeed() {
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    if (current.current) playFrom(current.current.cursor.index, next);
  }

  return { playback, playFrom, stop, toggle, speed, changeSpeed };
}

type Narration = ReturnType<typeof useReadingNarration>;

const speedNames = { slow: "Slow", normal: "Normal", fast: "Fast" };
const timing = motionTiming("ui");
const controlIn = FadeIn.duration(timing.duration).easing(timing.easing);
const controlOut = FadeOut.duration(motionTiming("press").duration);
const controlLayout = LinearTransition.duration(timing.duration).easing(timing.easing);

export function ReadingNarrationControls({ narration, position, sentences, label = "reading", preview = false, disabled = false, stableLayout = false }: {
  narration: Narration; position: number; sentences: ReadingSentence[]; label?: string; preview?: boolean; disabled?: boolean;
  stableLayout?: boolean;
}) {
  const colors = useColors();
  const compact = useWindowDimensions().width < 640;
  const { playback, playFrom, stop, toggle, speed, changeSpeed } = narration;
  const index = playback?.cursor.index ?? position;
  const playable = sentences.flatMap((sentence, index) => sentence.text.trim() ? [index] : []);
  const place = playable.indexOf(index);
  const previous = playable[place - 1];
  const next = playable[place + 1];
  const loading = playback?.phase === "loading";
  const playing = playback?.phase === "playing";
  const failed = playback?.phase === "failed";
  if (!playable.length) return null;

  return (
    <Animated.View layout={stableLayout ? undefined : controlLayout}
      style={[styles.player, stableLayout && styles.stablePlayer, playback && { backgroundColor: colors.accentSoft }]}>
      <ReadingIcon label={playback ? `Stop and collapse ${label} audio` : `Play ${label} audio`} Icon={Volume2}
        selected={!!playback} disabled={disabled} onPress={() => playback ? stop() : toggle(index)} />
      {playback && <Animated.View entering={stableLayout ? undefined : controlIn} exiting={stableLayout ? undefined : controlOut}
        style={[styles.player, stableLayout && styles.stablePlayer]}>
        <ReadingIcon label="Previous audio sentence" Icon={ChevronLeft} disabled={disabled || previous === undefined} onPress={() => playFrom(previous)} />
        <Pressable accessibilityRole="button"
          accessibilityLabel={failed ? "Retry audio" : loading ? "Preparing audio…" : playing ? `Pause ${label} audio` : `Resume ${label} audio`}
          accessibilityState={{ busy: loading }} disabled={disabled || loading} onPress={() => toggle(index)}
          style={({ pressed }) => [styles.play, { opacity: pressed ? 0.7 : 1 }]}>
          {loading ? <ActivityIndicator size="small" color={colors.accent} /> : failed ? <RotateCcw size={16} color={colors.danger} />
            : playing ? <Pause size={16} color={colors.accent} fill={colors.accent} /> : <Play size={16} color={colors.accent} fill={colors.accent} />}
          {!compact && <Label color={failed ? colors.danger : colors.accent} style={styles.small}>{failed ? "Retry" : loading ? "Loading" : playing ? "Pause" : "Resume"}</Label>}
        </Pressable>
        <ReadingIcon label="Next audio sentence" Icon={ChevronRight} disabled={disabled || next === undefined} onPress={() => playFrom(next)} />
        {preview && !compact ? <View style={{ width: 66, marginHorizontal: 4 }}>
          <ReadingProgress progress={((place + 1) / playable.length) * 100} label="Listening progress" />
        </View> : <Label variant="caption" style={styles.small}>{place + 1}/{playable.length}</Label>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Playback speed ${speedNames[speed]}. Tap to change.`}
          disabled={disabled} onPress={changeSpeed} style={styles.play}>
          <Label style={styles.small}>{speedLabels[speed]}</Label>
        </Pressable>
      </Animated.View>}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  player: { flexDirection: "row", alignItems: "center", flexShrink: 1, borderRadius: 24 },
  stablePlayer: { flexShrink: 0 },
  play: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, minHeight: 44, minWidth: 44, paddingHorizontal: 8, borderRadius: 22 },
  small: { fontFamily: "Inter-SemiBold", fontSize: 11, lineHeight: 15, fontVariant: ["tabular-nums"] },
});

async function prepareSpeech(pcm: string) {
  const wav = speechWav(pcm);
  if (Platform.OS === "web") {
    const uri = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
    return { uri, dispose: () => URL.revokeObjectURL(uri) };
  }
  const file = new File(Paths.cache, `l2-reading-${Date.now()}-${nextFile++}.wav`);
  const dispose = () => {
    try { if (file.exists) file.delete(); } catch {}
  };
  try {
    file.create();
    await file.write(wav);
    return { uri: file.uri, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
