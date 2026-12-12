import { useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, ReduceMotion, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { CircleAlert, CircleCheck, Clock, TrendingUp } from "lucide-react-native";
import { Button, Card, Label, useColors } from "@/components/ui";
import { motionTiming } from "@/theme/motion";
import type { PracticeCheckpoint, PracticeResult } from "./practice-checkpoint";

const timing = motionTiming("surface");
const fade = FadeIn.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.Never);
const arrive = FadeInDown.withInitialValues({ opacity: 0, transform: [{ translateY: 8 }] })
  .duration(timing.duration).easing(timing.easing);
const rise = ZoomIn.withInitialValues({ scale: 0.92 })
  .duration(timing.duration).easing(timing.easing);

export function PracticeSummary({ summary, animate, onHome, onLibrary, onRestart }: {
  summary: Extract<PracticeCheckpoint, { phase: "summary" }>;
  animate: boolean;
  onHome: () => void;
  onLibrary: () => void;
  onRestart: () => void;
}) {
  const colors = useColors();
  const reducedMotion = useReducedMotion();
  const celebrate = animate && !reducedMotion;
  const ringProgress = useSharedValue(0);
  const ring = useAnimatedStyle(() => {
    const progress = ringProgress.get();
    return { opacity: progress > 0 ? 0.66 * (1 - progress) : 0, transform: [{ scale: 0.9 + progress * 0.65 }] };
  });
  useEffect(() => {
    if (celebrate) ringProgress.set(withDelay(160, withTiming(1, { ...timing, duration: 550 })));
  }, [celebrate, ringProgress]);
  const { session, results } = summary;
  const terms = new Map(session.terms.map(({ _id, term }) => [_id, term]));
  const held = results.filter(r => !r.promoted && !r.needsReview && r.held !== "unassessed");
  const groups = [
    { label: "Moved forward", items: results.filter((r) => r.promoted), tint: colors.successSoft,
      ink: colors.onSuccessSoft, border: colors.success, Icon: TrendingUp, promoted: true, aside: "" },
    { label: "Holding steady", items: held, tint: colors.mutedSurface,
      ink: colors.text, border: colors.border, Icon: Clock, promoted: false,
      aside: heldAside(held) },
    { label: "Not graded", items: results.filter(r => r.held === "unassessed"), tint: colors.mutedSurface,
      ink: colors.text, border: colors.border, Icon: Clock, promoted: false,
      aside: "These words kept their level. You can try them again next time." },
    { label: "Keeping close", items: results.filter((r) => r.needsReview), tint: colors.warningSoft,
      ink: colors.onWarningSoft, border: colors.warning, Icon: CircleAlert, promoted: false,
      aside: "These will return sooner, while they are still useful to revisit." },
  ];
  const journeyCompleted = results.some((result) => result.journeyCompleted);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.scroll}>
      <View style={styles.frame}>
        <Animated.View entering={animate ? reducedMotion ? fade : rise : undefined}
          style={[styles.emblem, { backgroundColor: colors.successSoft }]}>
          {celebrate && <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: colors.success }, ring]} />}
          <CircleCheck color={colors.success} size={42} />
        </Animated.View>
        <View style={styles.heading}>
          <Label variant="title" style={styles.center}>{journeyCompleted ? "Everyday 1000 complete" : "Review complete"}</Label>
          <Label variant="muted" style={styles.center}>I’ll bring them back when your memory needs them.</Label>
        </View>
        <Animated.View entering={animate ? reducedMotion ? fade : arrive.delay(100) : undefined} style={styles.groups}>
          {groups.filter(({ items }) => items.length > 0).map(({ label, tint, ink, border, items, Icon, promoted, aside }) => (
            <Card key={label} style={{ backgroundColor: tint, borderColor: border + "38" }}>
              <View style={styles.groupHeading}>
                <Icon size={17} color={ink} />
                <Label color={ink} style={styles.groupLabel}>{label}</Label>
                <Label variant="caption" color={ink}>{promoted ? "+" : ""}{items.length}</Label>
              </View>
              <View style={styles.tags}>
                {items.map((result) => (
                  <View key={result.termId} style={[styles.tag, { backgroundColor: colors.card }]}>
                    <Label variant="caption">{terms.get(result.termId)}</Label>
                    {promoted && <Label variant="caption" color={ink}>L{result.previousLevel} → {result.nextLevel}</Label>}
                  </View>
                ))}
              </View>
              {!!aside && <Label variant="caption" color={ink} style={styles.aside}>{aside}</Label>}
            </Card>
          ))}
        </Animated.View>
        <Animated.View entering={animate ? reducedMotion ? fade : arrive.delay(170) : undefined} style={styles.groups}>
          <Button label="Back to Home" onPress={onHome} />
          <View style={styles.actions}>
            <View style={styles.action}><Button label="Back to Library" variant="secondary" onPress={onLibrary} /></View>
            <View style={styles.action}><Button label="Practice Again" variant="secondary" onPress={onRestart} /></View>
          </View>
        </Animated.View>
      </View>
    </ScrollView>
  );
}

function heldAside(results: PracticeResult[]) {
  const recall = results.some((result) => result.held === "needs_recall");
  const spacing = results.some((result) => result.held !== "needs_recall");
  if (recall && spacing) return "Right again. Words move up when you still know them after a gap, and past Practicing only when you type them from memory.";
  if (recall) return "Right again. Type them from memory to move them past Practicing.";
  return "Right again. They move up when you still know them after a longer gap.";
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 20 },
  frame: { width: "100%", maxWidth: 576, alignSelf: "center", gap: 16 },
  emblem: { width: 70, height: 70, alignItems: "center", justifyContent: "center", borderRadius: 35, alignSelf: "center" },
  ring: { ...StyleSheet.absoluteFill, borderWidth: 1, borderRadius: 35 },
  heading: { gap: 4 },
  center: { textAlign: "center" },
  groups: { gap: 10 },
  groupHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  groupLabel: { flex: 1, fontFamily: "Inter-Bold" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { flexDirection: "row", flexWrap: "wrap", gap: 5, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  aside: { fontStyle: "italic" },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1 },
});
