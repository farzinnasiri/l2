import type { Doc } from '@backend/_generated/dataModel';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { ChevronRight, Flag } from 'lucide-react-native';
import { createContext, useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type StyleProp, type ViewStyle, type TextInputProps } from 'react-native';
import Animated, { FadeIn, FadeInRight, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { motionTiming } from '@/theme/motion';
import { uiLayout } from '@/theme/layout';
import { Button, Card, Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import type { ProductionAssistanceSurface } from '@shared/coaching/production_assistance';
import { CoachComposer, type ComposerHandle, type ComposerTemplate, type DraftSelection } from './coach-composer';
import { LatestCoachTurn, coachLayout } from './coach-transcript';
import { CoachReplyActions, TurnBubble, useReplyTranslation } from './coach-message';
import { ProductionAssistance, type AssistanceUsed } from './production-assistance';
import { conversationLayout } from './conversation-layout';
import { openSentenceStart, withoutWordsAlreadyBefore } from './reply-draft';

import { desktopHomeLayout } from './home-layout';

export function StructuredPage({ children, resetOn, setup, footer }: { children: ReactNode; resetOn?: string; setup?: boolean; footer?: ReactNode }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { width } = useWindowDimensions();
  useLayoutEffect(() => {
    if (resetOn) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [resetOn]);
  return <View style={styles.fill}>
    <ScrollView ref={scroll} style={styles.fill}
      contentContainerStyle={[styles.column, setup && styles.setupLane, setup && (width >= 640 ? styles.setupLaneWide : styles.grow)]} keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      contentInsetAdjustmentBehavior="automatic">{children}</ScrollView>
    {!!footer && <View style={[styles.column, styles.setupLane, width >= 640 && styles.setupLaneWide]}>{footer}</View>}
  </View>;
}

const stageTiming = motionTiming('ui');
const stageEntrance = FadeIn.duration(stageTiming.duration).easing(stageTiming.easing).reduceMotion(ReduceMotion.System);
const stageForward = FadeInRight.duration(stageTiming.duration).easing(stageTiming.easing).reduceMotion(ReduceMotion.System);

export function SetupStage({ stage, children, actions }: {
  actions?: ReactNode;
  stage: string;
  children: ReactNode;
}) {
  const compact = useWindowDimensions().width < 640;
  const [previous, setPrevious] = useState({ stage, advanced: false });
  if (previous.stage !== stage) setPrevious({ stage, advanced: true });
  return <StructuredPage setup resetOn={stage} footer={actions}>
    <View style={styles.setup}>
      <Animated.View key={stage} entering={previous.advanced ? stageForward : stageEntrance}
        style={compact && styles.grow}>
        {compact ? <View style={[styles.setupPage, styles.grow]}>{children}</View>
          : <Card variant="raised" style={styles.setupContent}>{children}</Card>}
      </Animated.View>
    </View>
  </StructuredPage>;
}

export function SetupHeading({ children, centered }: { children: ReactNode; centered?: boolean }) {
  const colors = useColors();
  const heading = useRef<ComponentRef<typeof Text>>(null);
  useEffect(() => {
    const target = heading.current;
    if (!target) return;
    if (Platform.OS === 'web') {
      const element = target as unknown as HTMLElement;
      element.setAttribute('tabindex', '-1');
      element.focus({ preventScroll: true });
    } else AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
  }, []);
  return <Text ref={heading} accessibilityRole="header" aria-level={2}
    style={[styles.setupTitle, centered && styles.setupTitleCentered, { color: colors.text }]}>{children}</Text>;
}

export function StructuredInput(props: TextInputProps) {
  const colors = useColors();
  return <TextInput {...props} placeholderTextColor={colors.muted}
    style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }, props.style]} />;
}

export const supportOptions = [
  { id: 'simple', label: 'Simple', detail: 'More support' },
  { id: 'adaptive', label: 'Adaptive', detail: 'At your level' },
  { id: 'challenge', label: 'Challenge', detail: 'A bigger stretch' },
] as const;

export function StructuredError({ message }: { message: string | null }) {
  const colors = useColors();
  return message ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{message}</Text> : null;
}

export function SessionHeader({ title, detail, onOpen, openLabel, children, finish }: {
  title: string;
  detail?: string;
  onOpen?: () => void;
  openLabel?: string;
  children?: ReactNode;
  finish?: { label: string; disabled: boolean; busy?: boolean; emphasized?: boolean; onPress: () => void };
}) {
  const colors = useColors();
  const finishInk = finish?.emphasized ? colors.accent : colors.muted;
  const copy = <View style={styles.fill}>
    <Label numberOfLines={1} style={styles.sessionTitle}>{title}</Label>
    {!!detail && <Label variant="caption" numberOfLines={1}>{detail}</Label>}
  </View>;
  return <View style={[styles.sessionHeader, { borderBottomColor: colors.border }]}>
    {onOpen ? <Pressable accessibilityRole="button" accessibilityLabel={openLabel}
      onPress={onOpen} style={styles.context}>{copy}<ChevronRight color={colors.muted} size={16} /></Pressable> : copy}
    {children}
    {finish && <Pressable accessibilityRole="button" accessibilityLabel={finish.label}
      accessibilityState={{ disabled: finish.disabled, busy: finish.busy }} disabled={finish.disabled} onPress={finish.onPress}
      style={({ pressed }) => [styles.finish, { opacity: finish.disabled && !finish.busy ? 0.55 : pressed ? 0.7 : 1 }]}>
      {finish.busy ? <ActivityIndicator size="small" color={colors.accent} /> : <Flag size={15} color={finishInk} />}
      <Label style={styles.sessionTitle} color={finish.emphasized ? colors.accent : undefined}>Finish</Label>
    </Pressable>}
  </View>;
}

export function StructuredMessage({ mine, scene, speaker, content, translation, translationRequest, onTranslate, onExplain }: {
  mine: boolean;
  scene?: boolean;
  speaker?: string;
  content: string;
  translation?: string;
  translationRequest?: { always: boolean; request: number };
  onTranslate?: () => void;
  onExplain?: () => void;
}) {
  const translating = useReplyTranslation(content, translation ? [{ text: content, translation }] : undefined, onTranslate, translationRequest);
  if (mine) return <TurnBubble mine content={content} />;
  if (scene) return <Card variant="quiet" style={styles.sceneMessage}>
    <Label variant="caption">Scene</Label>
    <Label>{translation || content}</Label>
  </Card>;
  const actions = !!content.trim() && (!!translation || !!onTranslate || !!onExplain) && <CoachReplyActions key={content}
    text={content} translation={translation || onTranslate ? translating : undefined} onExplain={onExplain} speedControls={!!onTranslate} />;
  return <View style={styles.speaker}>
    {!!speaker && <Label variant="caption">{speaker}</Label>}
    <TurnBubble hideAvatar content={content} body={translating.body()}>{actions}</TurnBubble>
  </View>;
}

export type SessionComposerTools = {
  insert: (text: string, selection?: DraftSelection) => boolean;
  selection: () => DraftSelection;
  isFocused: () => boolean;
  replaceWithStart: (text: string) => boolean;
  replaceWithSentence: (text: string) => boolean;
  focus: () => void;
};

type DraftEdit = {
  text: string;
  range: DraftSelection;
  after: string;
  supplied: boolean;
  restoreSupport: () => void;
  previous?: DraftEdit;
};

type SessionComposerProps = {
  tools?: Ref<SessionComposerTools>;
  draft: string;
  setDraft: (value: string) => void;
  onSend: () => void;
  onDictatedDraft?: (value: string) => void;
  onDictatingChange?: (active: boolean) => void;
  onSuggestionUsed?: () => void;
  onHintRevealed?: () => void;
  disabled: boolean;
  waiting?: boolean;
  placeholder?: string;
  dockActions?: ReactNode;
  onBeforeDraftEdit?: () => () => void;
  composerOverlay?: ReactNode;
  assistance: {
    surface: ProductionAssistanceSurface;
    practice?: boolean;
    context?: string;
    contextKey?: string;
    targetLabel?: string;
    faceOverride?: ReactNode;
    externalPanel?: ReactNode;
    externalPanelOpen?: boolean;
    onOpenTool?: () => void;
    onAssistanceUsed?: (kind: AssistanceUsed) => void;
  };
};

export function SessionComposer({ draft, setDraft, onSend, disabled, waiting, assistance, placeholder,
  tools, dockActions, onBeforeDraftEdit, composerOverlay, onDictatedDraft, onDictatingChange, onSuggestionUsed, onHintRevealed }: SessionComposerProps) {
  const colors = useColors();
  const { learningProfileId, profile } = useL2();
  const compact = useWindowDimensions().width < 640;
  const scene = assistance.practice ?? assistance.surface === 'scene_description';
  const [composing, setComposing] = useState(false);
  const [dictating, setDictating] = useState(false);
  const dictatingRef = useRef(false);
  const [template, setTemplate] = useState<ComposerTemplate | null>(null);
  const composer = useRef<ComposerHandle>(null);
  const web = Platform.OS === 'web';
  const [undo, setUndo] = useState<DraftEdit>();
  const selection = () => composer.current?.selection() ?? { start: draft.length, end: draft.length };
  function edit(apply: () => string | false, { range = selection(), supplied = !draft.trim() } = {}) {
    const restoreSupport = onBeforeDraftEdit?.();
    const after = apply();
    if (after === false) return false;
    if (restoreSupport && draft !== after) {
      setUndo({ text: draft, range, after, supplied, restoreSupport, previous: undo?.after === draft ? undo : undefined });
    }
    return true;
  }
  function replaceDraft(next: string) {
    return edit(() => {
      if (!composer.current) return false;
      composer.current.replace(next);
      return next;
    }, { supplied: true });
  }
  useEffect(() => {
    if (undo && (undo.after !== draft || waiting)) setUndo(undefined);
  }, [draft, waiting, undo]);
  useImperativeHandle(tools, () => ({
    selection,
    isFocused: () => composer.current?.isFocused() ?? false,
    insert(text, range = selection()) {
      const phrase = withoutWordsAlreadyBefore(draft.slice(0, range.start), text);
      return edit(() => composer.current?.insertAfterCursor(phrase, { selection: range }) ?? false, { range });
    },
    replaceWithStart: text => replaceDraft(openSentenceStart(text)),
    replaceWithSentence: text => replaceDraft(text.trim()),
    focus: () => composer.current?.focus(),
  }));
  return <>
    {composerOverlay}
    <Animated.View layout={web ? coachLayout : undefined} accessibilityRole="group" accessibilityLabel="Production help"
      style={[web && [conversationLayout.productionSurface, { backgroundColor: colors.background, borderColor: colors.accent + '33' }],
        !!composerOverlay && styles.hidden]}>
      {learningProfileId ? <ProductionAssistance profileId={learningProfileId} {...assistance} value={draft}
        change={value => { if (value !== draft) onSuggestionUsed?.(); setDraft(value); }} disabled={disabled || dictating || composing || !!composerOverlay}
        generatedDraft={!!undo?.supplied && undo.after === draft} onReturnToDraft={() => composer.current?.focus()}
        waiting={waiting} template={template} onTemplateChange={setTemplate} leadingActions={dockActions} composerDictating={dictating}
        insert={(text, options) => {
          const inserted = composer.current?.insertAfterCursor(text, options) ?? false;
          if (inserted !== false) onSuggestionUsed?.();
          return inserted;
        }} replace={text => { onSuggestionUsed?.(); edit(() => { composer.current?.replace(text); return text; }); }} />
        : <View style={styles.dockTools}>{assistance.faceOverride}{dockActions}</View>}
      {undo && undo.after === draft && !waiting && <View style={styles.undoRow}>
        <Label variant="caption" accessibilityLiveRegion="polite">Draft updated</Label>
        <Pressable accessibilityRole="button" accessibilityLabel="Undo draft change" hitSlop={6} disabled={disabled || dictating || composing} onPress={() => {
          undo.restoreSupport();
          composer.current?.restore(undo.text, undo.range);
          setUndo(undo.previous);
        }}><Label color={colors.accent} style={styles.sessionTitle}>Undo</Label></Pressable>
      </View>}
      <CoachComposer ref={composer} value={draft} onChange={value => {
        if (dictatingRef.current) onDictatedDraft?.(value);
        setDraft(value);
      }} disabled={disabled} embedded stacked={compact && !scene} onComposingChange={scene ? setComposing : undefined}
        compactSurface={compact && scene} language={profile?.learningLanguage}
        onDictatingChange={value => { dictatingRef.current = value; setDictating(value); onDictatingChange?.(value); }}
        onHintRevealed={onHintRevealed} template={template} onTemplateChange={setTemplate} placeholder={placeholder ?? 'Your reply…'}
        onSend={() => { setTemplate(null); onSend(); }} />
    </Animated.View>
  </>;
}

type PlaceRow = (id: string, top: number, height: number) => void;
const ThreadRows = createContext<PlaceRow | null>(null);

export function ThreadRow({ id, pending, style, children }: { id: string; pending?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const place = useContext(ThreadRows);
  const [startedPending] = useState(pending);
  return <View onLayout={({ nativeEvent: { layout } }) => place?.(id, layout.y, layout.height)}>
    {startedPending && !pending
      ? <Animated.View entering={stageEntrance} style={style}>{children}</Animated.View>
      : <View style={style}>{children}</View>}
  </View>;
}

const FOLLOW_DISTANCE = 96;
const PINNED_DISTANCE = 8;
const REPLY_ANCHOR_GAP = 12;

export function StructuredThread({ children, header, controls, panel, reference, onReferencePassed,
  reviewDock, aside, underOverlayHeader, initiallyFollow = true, turn, latestReply, reviewRow, onSend, assistance, ...composer }: {
  children: ReactNode;
  header?: ReactNode;
  controls?: ReactNode;
  panel?: ReactNode;
  reference?: ReactNode;
  onReferencePassed?: (passed: boolean) => void;
  reviewDock?: ReactNode;
  aside?: ReactNode;
  underOverlayHeader?: boolean;
  initiallyFollow?: boolean;
  turn?: string;
  latestReply?: string;
  reviewRow?: string;
  onSend?: () => void;
  assistance?: SessionComposerProps['assistance'];
} & Omit<SessionComposerProps, 'onSend' | 'assistance'>) {
  const wide = useWindowDimensions().width >= 640;
  const reduced = useReducedMotion();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const following = useRef(initiallyFollow);
  const offset = useRef(0);
  const fromEnd = useRef(0);
  const viewport = useRef(0);
  const referenceBottom = useRef<number | undefined>(undefined);
  const replyAtOpen = useRef(latestReply);
  const reviewLayout = useRef<{ id: string; top: number; height: number } | null>(null);
  const anchoredReply = useRef<string | undefined>(undefined);
  const holding = useRef<number | null>(null);
  const settledTurn = useRef(turn);
  const [away, setAway] = useState(false);

  function toEnd(animated = false) {
    scroller.current?.scrollToEnd({ animated: animated && !reduced });
  }

  const placeRow = useRef<PlaceRow>(() => undefined);
  useLayoutEffect(() => {
    placeRow.current = (id, top, height) => {
      const review = id === reviewRow;
      if (review) reviewLayout.current = { id, top, height };
      if (!review && (id !== latestReply || id === replyAtOpen.current)) return;
      if (id === anchoredReply.current || !following.current || !viewport.current || height <= viewport.current) return;
      anchoredReply.current = id;
      following.current = false;
      holding.current = Math.max(0, top - REPLY_ANCHOR_GAP);
      setAway(true);
      scroller.current?.scrollTo({ y: holding.current, animated: !review && !reduced });
    };
  });
  const [place] = useState<PlaceRow>((): PlaceRow => (id, top, height) => placeRow.current(id, top, height));

  const covered = !!composer.composerOverlay;
  const beforeOverlay = useRef<{ y: number; following: boolean } | null>(null);
  useLayoutEffect(() => {
    if (covered) {
      beforeOverlay.current = { y: offset.current, following: following.current };
      return;
    }
    const saved = beforeOverlay.current;
    if (!saved) return;
    beforeOverlay.current = null;
    following.current = saved.following;
    const frame = requestAnimationFrame(() => {
      if (saved.following) scroller.current?.scrollToEnd({ animated: false });
      else scroller.current?.scrollTo({ y: saved.y, animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [covered]);

  function updateReference() {
    onReferencePassed?.(referenceBottom.current !== undefined && offset.current >= referenceBottom.current - 1);
  }

  function follow() {
    following.current = true;
    holding.current = null;
    setAway(false);
  }

  function latest() {
    follow();
    toEnd(true);
  }

  return <View style={[styles.fill, !!aside && styles.threadBeside, underOverlayHeader && (wide ? styles.threadHeadWide : styles.threadHeadCompact)]}>
    {aside && <ScrollView style={styles.aside} contentContainerStyle={styles.asideContent} showsVerticalScrollIndicator={false}>{aside}</ScrollView>}
    <View style={styles.fill}>
    {header}
    <View style={styles.fill}>
      <ThreadRows.Provider value={place}>
      <ScrollView ref={scroller} style={styles.fill} contentContainerStyle={[styles.column, styles.threadColumn]}
        keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        onContentSizeChange={() => {
          const newTurn = turn === undefined || turn !== settledTurn.current;
          settledTurn.current = turn;
          if (following.current && (newTurn || fromEnd.current <= PINNED_DISTANCE)) toEnd();
        }}
        onLayout={({ nativeEvent }) => {
          viewport.current = nativeEvent.layout.height;
          const review = reviewLayout.current;
          if (review && review.id === reviewRow) place(review.id, review.top, review.height);
          if (following.current) toEnd();
        }}
        onScrollBeginDrag={() => { holding.current = null; }}
        onScroll={({ nativeEvent }) => {
          const movement = nativeEvent.contentOffset.y - offset.current;
          offset.current = nativeEvent.contentOffset.y;
          fromEnd.current = nativeEvent.contentSize.height - nativeEvent.layoutMeasurement.height - offset.current;
          updateReference();
          if (holding.current !== null) {
            if (Math.abs(offset.current - holding.current) > 2) return;
            holding.current = null;
          }
          if (turn !== undefined && following.current && fromEnd.current >= FOLLOW_DISTANCE && movement >= -1) return;
          following.current = fromEnd.current < FOLLOW_DISTANCE;
          setAway(!following.current);
        }} scrollEventThrottle={16}>
        {!!reference && <View onLayout={({ nativeEvent: { layout } }) => {
          referenceBottom.current = layout.y + layout.height;
          updateReference();
        }}>{reference}</View>}
        {children}
      </ScrollView>
      </ThreadRows.Provider>
      {away && !reviewRow && <LatestCoachTurn unread={0} onPress={latest} />}
    </View>
    {!!(reviewDock || controls || onSend) && <View style={styles.reviewDock}>
      {controls}
      {panel}
      {reviewDock}
      {onSend && assistance && <SessionComposer {...composer} assistance={assistance} onSend={() => { follow(); onSend(); }} />}
    </View>}
    </View>
  </View>;
}

const ASIDE_MINIMUM_WINDOW = 1120;

export function useSessionAside() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= ASIDE_MINIMUM_WINDOW;
}

export type RoleplayTurnEvidence = Pick<Doc<'roleplayMessages'>, 'actualInput' | 'supportFlags'>;

export type RoleplayChannelProps = {
  session: Doc<'roleplaySessions'> & { greetingAudioUrl: string | null };
  messages: Doc<'roleplayMessages'>[];
  language: LanguageCode;
  underOverlayHeader?: boolean;
  canContinue: boolean;
  disabled: boolean;
  busy: boolean;
  sending: boolean;
  status: ReactNode;
  draft: string;
  setDraft: (value: string) => void;
  onStart: () => void;
  onEnd: () => Promise<boolean>;
  onSend: (content: string, evidence: RoleplayTurnEvidence) => boolean;
};

export const roleplayRepair = {
  it: { call: 'Può ripetere?', text: 'Non ho capito.' },
  de: { call: 'Können Sie das wiederholen?', text: 'Das habe ich nicht verstanden.' },
  es: { call: '¿Puede repetirlo?', text: 'No entendí.' },
  fr: { call: 'Vous pouvez répéter ?', text: 'Je n’ai pas compris.' },
} satisfies Record<LanguageCode, { call: string; text: string }>;

export function roleplayContact(session: RoleplayChannelProps['session']) {
  const { scenario } = session;
  const opener = scenario?.opener.speakerName;
  const contact = scenario?.characters.find(person => person.name === opener);
  return { name: opener || scenario?.title || 'Roleplay', role: contact?.role };
}

export function RoleplayGoals({ session }: { session: RoleplayChannelProps['session'] }) {
  const { scenario } = session;
  const fallback = [scenario?.objective, ...(scenario?.scenes[0]?.successCriteria ?? [])];
  const goals = session.briefGoals?.length ? session.briefGoals : fallback;
  return <View style={styles.section}>{[...new Set(goals.filter(Boolean))].slice(0, 3).map(goal =>
    <Label key={goal}>•  {goal}</Label>)}</View>;
}

export function RoleplayComposer({ draft, onChange, onSend, disabled, language }: {
  draft: string;
  onChange: (value: string) => void;
  onSend: () => void;
  disabled: boolean;
  language: LanguageCode;
}) {
  const compact = useWindowDimensions().width < 640;
  return <CoachComposer accessibilityLabel="Your reply" placeholder="Your reply…" value={draft} stacked={compact}
    language={language} hideDictation maxLength={2000} onChange={onChange} disabled={disabled} onSend={onSend} />;
}

export function ReviewStatus({ failed, busy, onRetry }: { failed: boolean; busy: boolean; onRetry: () => void }) {
  const colors = useColors();
  return <Card variant="quiet">
    <View style={styles.actions} accessibilityLiveRegion="polite">
      {busy && <ActivityIndicator size="small" color={colors.accent} />}
      <Label variant="title">{failed ? 'Your review needs another try' : busy ? 'Preparing your review…' : 'Session complete'}</Label>
    </View>
    <Label variant="muted">{failed ? 'Your replies are saved. You can try the review again.' : 'Your replies are saved in this conversation.'}</Label>
    {!busy && <Button label={failed ? 'Retry review' : 'Get review'} variant="secondary" onPress={onRetry} />}
  </Card>;
}

export const styles = StyleSheet.create({
  sessionHeader: { width: '100%', maxWidth: uiLayout.collectionWidth, alignSelf: 'center', paddingHorizontal: 16,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  sessionTitle: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20 },
  context: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  finish: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, paddingHorizontal: 4 },
  speaker: { gap: 4 },
  hidden: { display: 'none' },
  undoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, minHeight: 38 },
  dockTools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  fill: { flex: 1 },
  section: { gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  column: { width: '100%', maxWidth: uiLayout.collectionWidth, alignSelf: 'center', padding: 16, gap: 12 },
  setupLane: { maxWidth: uiLayout.collectionWidth + 2 * uiLayout.mobileGutter, paddingTop: 0, paddingBottom: 8 },
  setupLaneWide: { maxWidth: uiLayout.collectionWidth + 48, paddingHorizontal: 24 },
  setup: { width: '100%', gap: 16 },
  setupContent: { gap: 8, padding: 20, borderRadius: 16 },
  setupPage: { gap: 8, paddingTop: 8 },
  setupTitleCentered: { textAlign: 'center' },
  setupTitle: { fontFamily: 'Inter-Bold', fontSize: 26, lineHeight: 32, letterSpacing: -.6, outlineWidth: 0 },
  grow: { flexGrow: 1 },
  threadColumn: { paddingBottom: 24, gap: 18 },
  threadBeside: { flexDirection: 'row', width: '100%', maxWidth: 1240, alignSelf: 'center', gap: 8, paddingLeft: 24 },
  aside: { flexGrow: 0, flexShrink: 0, width: '40%' },
  asideContent: { gap: 16, paddingTop: 8, paddingBottom: 24 },
  threadHeadWide: { paddingTop: desktopHomeLayout.headerRowHeight + 2 * desktopHomeLayout.headerPaddingY + 16 },
  threadHeadCompact: { paddingTop: 72 },
  reviewDock: { width: '100%', maxWidth: desktopHomeLayout.contentWidth + 2 * uiLayout.mobileGutter, alignSelf: 'center',
    paddingHorizontal: uiLayout.mobileGutter, paddingTop: 4, paddingBottom: Platform.OS === 'web' ? 20 : 2 },
  input: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderRadius: 12, fontSize: 16 },
  sceneMessage: { alignSelf: 'center', width: '100%', maxWidth: 520, gap: 6 },
});
