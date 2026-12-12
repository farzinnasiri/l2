import type { Doc } from '@backend/_generated/dataModel';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { Check, ChevronRight, Flag } from 'lucide-react-native';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentRef, type ComponentType, type ReactNode, type Ref } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type StyleProp, type ViewStyle, type TextInputProps } from 'react-native';
import Animated, { FadeIn, FadeInLeft, FadeInRight, ReduceMotion } from 'react-native-reanimated';
import { motionTiming } from '@/theme/motion';
import { uiLayout } from '@/theme/layout';
import { Button, Card, Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import type { ProductionAssistanceSurface } from '@shared/coaching/production_assistance';
import { CoachComposer, type ComposerHandle, type ComposerTemplate } from './coach-composer';
import { LatestCoachTurn, coachLayout } from './coach-transcript';
import { CoachReplyActions, SelectableCoachText, TurnBubble } from './coach-message';
import { ProductionAssistance, type AssistanceUsed } from './production-assistance';
import { composeProductionTemplateDraft, extractProductionContinuation } from '@shared/coaching/production_assistance';
import { conversationLayout } from './conversation-layout';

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
const stageBackward = FadeInLeft.duration(stageTiming.duration).easing(stageTiming.easing).reduceMotion(ReduceMotion.System);

export function SetupStage({ stage, progress, children, actions }: {
  actions?: ReactNode;
  stage: string;
  progress?: { steps: readonly string[]; activeStep: number } | null;
  children: ReactNode;
}) {
  const colors = useColors();
  const step = progress?.activeStep ?? -1;
  const compact = useWindowDimensions().width < 640;
  const [previous, setPrevious] = useState({ stage, step, direction: 0 });
  if (previous.stage !== stage) setPrevious({ stage, step, direction: step < previous.step ? -1 : 1 });
  return <StructuredPage setup resetOn={stage} footer={actions}>
    <View style={styles.setup}>
      {progress && <View accessibilityRole="progressbar" accessibilityLabel="Setup progress"
        accessibilityValue={{ min: 0, max: progress.steps.length, now: progress.activeStep + 1 }} style={styles.setupProgress}>
        {progress.steps.map((step, index) => <View key={step} style={styles.setupStep}>
          <View style={[styles.setupStepTrack, { backgroundColor: index <= progress.activeStep ? colors.accent : colors.mutedSurface }]} />
          <Label numberOfLines={1} color={index === progress.activeStep ? colors.text : index < progress.activeStep ? colors.accent : colors.muted}
            style={styles.setupStepLabel}>{step}</Label>
        </View>)}
      </View>}
      <Animated.View key={stage} entering={previous.direction < 0 ? stageBackward : previous.direction > 0 ? stageForward : stageEntrance}
        style={compact && styles.grow}>
        {compact ? <View style={[styles.setupPage, styles.grow]}>{children}</View>
          : <Card variant="raised" style={styles.setupContent}>{children}</Card>}
      </Animated.View>
    </View>
  </StructuredPage>;
}

export function SetupHeading({ children }: { children: ReactNode }) {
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
    style={[styles.setupTitle, { color: colors.text }]}>{children}</Text>;
}

export function SetupActions({ onBack, onContinue, label = 'Continue', disabled }: {
  onBack?: () => void; onContinue: () => void; label?: string; disabled?: boolean;
}) {
  const colors = useColors();
  return <View style={[styles.setupActions, { borderTopColor: colors.border }]}>
    {onBack && <Button label="Back" variant="secondary" style={styles.setupActionButton} onPress={onBack} />}
    <Button label={label} disabled={disabled} style={styles.setupActionButton} onPress={onContinue} />
  </View>;
}

const webChoiceTransition = Platform.OS === 'web' ? {
  transitionProperty: 'background-color, border-color, box-shadow, transform',
  transitionDuration: '160ms',
  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as ViewStyle : undefined;

export function Choice({ label, detail, selected, onPress, disabled, icon: Icon, primary, style }: {
  label: string;
  detail?: string;
  selected?: boolean;
  disabled?: boolean;
  icon?: ComponentType<{ size: number; color: string }>;
  primary?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
}) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} onPress={onPress} disabled={disabled}
    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
      styles.choice, Icon && styles.illustratedChoice, webChoiceTransition, {
        borderColor: selected ? colors.accent + '66' : primary ? colors.accent + '33' : hovered && !disabled ? colors.border : colors.border + '99',
        backgroundColor: selected || pressed ? colors.accentSoft : hovered && !disabled ? colors.mutedSurface : colors.background,
        boxShadow: selected ? `0 1px 2px #1118270d, 0 0 0 1px ${colors.accent}26` : undefined,
        opacity: disabled ? 0.45 : 1,
      }, style,
    ]}>
    {Icon && <View style={[styles.choiceIcon, { backgroundColor: primary ? colors.accent : colors.card, borderColor: primary ? colors.accent : colors.border + 'b3' }]}>
      <Icon size={16} color={primary ? colors.onAccent : colors.text} />
    </View>}
    <View style={styles.choiceCopy}>
      <Label style={[styles.choiceTitle, Icon && styles.illustratedChoiceTitle]}>{label}</Label>
      {!!detail && <Label variant={Icon ? 'muted' : 'caption'} color={colors.muted}
        style={!Icon && styles.choiceDetail}>{detail}</Label>}
    </View>
    {selected === undefined ? Icon && <ChevronRight color={colors.muted} size={16} /> : (
      <View aria-hidden style={[styles.choiceCheck, { backgroundColor: selected ? colors.accent : colors.mutedSurface }]}>
        {selected && <Check size={14} strokeWidth={2.75} color={colors.onAccent} />}
      </View>
    )}
  </Pressable>;
}

export function StructuredInput(props: TextInputProps) {
  const colors = useColors();
  return <TextInput {...props} placeholderTextColor={colors.muted}
    style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }, props.style]} />;
}

export function Options<T extends string>({ options, value, onChange }: {
  options: readonly { id: T; label: string; detail?: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const stacked = width < 640;
  return <View accessibilityRole="radiogroup" style={[styles.segments, stacked && styles.optionsStack, {
    backgroundColor: colors.mutedSurface, borderColor: colors.border,
  }]}>
    {options.map(({ id, label, detail }) => {
      const current = value === id;
      return <Pressable key={id} accessibilityRole="radio" aria-checked={current} accessibilityState={{ checked: current }} onPress={() => onChange(id)}
        style={({ pressed }) => [styles.segment, stacked && styles.optionRow, { backgroundColor: current ? colors.card : pressed ? colors.accentSoft : 'transparent' }]}>
        <Label style={styles.segmentLabel} color={colors.text}>{label}</Label>
        {!!detail && <Label style={styles.segmentDetail} variant="caption" color={colors.muted}>{detail}</Label>}
      </Pressable>;
    })}
  </View>;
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

export function SessionHeader({ title, detail, leading, onOpen, openLabel, children, finish }: {
  title: string;
  detail?: string;
  leading?: ReactNode;
  onOpen?: () => void;
  openLabel?: string;
  children?: ReactNode;
  finish?: { label: string; disabled: boolean; busy?: boolean; onPress: () => void };
}) {
  const colors = useColors();
  const copy = <View style={styles.fill}>
    <Label numberOfLines={1} style={styles.sessionTitle}>{title}</Label>
    {!!detail && <Label variant="caption" numberOfLines={1}>{detail}</Label>}
  </View>;
  return <View style={[styles.sessionHeader, { borderBottomColor: colors.border }]}>
    {leading}
    {onOpen ? <Pressable accessibilityRole="button" accessibilityLabel={openLabel}
      onPress={onOpen} style={styles.context}>{copy}<ChevronRight color={colors.muted} size={16} /></Pressable> : copy}
    {children}
    {finish && <Pressable accessibilityRole="button" accessibilityLabel={finish.label}
      accessibilityState={{ disabled: finish.disabled, busy: finish.busy }} disabled={finish.disabled} onPress={finish.onPress}
      style={({ pressed }) => [styles.finish, { opacity: finish.disabled && !finish.busy ? 0.55 : pressed ? 0.7 : 1 }]}>
      {finish.busy ? <ActivityIndicator size="small" color={colors.accent} /> : <Flag size={15} color={colors.muted} />}
      <Label style={styles.sessionTitle}>Finish</Label>
    </Pressable>}
  </View>;
}

export function StructuredMessage({ mine, scene, speaker, content, translation, onTranslate, onExplain }: {
  mine: boolean;
  scene?: boolean;
  speaker?: string;
  content: string;
  translation?: string;
  onTranslate?: () => void;
  onExplain?: () => void;
}) {
  const colors = useColors();
  if (mine) return <TurnBubble mine content={content} />;
  const actions = !!content.trim() && (scene || !!translation || !!onTranslate || !!onExplain) && <CoachReplyActions key={content}
    text={content} translation={translation} allowTranslate={!!onTranslate}
    onTranslate={onTranslate} onExplain={onExplain} speedControls={!!onTranslate && !scene} />;
  if (scene) return <Card variant="quiet" style={styles.sceneMessage}>
    <Label variant="caption">Scene</Label>
    <SelectableCoachText text={content}><Text selectable style={{ color: colors.text, fontSize: 15, lineHeight: 23 }}>{content}</Text></SelectableCoachText>
    {actions}
  </Card>;
  return <View style={styles.speaker}>
    {!!speaker && <Label variant="caption">{speaker}</Label>}
    <TurnBubble hideAvatar content={content}>{actions}</TurnBubble>
  </View>;
}

/** Lets help owned by a session write into its composer. */
export type SessionComposerTools = {
  insert: (text: string) => boolean;
  /** Starts the reply with a frame and puts the cursor in its missing detail. */
  useFrame: (frame: { text: string; prompt: string; instruction: string; hints: string[] }) => boolean;
  focus: () => void;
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
  assistance: {
    surface: ProductionAssistanceSurface;
    context?: string;
    targetLabel?: string;
    faceOverride?: ReactNode;
    externalPanel?: ReactNode;
    externalPanelOpen?: boolean;
    onOpenTool?: () => void;
    onAssistanceUsed?: (kind: AssistanceUsed) => void;
  };
};

export function SessionComposer({ draft, setDraft, onSend, disabled, waiting, assistance, placeholder,
  tools, dockActions, onDictatedDraft, onDictatingChange, onSuggestionUsed, onHintRevealed }: SessionComposerProps) {
  const colors = useColors();
  const { learningProfileId, profile } = useL2();
  const compact = useWindowDimensions().width < 640;
  const [dictating, setDictating] = useState(false);
  const dictatingRef = useRef(false);
  const [template, setTemplate] = useState<ComposerTemplate | null>(null);
  const composer = useRef<ComposerHandle>(null);
  const web = Platform.OS === 'web';
  useImperativeHandle(tools, () => ({
    insert(text) {
      if (!template) return composer.current?.insertAfterCursor(text) !== false;
      const filled = composeProductionTemplateDraft(draft, text);
      setDraft(filled);
      return true;
    },
    useFrame(frame) {
      const { text, ...slot } = frame;
      const existing = draft.trim();
      const start = existing ? composer.current?.insertAfterCursor(extractProductionContinuation(existing, text), { reserve: 2, focus: false }) : text;
      if (!start) return false;
      if (!existing) setDraft(start);
      setTemplate({ fixed: start, ...slot });
      return true;
    },
    focus: () => composer.current?.focus(),
  }));
  return <Animated.View layout={web ? coachLayout : undefined} accessibilityRole="group" accessibilityLabel="Production help"
    style={web && [conversationLayout.productionSurface, { backgroundColor: colors.background, borderColor: colors.accent + '33' }]}>
    {learningProfileId ? <ProductionAssistance profileId={learningProfileId} {...assistance} value={draft}
      change={value => { if (value !== draft) onSuggestionUsed?.(); setDraft(value); }} disabled={disabled || dictating}
      waiting={waiting} template={template} onTemplateChange={setTemplate} leadingActions={dockActions} composerDictating={dictating}
      insert={(text, options) => {
        const inserted = composer.current?.insertAfterCursor(text, options) ?? false;
        if (inserted !== false) onSuggestionUsed?.();
        return inserted;
      }} replace={text => { onSuggestionUsed?.(); composer.current?.replace(text); }} />
      : <View style={styles.dockTools}>{assistance.faceOverride}{dockActions}</View>}
    <CoachComposer ref={composer} value={draft} onChange={value => {
      if (dictatingRef.current) onDictatedDraft?.(value);
      setDraft(value);
    }} disabled={disabled} embedded stacked={compact} language={profile?.learningLanguage}
      onDictatingChange={value => { dictatingRef.current = value; setDictating(value); onDictatingChange?.(value); }}
      onHintRevealed={onHintRevealed} template={template} onTemplateChange={setTemplate} placeholder={placeholder ?? 'Your reply…'}
      onSend={() => { setTemplate(null); onSend(); }} />
  </Animated.View>;
}

export function StructuredThread({ children, header, controls, panel, reference, onReferencePassed,
  reviewDock, aside, underOverlayHeader, initiallyFollow = true, onSend, assistance, ...composer }: {
  children: ReactNode;
  header?: ReactNode;
  controls?: ReactNode;
  panel?: ReactNode;
  reference?: ReactNode;
  onReferencePassed?: (passed: boolean) => void;
  reviewDock?: ReactNode;
  /** Kept in view beside the conversation. Only pass it when the window has room (see useSessionAside). */
  aside?: ReactNode;
  underOverlayHeader?: boolean;
  initiallyFollow?: boolean;
  onSend?: () => void;
  assistance?: SessionComposerProps['assistance'];
} & Omit<SessionComposerProps, 'onSend' | 'assistance'>) {
  const wide = useWindowDimensions().width >= 640;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const following = useRef(initiallyFollow);
  const offset = useRef(0);
  const referenceBottom = useRef<number | undefined>(undefined);
  const [away, setAway] = useState(false);

  function updateReference() {
    onReferencePassed?.(referenceBottom.current !== undefined && offset.current >= referenceBottom.current - 1);
  }

  function latest() {
    following.current = true;
    setAway(false);
    scroller.current?.scrollToEnd({ animated: false });
  }

  return <View style={[styles.fill, !!aside && styles.threadBeside, underOverlayHeader && (wide ? styles.threadHeadWide : styles.threadHeadCompact)]}>
    {aside && <ScrollView style={styles.aside} contentContainerStyle={styles.asideContent} showsVerticalScrollIndicator={false}>{aside}</ScrollView>}
    <View style={styles.fill}>
    {header}
    <View style={styles.fill}>
      <ScrollView ref={scroller} style={styles.fill} contentContainerStyle={[styles.column, styles.threadColumn]}
        keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        onContentSizeChange={() => { if (following.current) scroller.current?.scrollToEnd({ animated: false }); }}
        onLayout={() => { if (following.current) scroller.current?.scrollToEnd({ animated: false }); }}
        onScroll={({ nativeEvent }) => {
          offset.current = nativeEvent.contentOffset.y;
          following.current = nativeEvent.contentSize.height - nativeEvent.layoutMeasurement.height - offset.current < 96;
          setAway(!following.current);
          updateReference();
        }} scrollEventThrottle={16}>
        {!!reference && <View onLayout={({ nativeEvent: { layout } }) => {
          referenceBottom.current = layout.y + layout.height;
          updateReference();
        }}>{reference}</View>}
        {children}
      </ScrollView>
      {away && <LatestCoachTurn unread={0} onPress={latest} />}
    </View>
    {!!(reviewDock || controls || onSend) && <View style={styles.reviewDock}>
      {controls}
      {panel}
      {reviewDock}
      {onSend && assistance && <SessionComposer {...composer} assistance={assistance} onSend={() => { latest(); onSend(); }} />}
    </View>}
    </View>
  </View>;
}

const ASIDE_MINIMUM_WINDOW = 1120;

/** Whether a session has room for a column beside its conversation, next to the app's own sidebar. */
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

export function useReviewStage(completed: boolean, loaded: boolean) {
  const [stage, setStage] = useState<'hidden' | 'settling' | 'ready'>('ready');
  const sawActive = useRef(false);
  useEffect(() => {
    if (!loaded) return;
    if (!completed) {
      sawActive.current = true;
      setStage('hidden');
      return;
    }
    if (!sawActive.current) return;
    const settle = setTimeout(() => setStage('settling'), 1600);
    const reveal = setTimeout(() => setStage('ready'), 4200);
    return () => { clearTimeout(settle); clearTimeout(reveal); };
  }, [completed, loaded]);
  return stage;
}

type ReviewState = { failed: boolean; busy: boolean; onRetry: () => void };

export function SessionReview({ stage, children, ...state }: ReviewState & {
  stage: ReturnType<typeof useReviewStage>;
  children: ReactNode;
}) {
  if (state.failed) return <ReviewStatus {...state} />;
  if (stage === 'hidden') return null;
  if (stage === 'settling') return <Card variant="quiet">
    <Label variant="title">Session complete</Label>
    <Label variant="muted">Take a moment with that last reply. Your review is on the way.</Label>
  </Card>;
  return children || <ReviewStatus {...state} />;
}

export function ReviewStatus({ failed, busy, onRetry }: ReviewState) {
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
  dockTools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  fill: { flex: 1 },
  section: { gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  column: { width: '100%', maxWidth: uiLayout.collectionWidth, alignSelf: 'center', padding: 16, gap: 12 },
  setupLane: { maxWidth: uiLayout.collectionWidth + 2 * uiLayout.mobileGutter, paddingTop: 0, paddingBottom: 8 },
  setupLaneWide: { maxWidth: uiLayout.collectionWidth + 48, paddingHorizontal: 24 },
  segments: { flexDirection: 'row', width: '100%', borderWidth: 1, borderRadius: 999, padding: 4, gap: 2 },
  segment: { flex: 1, minHeight: 44, justifyContent: 'center', gap: 2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 8 },
  segmentLabel: { textAlign: 'center', fontFamily: 'Inter-Medium', fontSize: 14, lineHeight: 20 },
  optionsStack: { flexDirection: 'column', borderRadius: 16, gap: 4 },
  optionRow: { flex: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, borderRadius: 12 },
  segmentDetail: { textAlign: 'center', fontFamily: 'Inter-Regular', fontSize: 13, lineHeight: 18, flexShrink: 1 },
  setup: { width: '100%', gap: 16 },
  setupProgress: { flexDirection: 'row', gap: 6, paddingHorizontal: 4 },
  setupStep: { flex: 1, minWidth: 0, gap: 6 },
  setupStepTrack: { height: 4, borderRadius: 2 },
  setupStepLabel: { fontFamily: 'Inter-Medium', fontSize: 11, lineHeight: 16 },
  setupContent: { gap: 8, padding: 20, borderRadius: 16 },
  setupPage: { gap: 8, paddingTop: 8 },
  // Focus moves to the heading for screen readers; it isn't a control, so it shows no ring.
  setupTitle: { fontFamily: 'Inter-Bold', fontSize: 26, lineHeight: 32, letterSpacing: -.6, outlineWidth: 0 },
  setupIntro: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
  introChoices: { gap: 8, marginTop: 12 },
  setupGrid: { gap: 8, marginTop: 12 },
  setupGridWide: Platform.OS === 'web'
    ? ({ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 12 } as unknown as ViewStyle)
    : { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  setupGridCell: Platform.OS === 'web' ? { minWidth: 0 } : { width: '48%', flexGrow: 1 },
  setupActions: { flexDirection: 'row', gap: 8, paddingTop: 12, paddingBottom: 4, borderTopWidth: StyleSheet.hairlineWidth },
  setupActionButton: { flex: 1, minHeight: 44, borderRadius: 22 },
  grow: { flexGrow: 1 },
  threadColumn: { paddingBottom: 24, gap: 18 },
  threadBeside: { flexDirection: 'row', width: '100%', maxWidth: 1240, alignSelf: 'center', gap: 8, paddingLeft: 24 },
  aside: { flexGrow: 0, flexShrink: 0, width: '40%' },
  asideContent: { gap: 16, paddingTop: 8, paddingBottom: 24 },
  threadHeadWide: { paddingTop: desktopHomeLayout.headerRowHeight + 2 * desktopHomeLayout.headerPaddingY + 16 },
  threadHeadCompact: { paddingTop: 72 },
  reviewDock: { width: '100%', maxWidth: desktopHomeLayout.contentWidth + 2 * uiLayout.mobileGutter, alignSelf: 'center',
    paddingHorizontal: uiLayout.mobileGutter, paddingTop: 4, paddingBottom: Platform.OS === 'web' ? 20 : 2 },
  choice: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1 },
  illustratedChoice: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 16, borderRadius: 12 },
  choiceIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1 },
  choiceCopy: { flex: 1, minWidth: 0, gap: 4 },
  choiceTitle: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20 },
  illustratedChoiceTitle: { fontSize: 15, lineHeight: 21 },
  choiceDetail: { fontFamily: 'Inter-Regular', fontSize: 12, lineHeight: 16 },
  choiceCheck: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  input: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderRadius: 12, fontSize: 16 },
  sceneMessage: { alignSelf: 'center', width: '100%', maxWidth: 520, gap: 6 },
});
