import { useCallback, useEffect, useRef, useState } from "react";
import { useAction } from "convex/react";
import { setLearningAudioMode } from "@/platform/audio/foreground-mode";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { File, Paths } from "expo-file-system";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from "react-native";
import { Pause, RotateCcw, Volume2 } from "lucide-react-native";
import { api } from "@backend/_generated/api";
import { LANGUAGES, type LanguageCode } from "@shared/learning-profile/languages";
import { DEFAULT_VOICE } from "@/platform/audio/tts-config";
import { Button, Label, roundFill, useColors } from "@/components/ui";
import { useL2 } from "@/shell/l2-provider";
import { loadSpeech, speechWav } from "./speech-wav";

let nextFile = 0;
let activePronunciation: ReturnType<typeof useAudioPlayer> | null = null;
const playbackSpeeds = [
  { value: "slow", label: "Slow" },
  { value: "normal", label: "Normal" },
  { value: "fast", label: "Fast" },
] as const;
type PlaybackSpeed = typeof playbackSpeeds[number]["value"];

function stopPronunciation(player: ReturnType<typeof useAudioPlayer>) {
  if (activePronunciation !== player) return;
  activePronunciation = null;
  try { player.pause(); } catch {}
}

export function PronunciationButton({ text, language, label, preload = false, disabled = false, compact = false, quiet = false, circle = false, inline = false, speedControls = false, showLabel = false }: {
  text: string;
  language: LanguageCode;
  label: string;
  preload?: boolean;
  disabled?: boolean;
  compact?: boolean;
  inline?: boolean;
  circle?: boolean;
  quiet?: boolean;
  speedControls?: boolean;
  showLabel?: boolean;
}) {
  const colors = useColors();
  const { profile } = useL2();
  const speak = useAction(api.platform.ai.interface.generateSpeech);
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [request, setRequest] = useState(preload ? 1 : 0);
  const [speedOverride, setSpeedOverride] = useState<PlaybackSpeed>();
  const [preparedRequest, setPreparedRequest] = useState(0);
  const [failedRequest, setFailedRequest] = useState(0);
  const playAfterLoad = useRef(false);
  const focused = useRef(false);
  const voiceId = profile?.voice ?? DEFAULT_VOICE;
  const speed = speedOverride ?? (profile?.speed === "slow" || profile?.speed === "fast" ? profile.speed : "normal");
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      playAfterLoad.current = false;
      stopPronunciation(player);
    };
  }, [player]));

  useEffect(() => {
    if (!request || !text.trim()) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;

    async function prepare() {
      try {
        const args = { text, language: LANGUAGES[language].label, voiceId, speed };
        const pcm = await loadSpeech(args, speak);
        if (cancelled) return;
        const wav = speechWav(pcm);
        let uri: string;
        if (Platform.OS === "web") {
          uri = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
          dispose = () => URL.revokeObjectURL(uri);
        } else {
          const file = new File(Paths.cache, `l2-speech-${Date.now()}-${nextFile++}.wav`);
          file.create();
          try {
            await file.write(wav);
          } finally {
            dispose = () => { if (file.exists) file.delete(); };
          }
          uri = file.uri;
        }
        if (cancelled) return;
        player.replace({ uri });
        setPreparedRequest(request);
      } catch {
        dispose?.();
        if (!cancelled) setFailedRequest(request);
      } finally {
        if (cancelled) dispose?.();
      }
    }

    void prepare();
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [language, player, request, speak, speed, text, voiceId]);

  const failed = request > 0 && (failedRequest === request || (preparedRequest === request && !!status.error));
  const ready = request > 0 && preparedRequest === request && status.isLoaded && !failed;
  const loading = request > 0 && !ready && !failed && !status.playing;

  const play = useCallback(async (rewind = false) => {
    try {
      await setLearningAudioMode();
      if (!focused.current) return;
      if (rewind) await player.seekTo(0);
      if (!focused.current) return;
      if (activePronunciation && activePronunciation !== player) stopPronunciation(activePronunciation);
      activePronunciation = player;
      player.play();
    } catch {
      setFailedRequest(request);
    }
  }, [player, request]);

  useEffect(() => {
    if (playAfterLoad.current && ready && !disabled) {
      playAfterLoad.current = false;
      void play();
    }
  }, [disabled, play, ready]);

  function onPress() {
    if (!request || failed) {
      playAfterLoad.current = true;
      setRequest((previous) => previous + 1);
    } else if (status.playing) {
      stopPronunciation(player);
    } else {
      void play(status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration));
    }
  }

  if (!text.trim()) return null;
  const buttonLabel = failed ? `Retry audio · ${label}` : status.playing ? showLabel ? "Stop" : "Pause audio" : loading ? "Preparing audio…" : label;
  if (compact || circle || speedControls) {
    const Icon = failed ? RotateCcw : status.playing ? Pause : Volume2;
    const button = (
      <Pressable accessibilityRole="button" accessibilityLabel={buttonLabel}
        accessibilityState={{ disabled: loading || disabled, busy: loading }}
        disabled={loading || disabled} onPress={onPress} hitSlop={quiet ? { top: 6, bottom: 6 } : circle ? 4 : 0}
        style={({ pressed }) => ({
          minHeight: quiet ? 32 : 44, minWidth: quiet ? 36 : 44, alignItems: "center", justifyContent: "center",
          opacity: pressed || disabled ? 0.65 : 1,
          ...(showLabel && styles.labeledControl),
          // The same round control as every header button, tinted while it plays.
          ...(circle && { minWidth: inline ? 20 : 34, minHeight: inline ? 20 : 34, borderRadius: 17,
            backgroundColor: loading || status.playing ? colors.accentSoft : roundFill(colors, pressed) }),
        })}>
        {loading ? <ActivityIndicator color={colors.accent} /> : <Icon size={circle ? 17 : quiet ? 16 : 20} color={failed ? colors.danger : !status.playing && quiet ? colors.muted : circle && !status.playing ? colors.text : colors.accent} />}
        {showLabel && <Label variant="caption" style={styles.inlineLabel}>{buttonLabel}</Label>}
      </Pressable>
    );
    if (!speedControls || !request) return button;
    return (
      <View accessibilityRole="group" accessibilityLabel="Pronunciation speed"
        style={[styles.speedControls, { backgroundColor: colors.background, borderColor: colors.border }]}>
        {button}
        {playbackSpeeds.map(option => (
          <Pressable key={option.value} accessibilityRole="button" aria-pressed={option.value === speed} disabled={disabled}
            hitSlop={4} style={[styles.speedButton, { backgroundColor: option.value === speed ? colors.accent : "transparent" }]}
            onPress={() => {
              stopPronunciation(player);
              playAfterLoad.current = true;
              setSpeedOverride(option.value);
              setRequest(previous => previous + 1);
            }}>
            <Label color={option.value === speed ? colors.onAccent : colors.muted} style={styles.speedLabel}>{option.label}</Label>
          </Pressable>
        ))}
      </View>
    );
  }
  return (
    <View style={{ gap: 4 }}>
      <Button
        label={buttonLabel}
        variant="secondary"
        disabled={loading || disabled}
        onPress={onPress}
      />
      {(failed || !!status.error) && (
        <Label color={colors.muted} variant="caption">{ready ? "Tap to try playback again." : "Audio is unavailable right now."}</Label>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  labeledControl: { minHeight: 36, flexDirection: "row", gap: 6, paddingHorizontal: 8 },
  inlineLabel: { fontFamily: "Inter-SemiBold", fontSize: 13, lineHeight: 18 },
  speedControls: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4, borderWidth: 1, padding: 4, borderRadius: 20 },
  speedButton: { minHeight: 32, paddingHorizontal: 9, justifyContent: "center", borderRadius: 16 },
  speedLabel: { fontFamily: "Inter-SemiBold", fontSize: 11, lineHeight: 16 },
});
