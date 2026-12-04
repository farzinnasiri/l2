import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, ReduceMotion, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Brain, ChevronLeft, ChevronRight, Clock, Dices, Route, Sparkles } from "lucide-react-native";
import { PRACTICE_MODES, type PracticeMode, type PracticeScope } from "@l2/domains/practice/config";
import { Card, IconButton, Label, useColors } from "@/components/ui";
import { CollectionPaper } from "@/components/collection-header";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { motionTiming } from "@/theme/motion";

const modesByScope = [
  { mode: PRACTICE_MODES.SMART, scope: "all", label: "Smart", Icon: Brain,
    description: "Balances due, new, and neglected terms so your whole library keeps moving" },
  { mode: PRACTICE_MODES.NEWEST, scope: "all", label: "Newest", Icon: Clock,
    description: "Focus on your most recently added terms" },
  { mode: PRACTICE_MODES.HARDEST, scope: "all", label: "Hardest", Icon: Sparkles,
    description: "Target the terms you struggle with most" },
  { mode: PRACTICE_MODES.RANDOM, scope: "all", label: "Random", Icon: Dices,
    description: "A pure shuffle for variety and surprise" },
  { mode: PRACTICE_MODES.SMART, scope: "everyday_1000", label: "Everyday 1000", Icon: Route,
    description: "Practice only your Everyday 1000 words" },
] as const;
const durations = [{ label: "Short", size: 5, time: "~5 min" }, { label: "Long", size: 10, time: "~10 min" }] as const;
const timing = motionTiming("fast");
const modeArrival = ZoomIn.withInitialValues({ scale: 0.96 })
  .duration(timing.duration).easing(timing.easing);
const fade = FadeIn.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.Never);

export function PracticeSetup({ everydayEnabled, subtitle, onStart, header, children }: {
  everydayEnabled: boolean;
  /** Sits above the chooser, on the same backdrop. */
  header?: ReactNode;
  subtitle: string;
  onStart: (options: { mode: PracticeMode; scope: PracticeScope; size: 5 | 10 }) => void;
  children?: ReactNode;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const reducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [size, setSize] = useState<5 | 10>(5);
  const [moved, setMoved] = useState(false);
  const durationPosition = useSharedValue(0);
  const durationHighlight = useAnimatedStyle(() => ({ left: `${durationPosition.get()}%` }));
  const modes = everydayEnabled ? modesByScope : modesByScope.filter(({ scope }) => scope === "all");
  const index = Math.min(activeIndex, modes.length - 1);
  const mode = modes[index];
  const { Icon } = mode;
  const duration = size === 5 ? durations[0] : durations[1];

  function chooseMode(position: number, via: "previous" | "next" | "dot") {
    if (position === index) return;
    play(via === "previous" ? "navigation.backward" : via === "next" ? "navigation.forward" : "navigation.tab");
    setMoved(true);
    setActiveIndex(position);
  }

  return (
    <View style={styles.fill}>
    <CollectionPaper glyphs={false} />
    {header}
    <ScrollView style={styles.fill} contentContainerStyle={styles.scroll}>
      <View style={styles.frame}>
        <View style={styles.chooser}>
          <Label variant="title" style={[styles.center, styles.title]}>Review your words</Label>
          <Label variant="muted" style={[styles.center, styles.subtitle]}>{subtitle}</Label>
          <View style={[styles.carousel, wide && styles.carouselWide]}>
            <View style={[styles.arrow, { borderColor: colors.border, backgroundColor: colors.background + "cc", opacity: index === 0 ? 0.3 : 0.8 }]}>
              <IconButton icon={ChevronLeft} label="Previous practice mode" disabled={index === 0}
                size={20} onPress={() => chooseMode(index - 1, "previous")} />
            </View>
            <Animated.View key={mode.label} entering={!moved ? undefined : reducedMotion ? fade : modeArrival} style={styles.mode}>
              <Card variant="raised" style={styles.modeCard}>
                <View style={[styles.emblem, { backgroundColor: colors.accent }]}>
                  <Icon size={40} color={colors.onAccent} strokeWidth={1.5} />
                </View>
                <Label variant="heading" style={styles.modeTitle}>{mode.label}</Label>
                <Label variant="muted" style={[styles.center, styles.modeDescription]}>{mode.description}</Label>
              </Card>
            </Animated.View>
            <View style={[styles.arrow, { borderColor: colors.border, backgroundColor: colors.background + "cc", opacity: index === modes.length - 1 ? 0.3 : 0.8 }]}>
              <IconButton icon={ChevronRight} label="Next practice mode" disabled={index === modes.length - 1}
                size={20} onPress={() => chooseMode(index + 1, "next")} />
            </View>
          </View>
          <View style={styles.dots}>
            {modes.map((item, position) => (
              <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={`Select ${item.label} practice mode`}
                accessibilityState={{ selected: position === index }} onPress={() => chooseMode(position, "dot")} style={styles.dotTarget}>
                <View style={{ width: position === index ? 24 : 6, height: 6, borderRadius: 3,
                  backgroundColor: position === index ? colors.accent : colors.muted + "4d" }} />
              </Pressable>
            ))}
          </View>
        </View>
        <View style={[styles.durations, { borderColor: colors.border, backgroundColor: colors.card }]} accessibilityLabel="Session duration">
          <View style={styles.durationTrack}>
            <Animated.View pointerEvents="none" style={[styles.durationFill, { backgroundColor: colors.accent }, durationHighlight]} />
            {durations.map((item, position) => (
              <Pressable key={item.size} accessibilityRole="button" accessibilityState={{ selected: size === item.size }}
                onPress={() => {
                  if (size === item.size) return;
                  play("interaction.toggle");
                  setSize(item.size);
                  durationPosition.set(reducedMotion ? position * 50 : withTiming(position * 50, motionTiming("ui")));
                }} style={styles.duration}>
                <Label color={size === item.size ? colors.onAccent : colors.muted} style={styles.durationText}>{item.label}</Label>
                <Label color={size === item.size ? colors.onAccent + "cc" : colors.muted} style={styles.durationText}>{item.time}</Label>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={() => onStart({ mode: mode.mode, scope: mode.scope, size })}
            style={({ pressed }) => [styles.start, { backgroundColor: colors.accent, opacity: pressed ? 0.78 : 1 }]}>
            <Label color={colors.onAccent} style={styles.durationLabel}>Start a {duration.label.toLowerCase()} session</Label>
          </Pressable>
          <Label variant="caption" style={[styles.center, styles.count]}>{size} words · {size * 2} tasks</Label>
          {children}
        </View>
      </View>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: "center", paddingHorizontal: 16 },
  frame: { flexGrow: 1, width: "100%", maxWidth: 512, paddingBottom: 20, gap: 16 },
  chooser: { flexGrow: 1, justifyContent: "center", paddingTop: 16 },
  center: { textAlign: "center" },
  title: { fontFamily: "Inter-Bold", lineHeight: 36 },
  subtitle: { marginTop: 8, lineHeight: 20 },
  carousel: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, marginTop: 20, gap: 6 },
  carouselWide: { paddingHorizontal: 16 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 22, boxShadow: "0 1px 2px #0000001a" },
  mode: { flex: 1, maxWidth: 260 },
  modeCard: { minHeight: 234, justifyContent: "center", alignItems: "center", paddingHorizontal: 18, gap: 8 },
  emblem: { height: 64, width: 64, alignItems: "center", justifyContent: "center", borderRadius: 16, marginBottom: 4 },
  modeTitle: { fontSize: 24, lineHeight: 30, textAlign: "center" },
  modeDescription: { lineHeight: 22 },
  dots: { flexDirection: "row", alignSelf: "center", marginTop: 6 },
  dotTarget: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  durations: { alignSelf: "center", flexDirection: "row", borderWidth: 1, padding: 4, borderRadius: 28, boxShadow: "0 1px 2px #0000001a" },
  durationTrack: { flexDirection: "row" },
  durationFill: { position: "absolute", width: "50%", top: 0, bottom: 0, borderRadius: 22 },
  duration: { minHeight: 40, width: 138, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", borderRadius: 22 },
  durationText: { fontSize: 14, lineHeight: 20 },
  durationLabel: { fontFamily: "Inter-SemiBold" },
  actions: { gap: 8, paddingHorizontal: 24 },
  count: { fontSize: 12, lineHeight: 16 },
  start: { minHeight: 50, alignItems: "center", justifyContent: "center", borderRadius: 28 },
});
