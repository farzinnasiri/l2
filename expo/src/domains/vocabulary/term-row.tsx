import { useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { Star, Trash2 } from "lucide-react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { cancelAnimation, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import type { Doc } from "@backend/_generated/dataModel";
import { FEATURES } from "@backend/platform/features";
import { everydayBand } from "@backend/domains/vocabulary/everyday_bands";
import { Card, Label, useColors } from "@/components/ui";
import { motionTiming, project, rubberband, spring } from "@/theme/motion";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { LevelProgressRing, TERM_STATUSES, formatReviewCount, termStatusColor } from "./level-progress-ring";
import { PronunciationButton } from "./pronunciation-button";

const SWIPE_DISTANCE = 80;
const SWIPE_COMMIT = 60;
const SWIPE_TAP_GUARD = 50;
const TermLinkTarget = Platform.OS === "web" ? View : Pressable;
const rowEntry = FadeIn.duration(motionTiming("fast").duration).easing(motionTiming("fast").easing);
const rowExit = FadeOut.duration(motionTiming("press").duration).easing(motionTiming("press").easing);

export function TermRow({ term, wide, onFavorite, onDelete }: {
  term: Doc<"terms">;
  wide: boolean;
  onFavorite: (term: Doc<"terms">) => Promise<void>;
  onDelete: (term: Doc<"terms">) => void;
}) {
  const p = useColors();
  const play = useInteractionSound();
  const reduced = useReducedMotion();
  const [swiped, setSwiped] = useState<"favorite" | "delete" | null>(null);
  const [linkFocused, setLinkFocused] = useState(false);
  const offset = useSharedValue(0);
  const swipeOrigin = useSharedValue(0);
  const dragging = useSharedValue(false);
  const lastSwipe = useRef(-Infinity);
  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: reduced ? 0 : offset.get() }] }));
  const favoriteStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, (offset.get() - 40) / 20)),
  }));
  const deleteStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, (-offset.get() - 40) / 20)),
  }));
  const recentlySwiped = () => dragging.get() || Date.now() - lastSwipe.current < SWIPE_TAP_GUARD;

  function settle(next: typeof swiped, velocity = 0) {
    setSwiped(next);
    const destination = next === "favorite" ? SWIPE_DISTANCE : next === "delete" ? -SWIPE_DISTANCE : 0;
    offset.set(reduced ? destination : withSpring(destination, { ...spring.snap, velocity }));
  }

  function finishSwipe(canceled: boolean, projected: number, velocity: number) {
    lastSwipe.current = Date.now();
    const next = canceled ? swiped : projected > SWIPE_COMMIT ? "favorite" : projected < -SWIPE_COMMIT ? "delete" : null;
    if (next && next !== swiped && !canceled) play("interaction.subtle");
    settle(next, velocity);
    dragging.set(false);
  }

  const pan = usePanGesture({
    activeOffsetX: [-12, 12], failOffsetY: [-10, 10], maxPointers: 1,
    onActivate: () => {
      "worklet";
      cancelAnimation(offset);
      swipeOrigin.set(offset.get());
      dragging.set(true);
    },
    onUpdate: ({ translationX }) => {
      "worklet";
      const next = swipeOrigin.get() + translationX;
      const past = Math.abs(next) - SWIPE_DISTANCE;
      offset.set(past > 0 ? Math.sign(next) * (SWIPE_DISTANCE + rubberband(past, SWIPE_DISTANCE)) : next);
    },
    onDeactivate: ({ canceled, velocityX }) => {
      "worklet";
      scheduleOnRN(finishSwipe, !!canceled, offset.get() + project(velocityX), velocityX);
    },
  });

  const favoriteLabel = term.favorite ? `Remove ${term.term} from favorites` : `Add ${term.term} to favorites`;
  const deleteLabel = term.catalogTrack === "everyday_1000" ? `Remove ${term.term} from Library` : `Delete ${term.term}`;
  const catalogBand = term.catalogTrack === "everyday_1000" && term.catalogPriority
    ? everydayBand(term.catalogPriority).label : null;
  const labels = (catalogBand || !!term.labels?.length) && <View style={styles.labels} pointerEvents="none">
    {catalogBand && <Text numberOfLines={1} pointerEvents="none"
      style={[styles.tag, { color: p.accent, backgroundColor: p.accent + "14", borderColor: p.accent + "33" }]}>
      Everyday 1000 · {catalogBand}
    </Text>}
    {term.labels?.map(label => <Text key={label} numberOfLines={1} pointerEvents="none"
      style={[styles.tag, { color: p.muted, backgroundColor: p.mutedSurface }]}>{label}</Text>)}
  </View>;
  const fixedActions = reduced && swiped;
  const rowUnavailable = Boolean(swiped);
  return (
    <Animated.View
      style={styles.row}>
      <Animated.View pointerEvents={swiped === "favorite" && !reduced ? "auto" : "none"}
        style={[styles.swipe, { left: 0, backgroundColor: p.warning }, favoriteStyle]}>
        <Pressable accessibilityRole="button" accessibilityLabel={favoriteLabel}
          accessibilityElementsHidden={swiped !== "favorite" || reduced} aria-hidden={swiped !== "favorite" || reduced}
          tabIndex={swiped === "favorite" && !reduced ? 0 : -1}
          style={styles.swipeButton} onPress={() => { settle(null); void onFavorite(term); }}>
          <Star size={20} color={p.onAccent} fill={term.favorite ? p.onAccent : "none"} />
        </Pressable>
      </Animated.View>
      <Animated.View pointerEvents={swiped === "delete" && !reduced ? "auto" : "none"}
        style={[styles.swipe, { right: 0, backgroundColor: p.danger }, deleteStyle]}>
        <Pressable accessibilityRole="button" accessibilityLabel={deleteLabel}
          accessibilityElementsHidden={swiped !== "delete" || reduced} aria-hidden={swiped !== "delete" || reduced}
          tabIndex={swiped === "delete" && !reduced ? 0 : -1}
          style={styles.swipeButton} onPress={() => { settle(null); onDelete(term); }}>
          <Trash2 size={20} color={p.onAccent} />
        </Pressable>
      </Animated.View>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <Animated.View style={rowStyle}>
          <Card variant="raised" style={[styles.card, wide && styles.cardWide, linkFocused && { borderColor: p.focus }]}>
            <Link href={{ pathname: "/term/[id]", params: { id: term._id } }} asChild onPress={event => {
              if (!swiped && !recentlySwiped()) return;
              event.preventDefault();
              if (!recentlySwiped()) settle(null);
            }}>
              <TermLinkTarget accessibilityRole="link" accessibilityLabel={term.term}
                accessibilityLanguage={term.language} {...Platform.OS === "web" && { lang: term.language }}
                onFocus={() => setLinkFocused(true)} onBlur={() => setLinkFocused(false)}
                style={StyleSheet.absoluteFill} />
            </Link>
            {FEATURES.TTS_ENABLED && <PronunciationButton key={term.term} circle text={term.term}
              language={term.language} label={`Hear ${term.term}`} disabled={rowUnavailable} />}
            <View style={styles.content} pointerEvents="box-none">
              <View style={styles.titleRow} pointerEvents="none">
                {term.favorite && <Animated.View entering={rowEntry} exiting={rowExit} accessibilityRole="image" accessibilityLabel="Favorite">
                  <Star size={14} color={p.warning} fill={p.warning} />
                </Animated.View>}
                <Text accessibilityRole="header" aria-level={3} accessibilityLanguage={term.language} {...Platform.OS === "web" && { lang: term.language }}
                  style={[styles.title, wide && styles.titleWide, { color: p.text }]}>{term.term}</Text>
                {/* Phone rows have no room for tags; the word's page lists its labels. */}
                {wide && labels}
              </View>
              <Text pointerEvents="none" style={[styles.meaning, wide && styles.meaningWide, { color: p.muted }]}>
                {term.meanings[0]?.translation || "No translation"}
                {term.meanings.length > 1 && <Text style={{ fontSize: 12, color: p.accent }}>{`  +${term.meanings.length - 1} more`}</Text>}
              </Text>
            </View>
            <View style={[styles.actions, wide && styles.actionsWide]} pointerEvents="box-none">
              {wide && <View style={styles.status} pointerEvents="none" aria-hidden>
                <Label color={term.status === 1 ? p.onWarningSoft : termStatusColor(term.status, p)} style={styles.statusLabel}>{TERM_STATUSES[term.status]}</Label>
                <Label color={p.muted} style={styles.reviews}>{formatReviewCount(term.reviewCount)}</Label>
              </View>}
              <View pointerEvents="none"><LevelProgressRing status={term.status} reviewCount={term.reviewCount} /></View>
            </View>
          </Card>
        </Animated.View>
      </GestureDetector>
      {fixedActions && (
        <View style={[styles.reducedActions, { backgroundColor: p.card, borderColor: p.border }]}>
          <Pressable accessibilityRole="button" style={styles.reducedButton} onPress={() => {
            settle(null);
            if (fixedActions === "favorite") void onFavorite(term);
            else onDelete(term);
          }}><Label>{fixedActions === "favorite" ? favoriteLabel : deleteLabel}</Label></Pressable>
          <Pressable accessibilityRole="button" style={styles.reducedButton} onPress={() => settle(null)}><Label>Cancel</Label></Pressable>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { width: "100%", borderRadius: 12 },
  card: { flexDirection: "row", alignItems: "center", padding: 12, gap: 12, borderRadius: 12 },
  cardWide: { paddingHorizontal: 16 },
  content: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { flexShrink: 1, fontFamily: "Inter-SemiBold", fontSize: 16, lineHeight: 24 },
  titleWide: { fontSize: 16, lineHeight: 22 },
  meaning: { fontFamily: "Inter-Regular", fontSize: 14, lineHeight: 20 },
  meaningWide: { fontSize: 14, lineHeight: 20 },
  // Tags share the word's line and give way first, so a long phrase keeps its room.
  labels: { flexDirection: "row", alignItems: "center", gap: 4, marginLeft: 4, flexShrink: 100, minWidth: 0, overflow: "hidden" },
  tag: { flexShrink: 1, minWidth: 0, fontFamily: "Inter-SemiBold", fontSize: 11, lineHeight: 16, maxWidth: "100%",
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: "transparent" },
  actions: { flexDirection: "row", alignItems: "center", gap: 4 },
  actionsWide: { gap: 12 },
  status: { alignItems: "flex-end" },
  statusLabel: { fontFamily: "Inter-SemiBold", fontSize: 12, lineHeight: 16 },
  reviews: { fontSize: 11, lineHeight: 14 },
  swipe: { position: "absolute", top: 0, bottom: 0, width: SWIPE_DISTANCE, borderRadius: 12,
    alignItems: "center", justifyContent: "center" },
  swipeButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  reducedActions: { flexDirection: "row", justifyContent: "space-between", borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  reducedButton: { minHeight: 44, justifyContent: "center" },
});
