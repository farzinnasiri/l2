import { useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { ArrowRight, Check, LockKeyhole, Route, Sparkles } from "lucide-react-native";
import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { everydayBand, EVERYDAY_BANDS, EVERYDAY_JOURNEY_POLICY } from "@shared/vocabulary/everyday_bands";
import { Button, Card, Label, useColors } from "@/components/ui";
import { EverydayJourneyStart } from "./everyday-journey-start";
import { useInteractionSound } from "@/platform/audio/interaction-sound";

type Journey = FunctionReturnType<typeof api.domains.vocabulary.everyday_journey.get>;
type BandProgress = Pick<NonNullable<Journey>["bands"][number], "priority" | "active" | "unlocked" | "mastered">;
const initialBands: BandProgress[] = EVERYDAY_BANDS.map(({ priority }) => ({ priority, active: false, unlocked: false, mastered: 0 }));

export function EverydayJourneyCard({ learningProfileId, journey, compact = false, style }: {
  learningProfileId: Id<"learningProfiles">;
  journey: Journey | undefined;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const router = useRouter();
  const colors = useColors();
  const play = useInteractionSound();
  const [starting, setStarting] = useState(false);
  const unlock = useMutation(api.domains.vocabulary.everyday_journey.unlockNextPriority);
  const inFlight = useRef(false);
  const [working, setWorking] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [error, setError] = useState("");

  async function apply() {
    if (inFlight.current) return;
    inFlight.current = true;
    setWorking(true);
    setError("");
    try {
      await unlock({ learningProfileId });
      play("hero.milestone");
      setConfirmation(false);
    } catch (cause) {
      play("notification.error");
      setError(cause instanceof ConvexError && typeof cause.data === "string"
        ? cause.data : "Couldn’t update your Journey. Try again.");
    } finally {
      inFlight.current = false;
      setWorking(false);
    }
  }

  const latestBand = journey?.bands.find(band => band.priority === journey.activePriority);
  const totalMastered = journey?.bands.reduce((total, band) => total + band.mastered, 0) ?? 0;
  const bandColors = [colors.accent, colors.success, colors.warning, colors.chart4];
  const variant = compact ? "elevated" : "plain";
  if (journey === undefined) return <Card variant={variant} style={style}><Label variant="muted">Loading your Journey…</Label></Card>;

  let description = "Learn the words you’ll hear and use most.";
  if (journey?.status === "complete") {
    description = "Journey complete";
  } else if (latestBand && journey) {
    const band = everydayBand(latestBand.priority).label;
    description = compact ? `${band} · ${latestBand.introduced}/${EVERYDAY_JOURNEY_POLICY.termsPerPriority} introduced`
      : journey.completedToday ? "Today’s step is complete"
      : `${band} · Step ${journey.activeStep} of ${journey.policy.stepsPerPriority}`;
  }
  const canUnlock = journey?.canUnlockNext;

  return (
    <Card variant={variant} style={style}>
      <EverydayJourneyStart learningProfileId={learningProfileId} open={starting} onClose={() => setStarting(false)} />
      <View style={styles.header}>
        <View style={styles.copy}>
          <View style={styles.title}>
            <Route size={17} color={colors.accent} />
            <Label style={styles.name}>Everyday 1000</Label>
          </View>
          <Label variant="caption">{description}</Label>
        </View>
        <Label variant="caption" color={colors.accent} style={[styles.total, { backgroundColor: colors.accentSoft }]}>{totalMastered}/1000</Label>
      </View>
      <View style={styles.bands} accessibilityLabel="Everyday 1000 journey progress">
        {(journey?.bands ?? initialBands).map(band => <JourneyBand key={band.priority} band={band} color={bandColors[band.priority - 1]} />)}
      </View>
      {confirmation && <Label variant="muted">Unlock the next band and add its first ten words to your Library.</Label>}
      {!journey && compact && <Pressable accessibilityRole="button" onPress={() => setStarting(true)}
        style={({ pressed }) => [styles.title, styles.link, pressed && { opacity: 0.7 }]}>
        <Label color={colors.accent} style={styles.name}>Start</Label>
        <ArrowRight size={16} color={colors.accent} />
      </Pressable>}
      {(!compact || canUnlock || journey?.status === "complete") && <View style={styles.actions}>
        {!journey && <Button label="Start" style={styles.pill} onPress={() => setStarting(true)} />}
        {canUnlock && <Button label={working ? "Saving…" : confirmation ? "Confirm unlock" : "Unlock next band"}
          style={styles.pill} disabled={working} onPress={() => {
            if (confirmation) void apply();
            else setConfirmation(true);
          }} />}
        {confirmation && <Button label="Cancel" variant="ghost" style={styles.pill} disabled={working}
          onPress={() => { setConfirmation(false); setError(""); }} />}
        {!confirmation && journey && !compact && <Button
          label={journey.completedToday || journey.status === "complete" ? "Review these words" : "Practice Everyday 1000"}
          variant="secondary" style={styles.pill} disabled={working}
          onPress={() => router.push({ pathname: "/practice", params: { scope: "everyday_1000", mode: "smart", size: "10" } })} />}
        {compact && journey?.status === "complete" && <Sparkles size={20} color={colors.success} />}
      </View>}
      {!!error && <View accessibilityLiveRegion="polite"><Label color={colors.danger}>{error}</Label></View>}
    </Card>
  );
}

function JourneyBand({ band, color }: { band: BandProgress; color: string }) {
  const colors = useColors();
  const progress = useSharedValue(0);
  const total = EVERYDAY_JOURNEY_POLICY.termsPerPriority;
  const value = Math.max(0, Math.min(band.mastered, total));
  useEffect(() => {
    progress.set(withTiming(value / total * 100, { duration: 450, reduceMotion: ReduceMotion.System }));
  }, [progress, total, value]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.get()}%` }));
  const { label } = everydayBand(band.priority);
  return <View style={styles.band} accessibilityRole="progressbar" accessibilityLabel={`${label} Terms Mastered${band.unlocked ? '' : ', locked'}`}
    accessibilityValue={{ min: 0, max: total, now: value }}>
    <View style={[styles.track, { backgroundColor: colors.mutedSurface }]}>
      <Animated.View style={[styles.track, fill, { backgroundColor: color }]} />
    </View>
    <View style={styles.title}>
      {!band.unlocked ? <LockKeyhole size={12} color={colors.muted} /> : value >= EVERYDAY_JOURNEY_POLICY.masteredToUnlock
        ? <Check size={12} color={colors.success} /> : <View style={[styles.dot, { backgroundColor: color }]} />}
      <Label variant="caption" numberOfLines={1} color={band.active ? colors.text : colors.muted} style={styles.bandLabel}>{label}</Label>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontFamily: 'Inter-SemiBold', fontSize: 17, lineHeight: 22 },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  total: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, fontFamily: 'Inter-SemiBold', fontVariant: ['tabular-nums'] },
  bands: { flexDirection: 'row', gap: 6 },
  band: { flex: 1, minWidth: 0, gap: 6 },
  bandLabel: { flexShrink: 1, fontSize: 11, lineHeight: 15 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  link: { minHeight: 36, alignSelf: 'flex-start', marginTop: 'auto' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
  // The same pill as Start on the word review card beside it.
  pill: { minHeight: 44, paddingHorizontal: 24, paddingVertical: 8, borderRadius: 999 },
});
