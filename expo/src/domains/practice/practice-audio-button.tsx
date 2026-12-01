import { ActivityIndicator, Pressable, StyleSheet } from "react-native";
import { RotateCcw, Volume2, VolumeX } from "lucide-react-native";
import Animated, { FadeIn, FadeOut, ReduceMotion, ZoomIn, ZoomOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Label, useColors } from "@/components/ui";
import { motionTiming } from "@/theme/motion";
import type { usePracticeSpeech } from "./use-practice-speech";

const timing = motionTiming("fast");
const fadeIn = FadeIn.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.Never);
const fadeOut = FadeOut.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.Never);
const zoomIn = ZoomIn.withInitialValues({ scale: 0.96 }).duration(timing.duration).easing(timing.easing);
const zoomOut = ZoomOut.withTargetValues({ scale: 0.96 }).duration(timing.duration).easing(timing.easing);

export function PracticeAudioButton({ speech, text, label, prominent, quiet, disabled }: {
  speech: ReturnType<typeof usePracticeSpeech>;
  text: string;
  label: string;
  prominent?: boolean;
  quiet?: boolean;
  disabled?: boolean;
}) {
  const colors = useColors();
  const reducedMotion = useReducedMotion();
  const ownClip = speech.clip === text;
  const loading = ownClip && speech.loading;
  const playing = ownClip && speech.playing;
  const failed = ownClip && speech.failed;
  const Icon = failed ? RotateCcw : playing ? VolumeX : Volume2;
  const ink = quiet ? colors.text : colors.onAccent;
  const replayLabel = failed ? "Retry audio" : loading ? "Preparing audio…" : playing ? "Stop" : label;
  const pulse = useSharedValue(0);
  const ring = useAnimatedStyle(() => {
    const amount = pulse.get();
    return { opacity: amount > 0 ? (1 - amount) * 0.45 : 0, transform: [{ scale: 0.78 + amount * 0.57 }] };
  });
  const surfaceTiming = motionTiming("surface");

  function press() {
    if (playing) speech.stop();
    else void speech.play(text);
  }

  return <Pressable accessibilityRole="button" accessibilityLabel={prominent && playing ? "Stop audio" : replayLabel}
    accessibilityState={{ busy: loading, disabled: disabled || loading }} disabled={disabled || loading}
    onPress={press} style={({ pressed }) => [styles.button, prominent && styles.prominent, {
      backgroundColor: quiet ? colors.background : colors.accent,
      borderColor: quiet ? colors.border : "transparent",
      opacity: disabled ? 0.55 : pressed ? 0.8 : 1,
    }]}>
    {playing && !reducedMotion && <Animated.View pointerEvents="none"
      onLayout={() => { pulse.set(0); pulse.set(withTiming(1, surfaceTiming)); }}
      style={[styles.ring, { borderColor: ink }, ring]} />}
    <Animated.View key={loading ? "loading" : failed ? "failed" : playing ? "playing" : "idle"}
      entering={reducedMotion ? fadeIn : zoomIn} exiting={reducedMotion ? fadeOut : zoomOut}>
      {loading ? <ActivityIndicator color={ink} /> : <Icon size={prominent ? 28 : 20} color={ink} />}
    </Animated.View>
    {!prominent && <Label color={ink} style={styles.copy}>{replayLabel}</Label>}
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44, paddingHorizontal: 20, borderRadius: 22, borderWidth: 1 },
  prominent: { width: 80, height: 80, paddingHorizontal: 0, borderRadius: 40 },
  ring: { position: "absolute", width: 40, height: 40, borderWidth: 1, borderRadius: 20 },
  copy: { fontSize: 14, lineHeight: 20, fontFamily: "Inter-SemiBold" },
});
