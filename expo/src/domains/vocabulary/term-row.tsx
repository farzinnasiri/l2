import { useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Link } from "expo-router";
import { Star, Trash2 } from "lucide-react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { cancelAnimation, FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import type { Doc } from "@backend/_generated/dataModel";
import { FEATURES } from "@l2/constants/features";
import { everydayBand } from "@l2/domains/vocabulary/everyday-journey";
import { normalizeTermLabel, normalizeTermLabels, termHasLabel } from "@l2/domains/vocabulary/labels";
import { Card, Label, useColors } from "@/components/ui";
import { motionTiming } from "@/theme/motion";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { LevelProgressRing, TERM_STATUSES, formatReviewCount, termStatusColor } from "./level-progress-ring";
import { PronunciationButton } from "./pronunciation-button";
import { CoachButton, TERM_COACH_PROMPTS } from "./vocabulary-controls";

const SWIPE_DISTANCE = 80;
const SWIPE_COMMIT = 60;
const SWIPE_TAP_GUARD = 50;
const TermLinkTarget = Platform.OS === "web" ? View : Pressable;
const rowLayout = LinearTransition.duration(motionTiming("ui").duration).easing(motionTiming("ui").easing);
const rowEntry = FadeIn.duration(motionTiming("fast").duration).easing(motionTiming("fast").easing);
const rowExit = FadeOut.duration(motionTiming("press").duration).easing(motionTiming("press").easing);

export function TermRow({ term, wide, animate, onFavorite, onLabels, onDelete, onError }: {
  term: Doc<"terms">;
  wide: boolean;
  animate: boolean;
  onFavorite: (term: Doc<"terms">) => Promise<void>;
  onLabels: (term: Doc<"terms">, labels: string[]) => Promise<boolean>;
  onDelete: (term: Doc<"terms">) => void;
  onError: (message: string) => void;
}) {
  const p = useColors();
  const play = useInteractionSound();
  const reduced = useReducedMotion();
  const [swiped, setSwiped] = useState<"favorite" | "delete" | null>(null);
  const [labelDraft, setLabelDraft] = useState("");
  const [labelFocused, setLabelFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [linkFocused, setLinkFocused] = useState(false);
  const writing = useRef(false);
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

  function settle(next: typeof swiped) {
    setSwiped(next);
    const destination = next === "favorite" ? SWIPE_DISTANCE : next === "delete" ? -SWIPE_DISTANCE : 0;
    offset.set(reduced ? destination : withSpring(destination, { duration: 250, dampingRatio: 0.9 }));
  }

  function finishSwipe(canceled: boolean, translation: number) {
    lastSwipe.current = Date.now();
    const next = canceled ? swiped : translation > SWIPE_COMMIT ? "favorite" : translation < -SWIPE_COMMIT ? "delete" : null;
    if (next && !canceled) play("interaction.subtle");
    settle(next);
    dragging.set(false);
  }

  const pan = usePanGesture({
    enabled: !labelFocused && !saving, activeOffsetX: [-12, 12], failOffsetY: [-10, 10], maxPointers: 1,
    onActivate: () => {
      "worklet";
      cancelAnimation(offset);
      swipeOrigin.set(offset.get());
      dragging.set(true);
    },
    onUpdate: ({ translationX }) => {
      "worklet";
      offset.set(Math.max(-SWIPE_DISTANCE, Math.min(SWIPE_DISTANCE, swipeOrigin.get() + translationX)));
    },
    onDeactivate: ({ canceled, translationX }) => {
      "worklet";
      scheduleOnRN(finishSwipe, !!canceled, translationX);
    },
  });

  async function addLabel() {
    if (writing.current || !labelDraft.trim()) return;
    const value = normalizeTermLabel(labelDraft);
    if (!value) {
      onError("Use a shorter label.");
      return;
    }
    const labels = normalizeTermLabels([...(term.labels ?? []), value]);
    if (!termHasLabel(labels, value)) {
      onError("This Term has reached its label limit. Edit it to replace a label.");
      return;
    }
    writing.current = true;
    setSaving(true);
    try {
      if (await onLabels(term, labels)) setLabelDraft("");
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  const favoriteLabel = term.favorite ? `Remove ${term.term} from favorites` : `Add ${term.term} to favorites`;
  const deleteLabel = term.catalogTrack === "everyday_1000" ? `Remove ${term.term} from Library` : `Delete ${term.term}`;
  const catalogBand = term.catalogTrack === "everyday_1000" && term.catalogPriority
    ? everydayBand(term.catalogPriority).label : null;
  const showCoach = FEATURES.CONVERSATION_FOCUS_ENABLED && FEATURES.OMNIPRESENT_COACH_AI_ENABLED;
  const fixedActions = reduced && swiped;
  const rowUnavailable = Boolean(swiped);
  return (
    <Animated.View layout={reduced ? undefined : rowLayout} entering={animate ? rowEntry : undefined} exiting={rowExit}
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
              </View>
              <Text pointerEvents="none" style={[styles.meaning, wide && styles.meaningWide, { color: p.muted }]}>
                {term.meanings[0]?.translation || "No translation"}
                {term.meanings.length > 1 && <Text style={{ fontSize: 12, color: p.accent }}>{`  +${term.meanings.length - 1} more`}</Text>}
              </Text>
              <View style={styles.labels} pointerEvents="box-none">
                {catalogBand && <Text numberOfLines={1} pointerEvents="none"
                  style={[styles.tag, { color: p.accent, backgroundColor: p.accent + "14", borderColor: p.accent + "33" }]}>
                  Everyday 1000 · {catalogBand}
                </Text>}
                {term.labels?.map(label => <Text key={label} numberOfLines={1} pointerEvents="none"
                  style={[styles.tag, { color: p.muted, backgroundColor: p.mutedSurface }]}>{label}</Text>)}
                <TextInput accessibilityLabel={`Add a label to ${term.term}`} placeholder="+ Label"
                  placeholderTextColor={p.muted} returnKeyType="done" value={labelDraft} onChangeText={setLabelDraft}
                  onFocus={() => setLabelFocused(true)} onBlur={() => setLabelFocused(false)} onSubmitEditing={() => void addLabel()}
                  editable={!saving && !rowUnavailable} enterKeyHint="done"
                  style={[styles.labelField, { color: p.muted, borderColor: labelFocused ? p.focus : "transparent", backgroundColor: labelFocused ? p.background : "transparent" }]} />
              </View>
            </View>
            <View style={[styles.actions, wide && styles.actionsWide]} pointerEvents="box-none">
              {showCoach && (
                <CoachButton learningProfileId={term.learningProfileId} surface={{ kind: "term", termId: term._id }}
                  contextLabel={term.term} prompt={{ ...TERM_COACH_PROMPTS[2], message: "Help me use this term naturally." }}
                  prompts={TERM_COACH_PROMPTS} placeholder="Ask about this term…" label={`Talk with L2 about ${term.term}`}
                  disabled={rowUnavailable} canOpen={() => !recentlySwiped()} compact sendOnOpen />
              )}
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
  titleWide: { fontSize: 18, lineHeight: 28 },
  meaning: { fontFamily: "Inter-Regular", fontSize: 14, lineHeight: 20 },
  meaningWide: { fontSize: 16, lineHeight: 24 },
  labels: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4, marginTop: 6 },
  tag: { fontFamily: "Inter-SemiBold", fontSize: 11, lineHeight: 16, maxWidth: "100%",
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: "transparent" },
  labelField: { width: 80, maxWidth: "100%", minHeight: 24, borderRadius: 12, borderWidth: 1,
    fontFamily: "Inter-Regular", fontSize: 11, paddingVertical: 2, paddingHorizontal: 8 },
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
