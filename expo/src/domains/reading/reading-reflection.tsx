import { Circle, CircleDashed, CloudFog, Lightbulb, Puzzle } from "lucide-react-native";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Label, useColors } from "@/components/ui";
import { motionTiming } from "@/theme/motion";

const estimates = [
  { value: "mostly_lost", label: "Most of it stayed unclear.", shortLabel: "Mostly unclear",
    detail: "I caught a few words, but not enough to follow the piece.", color: "#69717e", Icon: CloudFog },
  { value: "partial", label: "I could follow parts of it.", shortLabel: "Some parts",
    detail: "Some sections made sense, while others were hard to connect.", color: "#d76e36", Icon: Puzzle },
  { value: "few_gaps", label: "I understood it with a few gaps.", shortLabel: "A few gaps",
    detail: "The piece was clear overall, with a few words or moments missing.", color: "#be9024", Icon: CircleDashed },
  { value: "main_idea", label: "The main idea came through clearly.", shortLabel: "Main idea clear",
    detail: "I understood what the piece was saying, even if I missed some detail.", color: "#207c49", Icon: Lightbulb },
] as const;
type Estimate = typeof estimates[number]["value"];

/** How the learner said the reading felt, in their words. */
export function readingEstimateLabel(value: string | undefined) {
  return estimates.find((estimate) => estimate.value === value)?.label;
}
const fade = motionTiming("ui");
const resultIn = FadeIn.duration(fade.duration).easing(fade.easing);
const thumbRadius = 14;
const lastIndex = estimates.length - 1;

export function ReadingReflection({ value, onChange, disabled }: {
  value: Estimate | undefined;
  onChange: (value: Estimate) => void;
  disabled?: boolean;
}) {
  const colors = useColors();
  const compact = useWindowDimensions().width <= 480;
  const [width, setWidth] = useState(0);
  const drag = useRef<{ left: number; index: number } | null>(null);
  const current = estimates.findIndex((estimate) => estimate.value === value);
  const option = estimates[current];
  const Icon = option?.Icon ?? Circle;
  const ink = option?.color ?? colors.muted;
  const rangeWidth = Math.max(width - thumbRadius * 2, 0);
  function indexAt(x: number) {
    return rangeWidth > 0 ? Math.max(0, Math.min(lastIndex, Math.round((x - thumbRadius) / rangeWidth * lastIndex))) : 0;
  }

  return (
    <View>
      <View style={[styles.result, { borderColor: colors.border, backgroundColor: colors.card }]}>
        <Animated.View key={value ?? "empty"} entering={resultIn} accessibilityLiveRegion="polite" style={styles.resultContent}>
          <View style={[styles.resultIcon, { backgroundColor: colors.mutedSurface }]}><Icon size={18} color={ink} /></View>
          <View style={styles.copy}>
            <Label style={styles.label}>{option?.label ?? "Choose the closest answer"}</Label>
            <Label variant="muted">{option?.detail ?? "This is optional."}</Label>
          </View>
        </Animated.View>
      </View>
      <View
        accessible accessibilityRole="adjustable" accessibilityLabel="How clearly the reading came through"
        accessibilityState={{ disabled }}
        accessibilityValue={{ min: 0, max: lastIndex, now: Math.max(0, current), text: option?.label ?? "No answer selected" }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) => {
          if (disabled) return;
          const index = current < 0 ? (actionName === "increment" ? 0 : lastIndex)
            : Math.max(0, Math.min(lastIndex, current + (actionName === "increment" ? 1 : -1)));
          onChange(estimates[index].value);
        }}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => !disabled}
        onResponderGrant={({ nativeEvent: { pageX, locationX } }) => {
          const index = indexAt(locationX);
          drag.current = { left: pageX - locationX, index };
          onChange(estimates[index].value);
        }}
        onResponderMove={({ nativeEvent: { pageX } }) => {
          const press = drag.current;
          if (!press) return;
          const index = indexAt(pageX - press.left);
          if (index === press.index) return;
          press.index = index;
          onChange(estimates[index].value);
        }}
        onResponderRelease={() => { drag.current = null; }}
        onResponderTerminate={() => { drag.current = null; }}
        style={styles.track}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={styles.gradient}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="reading-reflection-colors" x1="0%" y1="0%" x2="100%" y2="0%">
                  {estimates.map(({ value, color }, index) => (
                    <Stop key={value} offset={index / lastIndex} stopColor={color} />
                  ))}
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" rx={4} fill="url(#reading-reflection-colors)" />
            </Svg>
          </View>
          {option && <View style={[styles.thumb, { left: rangeWidth * current / lastIndex, backgroundColor: ink, borderColor: colors.background }]} />}
        </View>
      </View>
      <View style={styles.options}>
        {estimates.map(({ value: id, shortLabel, color, Icon }) => (
          <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: value === id, disabled }}
            disabled={disabled} onPress={() => onChange(id)} style={({ pressed }) => [styles.option, compact && styles.compactOption,
              pressed && { backgroundColor: colors.mutedSurface }]}>
            <Icon size={14} color={value === id ? color : colors.muted} />
            <Label style={styles.optionText} color={value === id ? color : colors.muted}>{shortLabel}</Label>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  result: { borderWidth: 1, borderRadius: 16, minHeight: 88, paddingVertical: 14, paddingHorizontal: 16 },
  resultContent: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  resultIcon: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", alignItems: "center" },
  copy: { flex: 1, gap: 4 },
  label: { fontFamily: "Inter-SemiBold", fontSize: 15 },
  track: { height: 40 },
  gradient: { position: "absolute", height: 8, top: 16, left: 0, right: 0 },
  thumb: { position: "absolute", top: 6, width: thumbRadius * 2, height: thumbRadius * 2, borderRadius: thumbRadius, borderWidth: 4 },
  options: { flexDirection: "row", marginBottom: 8 },
  option: { minHeight: 44, borderRadius: 8, flex: 1, justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 4 },
  compactOption: { flexDirection: "column" },
  optionText: { textAlign: "center", fontFamily: "Inter-SemiBold", fontSize: 11, lineHeight: 13 },
});
