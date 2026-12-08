import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "convex/react";
import { AlignLeft, ArrowLeft, Bookmark, BookmarkCheck, Check, ChevronLeft, ChevronRight, ExternalLink, FileText, Headphones, Languages, LayoutList, MessageCircle } from "lucide-react-native";
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, FadeOut, ReduceMotion, useReducedMotion } from "react-native-reanimated";
import { api } from "@backend/_generated/api";
import type { Doc, Id } from "@backend/_generated/dataModel";
import { readingFromDoc } from "@/domains/reading/projections";
import type { Reading, ReadingMode } from "@shared/reading/model";
import { READING_CONFIG } from "@shared/reading/config";
import { Button, Card, Label, Screen, useColors } from "@/components/ui";
import { useL2 } from "@/shell/l2-provider";
import { localValue } from "@/platform/storage/local-value";
import { readingMinutes } from "./reader-model";
import { readingPassages, resumeSentenceIndex, sentenceProgress } from "./reading-position";
import { ReadingNarrationControls, useReadingNarration } from "./reading-narration";
import { ReadingCompanion, type ReadingDiscussion } from "./reading-coach";
import { ReadingLabArticle } from "@/domains/coaching/reading-lab";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { uiLayout } from "@/theme/layout";
import { motionTiming } from "@/theme/motion";
import { breakpoints } from "@/theme/tokens";
import { ReadingIcon, ReadingProgress } from "./reading-tile";
import { ReadingText } from "./reading-text";
import { goBack, readingsHref } from '@/shell/navigation';

type Selection = { text: string; context: string };

type ProfileId = Id<"learningProfiles">;

export function ReadingScreen() {
  const { id, kind, activity } = useLocalSearchParams<{ id: string; kind?: string; activity?: string }>();
  const { user, loading, learningProfileId } = useL2();
  return (
    <>
      {loading ? <Screen><ActivityIndicator /></Screen>
        : !id || !user || !learningProfileId ? <ReadingUnavailable />
        : kind === "lab"
        ? <LabDetail key={`${learningProfileId}:${id}`} id={id as Id<"readingLabPieces">} learningProfileId={learningProfileId} />
        : <ReadingDetail key={`${learningProfileId}:${id}`} id={id as Id<"digestItems">} learningProfileId={learningProfileId} activityId={activity as Id<"masteryMissions"> | undefined} />}
    </>
  );
}

function useReaderFocus(back: { current: ComponentRef<typeof View> | null }) {
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== "web") return;
    const active = document.activeElement;
    const frame = requestAnimationFrame(() => back.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      requestAnimationFrame(() => {
        if (active instanceof HTMLElement && active !== document.body && active.isConnected && document.activeElement === document.body) {
          active.focus({ preventScroll: true });
        }
      });
    };
  }, [back]));
}

function followSentence(
  scroll: ComponentRef<typeof ScrollView> | null, block: ComponentRef<typeof View>,
  sentenceTop: number, scrollOffset: number, height: number, topInset: number, animated: boolean,
) {
  const content = scroll?.getInnerViewRef();
  if (!scroll || !content) return;
  function moveIfNeeded(y: number, visibleTop: number, visibleHeight: number) {
    if (y < visibleTop + topInset || y + 44 > visibleTop + visibleHeight) {
      scroll?.scrollTo({ y: Math.max(0, y - topInset), animated });
    }
  }
  const viewport = scroll.getNativeScrollRef();
  if (Platform.OS === "web" && block instanceof HTMLElement && viewport instanceof HTMLElement) {
    const y = block.getBoundingClientRect().top + sentenceTop - viewport.getBoundingClientRect().top + viewport.scrollTop;
    moveIfNeeded(y, viewport.scrollTop, viewport.clientHeight);
  } else if (height > 0) {
    block.measureLayout(content, (_x, blockTop) => moveIfNeeded(blockTop + sentenceTop, scrollOffset, height));
  }
}

function ReadingUnavailable() {
  const router = useRouter();
  return <Screen title="Reading unavailable">
    <Button label="Close Reading" onPress={() => {
      goBack(readingsHref);
    }} />
  </Screen>;
}

function ReadingDetail({ id, learningProfileId, activityId }: {
  id: Id<"digestItems">; learningProfileId: ProfileId; activityId?: Id<"masteryMissions">;
}) {
  const doc = useQuery(api.domains.reading.interface.get, { id, learningProfileId });
  if (doc === undefined) return <Screen><ActivityIndicator /></Screen>;
  if (!doc || doc.isDeleted) return <ReadingUnavailable />;
  return <ReadingReader reading={readingFromDoc(doc)} id={id} learningProfileId={learningProfileId} activityId={activityId} />;
}

function ReadingReader({ reading, id, learningProfileId, activityId }: {
  reading: Reading; id: Id<"digestItems">; learningProfileId: ProfileId; activityId?: Id<"masteryMissions">;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const router = useRouter();
  const { profile } = useL2();
  const { width, height } = useWindowDimensions();
  const wide = width >= breakpoints.wide;
  const compactWeb = Platform.OS === "web" && !wide;
  const sideArrows = width >= 768;
  const reduced = useReducedMotion();
  const updateProgress = useMutation(api.domains.reading.interface.updateProgress);
  const bookmark = useMutation(api.domains.reading.interface.toggleBookmark);
  const modeKey = `l2:reading:mode:${id}`;
  const [mode, setMode] = useState<ReadingMode>(() => {
    try {
      const stored = localValue.get(modeKey);
      if (stored === "sentence" || stored === "article" || stored === "paragraph") return stored;
    } catch {}
    return READING_CONFIG.defaultReadingMode;
  });
  const [phase, setPhase] = useState<"start" | "preview" | "reading" | "end">("start");
  const [previewComplete, setPreviewComplete] = useState(false);
  const [translated, setTranslated] = useState(false);
  const [discussion, setDiscussion] = useState<ReadingDiscussion>();
  const [companionOpen, setCompanionOpen] = useState(false);
  const [glossOpen, setGlossOpen] = useState(false);
  const [direction, setDirection] = useState(1);
  const scrollOffset = useRef(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollHeight = useRef(0);
  const stickyHeight = useRef(0);
  const dialog = useRef<ComponentRef<typeof View>>(null);
  const back = useRef<ComponentRef<typeof View>>(null);
  const { paragraphs } = reading;
  const { sentences, paragraphStarts, paragraphForSentence } = useMemo(() => readingPassages(paragraphs), [paragraphs]);
  const [position, setPosition] = useState(() => reading.status === "in_progress"
    ? resumeSentenceIndex(reading.currentSentenceIndex, reading.readProgress, sentences.length, paragraphStarts) : 0);
  const [progressError, setProgressError] = useState(false);
  const lastCheckpoint = useRef(reading.status === "in_progress" && position === reading.currentSentenceIndex ? position : null);
  const { busy, error, run } = useReaderAction();
  const paragraphIndex = paragraphForSentence[position] ?? 0;
  const done = reading.status === "complete";
  const sources = reading.sources?.filter(source => /^https?:\/\//i.test(source.url)) ?? [];
  const previous = mode === "sentence" ? position - 1 : paragraphStarts[paragraphIndex - 1];
  const next = mode === "sentence" ? position + 1 : paragraphStarts[paragraphIndex + 1];
  const count = mode === "sentence" ? `${position + 1} / ${sentences.length}` : `${paragraphIndex + 1} / ${paragraphs.length}`;
  const progress = phase === "end" ? 100 : phase === "reading" ? (done ? 100 : reading.readProgress) : 0;

  async function checkpoint(index: number, finish = false) {
    if (done || (!finish && lastCheckpoint.current === index)) return;
    lastCheckpoint.current = finish ? null : index;
    try {
      await updateProgress({
        id, learningActivityId: activityId,
        progress: finish ? 100 : sentenceProgress(index, sentences.length),
        currentSentenceIndex: finish ? 0 : index,
      });
      setProgressError(false);
    } catch (error) {
      if (lastCheckpoint.current === index) lastCheckpoint.current = null;
      throw error;
    }
  }

  const narration = useReadingNarration({
    sentences,
    previewPosition: phase === "start" ? position : undefined,
    language: profile?.learningLanguage ?? "it",
    translations: phase === "reading" && translated,
    onPosition: phase === "reading" ? (index) => {
      setPosition(index);
      void checkpoint(index).catch(() => { play("notification.warning"); setProgressError(true); });
    } : undefined,
    onComplete: phase === "preview" ? () => setPreviewComplete(true) : undefined,
  });
  const stopNarration = narration.stop;
  const close = useCallback(() => {
    stopNarration();
    goBack(readingsHref);
  }, [router, stopNarration]);

  useReaderFocus(back);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== "web" || glossOpen || companionOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "Tab" && dialog.current instanceof HTMLElement) {
        const root = dialog.current;
        const stops = [...root.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select, [tabindex]')]
          .filter(node => node.tabIndex >= 0 && !node.matches(':disabled, [aria-disabled="true"]')
            && !node.closest('[aria-hidden="true"], [inert]') && node.getClientRects().length > 0);
        const first = stops[0];
        const last = stops.at(-1);
        const focused = document.activeElement;
        if (first && last && (!root.contains(focused) || (event.shiftKey ? focused === first : focused === last))) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close, companionOpen, glossOpen]));

  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [mode, phase]);

  function startReading() {
    narration.stop();
    void run(async () => {
      await checkpoint(position);
      setPhase("reading");
    }, "Could not open the Reading. Try again.");
  }

  function changeMode(nextMode: ReadingMode) {
    setMode(nextMode);
    try { localValue.set(modeKey, nextMode); } catch {}
  }

  function listenFirst() {
    narration.stop();
    setPreviewComplete(false);
    setPhase("preview");
  }

  function move(index: number, direction: number) {
    narration.stop();
    if (index === undefined || index >= sentences.length) {
      void run(async () => {
        await checkpoint(0, true);
        setPhase("end");
        if (!done) play("hero.complete");
      }, "Could not mark this Reading complete. Try again.");
      return;
    }
    void run(async () => {
      await checkpoint(index);
      setDirection(direction);
      setPosition(index);
      scroll.current?.scrollTo({ y: 0, animated: false });
    }, "Could not save your place. Try again.");
  }

  function discuss(selection?: Selection, completed = false) {
    narration.stop();
    setDiscussion({ selection, completed });
  }

  function follow(element: ComponentRef<typeof View>, sentenceTop = 0) {
    followSentence(scroll.current, element, sentenceTop, scrollOffset.current, scrollHeight.current, stickyHeight.current + 12, !reduced);
  }

  const toolbar = (
    <View style={[readerStyles.controls, compactWeb && readerStyles.unwrappedControls,
      { backgroundColor: colors.card, borderColor: colors.border }]} pointerEvents="auto">
      <>
        <ReadingNarrationControls narration={narration} sentences={sentences} position={position} label={mode} disabled={busy}
          stableLayout={compactWeb} />
        <ReadingIcon label="Listen without text" Icon={Headphones} size={20} disabled={busy} onPress={listenFirst} />
      </>
      <ReadingIcon label="Show translation" Icon={Languages} size={20} selected={translated}
        onPress={() => { play("interaction.toggle"); setTranslated(!translated); }} />
      {sideArrows && mode !== "article" && <Label variant="caption" style={readerStyles.wideCount}>{count}</Label>}
    </View>
  );
  const modeActions = compactWeb ? <ScrollView horizontal showsHorizontalScrollIndicator={false}
    style={readerStyles.toolbar} contentContainerStyle={readerStyles.toolbarContent}>{toolbar}</ScrollView> : toolbar;

  const arrows = (side: "previous" | "next") => (
    <View style={[readerStyles.arrow, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <ReadingIcon label={side === "previous" ? `Previous ${mode}` : next === undefined || next >= sentences.length ? "Mark as Complete" : `Next ${mode}`}
        Icon={side === "previous" ? ChevronLeft : ChevronRight} size={24}
        disabled={busy || (side === "previous" && (previous === undefined || previous < 0))}
        onPress={() => move(side === "previous" ? previous : next, side === "previous" ? -1 : 1)} />
    </View>
  );
  const readingText = (
    <ReadingText key={mode} paragraphs={mode === "article" ? paragraphs : paragraphs[paragraphIndex] ? [paragraphs[paragraphIndex]] : []}
      sentence={mode === "sentence" ? sentences[position] : undefined}
      startIndex={mode === "article" ? 0 : mode === "sentence" ? position : paragraphStarts[paragraphIndex] ?? 0}
      activeIndex={narration.playback?.cursor.index}
      onPlay={!busy ? narration.playFrom : undefined}
      onFollow={mode === "article" ? follow : undefined}
      translated={translated} variant={mode}
      onSelect={narration.stop} onGlossChange={setGlossOpen}
      learningProfileId={learningProfileId}
      onDiscuss={discuss} />
  );

  return (
    <View ref={dialog} accessibilityRole={Platform.OS === "web" ? "dialog" : undefined} aria-modal={Platform.OS === "web" || undefined}
      accessibilityLabel={reading.title} style={[readerStyles.fill, { backgroundColor: colors.background }]}>
      <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, backgroundColor: colors.background, borderColor: colors.border }}>
        <View style={readerStyles.readerHeader}>
          <View style={readerStyles.headerBar}>
            <Pressable ref={back} accessibilityRole="button" accessibilityLabel={`Close ${reading.title}`} style={readerStyles.back} onPress={close}>
              <ArrowLeft size={20} color={colors.muted} />
              <Text numberOfLines={1} style={[readerStyles.headerTitle, { color: colors.muted }]}>{reading.title}</Text>
            </Pressable>
            <ReadingIcon label="Discuss this reading with L2" Icon={MessageCircle} size={20} disabled={busy} onPress={() => discuss()} />
            <ReadingIcon label={reading.isBookmarked ? "Bookmarked" : "Bookmark this reading"}
              Icon={reading.isBookmarked ? BookmarkCheck : Bookmark} size={20} tone="warning" selected={reading.isBookmarked}
              disabled={busy} onPress={() => void run(() => bookmark({ id }), "Could not update bookmark. Try again.")} />
          </View>
          <View style={readerStyles.progressTrack}><ReadingProgress progress={progress} thickness={4} /></View>
          <Label variant="caption" style={readerStyles.progressText}>
            {phase === "preview" ? "Listening preview · progress paused" : `${progress}% complete`}
          </Label>
          {phase !== "preview" && <View style={[readerStyles.controls, readerStyles.modes, { borderColor: colors.border, backgroundColor: colors.card }]}>
            {readerModes.map(({ value, label, Icon }) => (
              <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === mode }} disabled={busy}
                onPress={() => changeMode(value)} style={({ pressed }) => [readerStyles.mode,
                  value === mode && { backgroundColor: colors.accent }, { opacity: pressed ? 0.75 : 1 }]}>
                <Icon size={16} color={value === mode ? colors.onAccent : colors.muted} />
                <Label color={value === mode ? colors.onAccent : colors.muted} style={readerStyles.modeText}>{label}</Label>
              </Pressable>
            ))}
          </View>}
        </View>
      </View>
      <ScrollView ref={scroll} style={readerStyles.fill} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        onLayout={({ nativeEvent }) => { scrollHeight.current = nativeEvent.layout.height; }}
        onScroll={({ nativeEvent }) => { scrollOffset.current = nativeEvent.contentOffset.y; }} scrollEventThrottle={80}
        stickyHeaderIndices={phase === "reading" && mode === "article" ? [0] : undefined}>
        {phase === "reading" && mode === "article" && <View pointerEvents="box-none" style={readerStyles.sticky}
          onLayout={({ nativeEvent }) => { stickyHeight.current = nativeEvent.layout.height; }}>{modeActions}</View>}
        <View style={readerStyles.body}>
          {error ? <View accessibilityLiveRegion="polite"><Label color={colors.danger}>{error}</Label></View> : null}
          {progressError && <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
            <Label color={colors.danger}>Could not save your place.</Label>
            <Button label="Retry saving your place" variant="secondary" disabled={busy}
              onPress={() => void run(() => checkpoint(position), "Could not save your place. Try again.")} />
          </View>}
          {sentences.length === 0 ? <Label variant="muted">This Reading has no text available.</Label> : (
            <>
              {phase === "start" && <Animated.View key="start" entering={reduced ? readerFade : readerEnter} exiting={readerExit}
                style={[readerStyles.centerStage, { minHeight: height * 0.5 }]}>
                <Card variant="raised" style={[readerStyles.centerCard, readerStyles.orientation]}>
                  <Label variant="title" style={readerStyles.startTitle}>{reading.title}</Label>
                  {!!reading.hook && <Label variant="muted" style={[readerStyles.centered, readerStyles.hook]}>💡 {reading.hook}</Label>}
                  <Label variant="muted" style={[readerStyles.centered, readerStyles.readTime]}>
                    {readingMinutes(reading.estimatedReadTime)} min read    •    {
                      mode === "sentence" ? `${sentences.length} sentences` : mode === "paragraph" ? `${paragraphs.length} paragraph${paragraphs.length === 1 ? "" : "s"}` : "Full article"
                    }
                  </Label>
                  {sources.length > 0 && <Card variant="quiet" style={[readerStyles.sources, { backgroundColor: colors.accent + "06" }]}>
                    <Label variant="caption" style={readerStyles.sourceTitle}>Sources</Label>
                    {sources.map(source => (
                      <Pressable key={source.url} accessibilityRole="link" style={readerStyles.source}
                        onPress={() => void run(() => Linking.openURL(source.url), "Could not open the source.")}>
                        <ExternalLink size={14} color={colors.accent} style={readerStyles.sourceIcon} />
                        <Text numberOfLines={2} style={[readerStyles.sourceLink, readerStyles.fill, { color: colors.accent }]}>
                          {source.publisher ? `${source.publisher}: ` : ""}{source.title}
                        </Text>
                      </Pressable>
                    ))}
                  </Card>}
                  <View style={[readerStyles.startActions, wide && readerStyles.wideActions]}>
                    <Pill label="Start Reading" orientation primary disabled={busy} onPress={startReading} />
                    <>
                      <Label variant="muted">or</Label>
                      <Pill label="Listen first" orientation Icon={Headphones} disabled={busy} onPress={listenFirst} />
                    </>
                  </View>
                  <Label variant="caption" style={[readerStyles.centered, readerStyles.hint]}>
                    Listen without seeing the text, then reveal it to read. This preview won’t affect your progress.
                  </Label>
                </Card>
              </Animated.View>}
              {phase === "preview" && <Animated.View key="preview" entering={reduced ? readerFade : readerEnter} exiting={readerExit}
                style={[readerStyles.centerStage, { minHeight: height * 0.5 }]}>
                <Card variant="raised" style={readerStyles.centerCard}>
                  <View style={[readerStyles.previewIcon, { backgroundColor: colors.accentSoft }]}><Headphones size={24} color={colors.accent} /></View>
                  <Label variant="title" style={readerStyles.startTitle}>Listen before you read</Label>
                  <Label variant="muted" style={readerStyles.centered}>Follow the sound and overall meaning.</Label>
                  <ReadingNarrationControls narration={narration} sentences={sentences} position={0} label="listening preview" preview disabled={busy} />
                  <View accessibilityLiveRegion="polite">
                    <Label style={readerStyles.centered}>{previewComplete ? "You’ve heard the whole reading." : "The text will stay hidden while you listen."}</Label>
                  </View>
                  {narration.playback?.phase === "failed" && <Label color={colors.danger}>Could not play the audio. Tap Retry audio to try again.</Label>}
                  <Pill label="Show text" primary disabled={busy} onPress={startReading} />
                </Card>
              </Animated.View>}
              {phase === "reading" && (mode === "article" ? (
                <Animated.View key="article" entering={reduced ? readerFade : readerEnter} style={readerStyles.article}>
                  {readingText}
                  {narration.playback?.phase === "failed" && <Label color={colors.danger}>Could not play the audio. Tap Retry audio to try again.</Label>}
                  <Pill label="Mark as Complete" primary disabled={busy} onPress={() => move(sentences.length, 1)} />
                </Animated.View>
              ) : <View style={[readerStyles.centerStage, { minHeight: height * 0.5 }]}>
                {modeActions}
                {!compactWeb && narration.playback?.phase === "failed" && <Label color={colors.danger}>Could not play the audio. Tap Retry audio to try again.</Label>}
                <View style={readerStyles.passageRow}>
                  {sideArrows && arrows("previous")}
                  <Animated.View key={`${mode}:${mode === "sentence" ? position : paragraphIndex}`}
                    entering={compactWeb || reduced || narration.playback ? readerFade : direction < 0 ? readerFromLeft : readerFromRight}
                    style={readerStyles.passageCard}>
                    <Card variant="raised" style={readerStyles.passage}>{readingText}</Card>
                  </Animated.View>
                  {sideArrows && arrows("next")}
                </View>
                {!sideArrows && <View style={readerStyles.mobileNavigation}>
                  {arrows("previous")}
                  <Label variant="caption" style={readerStyles.count}>{count}</Label>
                  {arrows("next")}
                </View>}
              </View>)}
              {compactWeb && phase === "reading" && mode !== "article" && narration.playback?.phase === "failed" &&
                <Label color={colors.danger}>Could not play the audio. Tap Retry audio to try again.</Label>}
              {phase === "end" && <Animated.View key="end" entering={reduced ? readerFade : readerEnter}
                style={[readerStyles.centerStage, { minHeight: height * 0.5 }]}>
                <Card variant="raised" style={readerStyles.centerCard}>
                  <Check size={48} color={colors.success} />
                  <Label variant="title" style={readerStyles.startTitle}>Completed!</Label>
                  <Label variant="muted" style={readerStyles.centered}>Great job reading “{reading.title}”</Label>
                  <View style={[readerStyles.startActions, readerStyles.wideActions]}>
                    <Pill label="Discuss with L2" Icon={MessageCircle} primary onPress={() => discuss(undefined, true)} />
                    <Pill label="Done" primary={false} onPress={close} />
                  </View>
                </Card>
              </Animated.View>}
            </>
          )}
        </View>
      </ScrollView>
      <ReadingCompanion learningProfileId={learningProfileId} surface={{ kind: "reading", readingId: id }}
        request={discussion} suspended={glossOpen} onOpen={narration.stop} onOpenChange={setCompanionOpen} />
    </View>
  );
}

function Pill({ label, primary, orientation, disabled, Icon, onPress }: {
  label: string; primary?: boolean; orientation?: boolean; disabled?: boolean; Icon?: typeof Headphones; onPress: () => void;
}) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed }) => [readerStyles.action, orientation && readerStyles.orientationAction,
      orientation && primary && readerStyles.orientationPrimary,
      orientation && !primary && readerStyles.softShadow, {
      backgroundColor: primary ? colors.accent : colors.background, borderColor: primary ? colors.accent : colors.border,
      opacity: disabled ? 0.5 : pressed ? 0.78 : 1,
    }]}>
    {Icon && <Icon size={16} color={primary ? colors.onAccent : colors.text} />}
    <Label color={primary ? colors.onAccent : colors.text} style={readerStyles.actionText}>{label}</Label>
  </Pressable>;
}

const readerModes = [
  { value: "sentence", label: "Sentence", Icon: LayoutList },
  { value: "paragraph", label: "Paragraph", Icon: AlignLeft },
  { value: "article", label: "Article", Icon: FileText },
] as const;
const timing = motionTiming("ui");
const readerFade = FadeIn.duration(timing.duration).easing(timing.easing);
const readerExit = FadeOut.duration(motionTiming("press").duration);
const readerEnter = FadeInDown.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.System);
const readerFromLeft = FadeInLeft.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.System);
const readerFromRight = FadeInRight.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.System);
if (Platform.OS !== "web") {
  readerEnter.withInitialValues({ transform: [{ translateY: 20 }] });
  readerFromLeft.withInitialValues({ transform: [{ translateX: -20 }] });
  readerFromRight.withInitialValues({ transform: [{ translateX: 20 }] });
}

const readerStyles = StyleSheet.create({
  fill: { flex: 1 },
  readerHeader: { alignSelf: "center", width: "100%", maxWidth: uiLayout.collectionWidth, paddingHorizontal: 16, paddingVertical: 12 },
  labReaderWidth: { maxWidth: 768 },
  headerBar: { flexDirection: "row", alignItems: "center", gap: 8 },
  back: { minHeight: 44, flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 },
  headerTitle: { flex: 1, fontFamily: "Inter-Medium", fontSize: 14, lineHeight: 20 },
  progressTrack: { marginTop: 24 },
  progressText: { textAlign: "right", marginTop: 4, fontSize: 12 },
  body: { width: "100%", maxWidth: uiLayout.collectionWidth, alignSelf: "center", paddingHorizontal: 16, paddingTop: 24, paddingBottom: 96, gap: 12 },
  centerStage: { alignItems: "center", justifyContent: "center", gap: 12 },
  centerCard: { width: "100%", maxWidth: 448, alignItems: "center", padding: 24, gap: 14 },
  orientation: { padding: 32, gap: 0 },
  controls: { alignSelf: "center", maxWidth: "100%", flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "center",
    borderWidth: 1, borderRadius: 26, padding: 3 },
  unwrappedControls: { flexWrap: "nowrap", maxWidth: undefined, flexShrink: 0 },
  toolbar: { width: "100%", flexGrow: 0 },
  toolbarContent: { flexGrow: 1, justifyContent: "center" },
  modes: { gap: 4, marginTop: 24, padding: 4, boxShadow: "0 1px 2px #0000001a" },
  mode: { minHeight: 32, borderRadius: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 12 },
  modeText: { fontFamily: "Inter-Medium", fontSize: 14, lineHeight: 20 },
  startTitle: { fontFamily: "Inter-Bold", fontSize: 24, lineHeight: 32, textAlign: "center" },
  centered: { textAlign: "center", fontSize: 14, lineHeight: 20 },
  hook: { marginTop: 8, marginBottom: 12 },
  readTime: { marginBottom: 24 },
  hint: { maxWidth: 384, marginTop: 16, fontSize: 12, lineHeight: 20 },
  sources: { alignSelf: "stretch", padding: 12, borderRadius: 12, gap: 8, marginBottom: 24 },
  sourceTitle: { fontSize: 12, lineHeight: 16, fontFamily: "Inter-SemiBold", textTransform: "uppercase", letterSpacing: 0.6 },
  source: { alignItems: "flex-start", flexDirection: "row", gap: 8 },
  sourceIcon: { marginTop: 2 },
  sourceLink: { fontFamily: "Inter-Regular", fontSize: 14, lineHeight: 20 },
  startActions: { alignItems: "center", justifyContent: "center", gap: 12 },
  wideActions: { flexDirection: "row", flexWrap: "wrap" },
  action: { minHeight: 44, flexDirection: "row", alignSelf: "center", alignItems: "center", justifyContent: "center", gap: 7, borderWidth: 1, borderRadius: 24, paddingHorizontal: 24 },
  orientationAction: { minHeight: 40, paddingHorizontal: 16 },
  orientationPrimary: { paddingHorizontal: 32 },
  softShadow: { boxShadow: "0 1px 2px #0000001a" },
  actionText: { fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20 },
  previewIcon: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  passageRow: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  passageCard: { flex: 1, minWidth: 0, maxWidth: 512 },
  passage: { padding: 24 },
  arrow: { borderWidth: 1, borderRadius: 24 },
  mobileNavigation: { width: "100%", maxWidth: 320, flexDirection: "row", alignItems: "center", marginTop: 8 },
  count: { flex: 1, textAlign: "center", fontFamily: "Inter-SemiBold", fontVariant: ["tabular-nums"] },
  wideCount: { minWidth: 60, textAlign: "center", fontVariant: ["tabular-nums"] },
  sticky: { width: "100%", maxWidth: uiLayout.collectionWidth, alignSelf: "center", alignItems: "flex-end", paddingHorizontal: 16, paddingTop: 8 },
  article: { gap: 28 },
});

function useReaderAction() {
  const pending = useRef(false);
  const play = useInteractionSound();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<unknown>, message: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      play("notification.warning");
      setError(message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}

function LabDetail({ id, learningProfileId }: { id: Id<"readingLabPieces">; learningProfileId: ProfileId }) {
  const session = useQuery(api.domains.reading.lab_interface.getSession, { id });
  if (session === undefined) return <Screen><ActivityIndicator /></Screen>;
  if (!session || session.learningProfileId !== learningProfileId || !session.paragraphs?.length || session.status !== "ready") {
    return <Screen title="Reading Lab"><Label variant="muted">This Reading is unavailable.</Label></Screen>;
  }
  return <LabReader session={session} learningProfileId={learningProfileId} />;
}

function LabReader({ session, learningProfileId }: { session: Doc<"readingLabPieces">; learningProfileId: ProfileId }) {
  const colors = useColors();
  const router = useRouter();
  const reduced = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [glossOpen, setGlossOpen] = useState(false);
  const [companionOpen, setCompanionOpen] = useState(false);
  const [discussion, setDiscussion] = useState<ReadingDiscussion>();
  const scrollOffset = useRef(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollHeight = useRef(0);
  const back = useRef<ComponentRef<typeof View>>(null);

  const close = useCallback(() => {
    goBack(readingsHref);
  }, [router]);

  useReaderFocus(back);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== "web" || glossOpen || companionOpen) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        close();
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [close, companionOpen, glossOpen]));

  function follow(element: ComponentRef<typeof View>, sentenceTop = 0) {
    followSentence(scroll.current, element, sentenceTop, scrollOffset.current, scrollHeight.current, 24, !reduced);
  }

  return (
    <View style={[readerStyles.fill, { backgroundColor: colors.background }]}>
      <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
        <View style={[readerStyles.readerHeader, readerStyles.labReaderWidth]}>
          <Pressable ref={back} accessibilityRole="button" style={readerStyles.back} onPress={close}>
            <ArrowLeft size={20} color={colors.muted} />
            <Label color={colors.muted} style={readerStyles.headerTitle}>Exit</Label>
          </Pressable>
        </View>
      </View>
      <ScrollView ref={scroll} style={readerStyles.fill} keyboardShouldPersistTaps="handled"
        onLayout={({ nativeEvent }) => { scrollHeight.current = nativeEvent.layout.height; }}
        onScroll={({ nativeEvent }) => { scrollOffset.current = nativeEvent.contentOffset.y; }} scrollEventThrottle={80}>
        <View style={[readerStyles.body, readerStyles.labReaderWidth]}>
          <ReadingLabArticle article={session} onExit={close} onFocusChange={setFocused} onGlossChange={setGlossOpen} onFollow={follow}
            onDiscuss={selection => setDiscussion({ selection })} />
        </View>
      </ScrollView>
      <ReadingCompanion learningProfileId={learningProfileId} surface={{ kind: "reading_lab", readingLabSessionId: session._id }}
        request={discussion} suspended={focused || glossOpen} onOpenChange={setCompanionOpen} />
    </View>
  );
}
