import { useRouter } from 'expo-router';
import type { Doc } from '@backend/_generated/dataModel';
import type { LanguageCode } from '@l2/domains/learning-profile/languages';
import { ArrowLeft, BookOpen, BrainCircuit, Check, ChevronRight, Footprints, Images, MessageSquareText, Send } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ComponentType, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type StyleProp, type ViewStyle, type TextInputProps } from 'react-native';
import Animated, { FadeIn, FadeInLeft, FadeInRight, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { motionTiming } from '@/theme/motion';
import { uiLayout } from '@/theme/layout';
import { Button, Card, Label, useColors, Waiting } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { FEATURES } from '@l2/constants/features';
import { resolveAdaptivePhrase } from '@l2/domains/learning-profile/adaptive-copy';
import type { ProductionAssistanceSurface } from '@l2/domains/coaching/production-assistance';
import { CoachComposer, type ComposerHandle, type ComposerTemplate } from './coach-composer';
import { LatestCoachTurn, coachLayout } from './coach-transcript';
import { MessageMarkdown } from './message-markdown';
import { CoachReplyActions, SelectableCoachText, TurnBubble } from './coach-message';
import { ProductionAssistance } from './production-assistance';
import { HomeSheet } from './home-sheet';
import { conversationLayout, conversationMask } from './conversation-layout';
import { desktopHomeSpacing } from './home-layout';
import { startAllowed, structuredEnabled, type Availability, type CoachProfile, type StructuredMode } from './structured-model';

const compactThreadMask = { maskImage: 'linear-gradient(to bottom, transparent 68px, black 68px)' } as ViewStyle;

const practiceOptions = [
  { mode: 'reading_lab', label: 'Reading Lab', descriptionId: 'practice.writeReading', Icon: BookOpen,
    ink: '#1976c6', tint: '#eff6ff' },
  { mode: 'roleplay', label: 'Roleplay', descriptionId: 'practice.actOutScene', Icon: MessageSquareText,
    ink: '#14945b', tint: '#ecfdf5' },
  { mode: 'guided_learning', label: 'Learn with L2', descriptionId: 'practice.buildSkill', Icon: BrainCircuit,
    ink: '#7645cf', tint: '#f5f0ff' },
  { mode: 'scene_description', label: 'Describe a Scene', detail: 'Turn what you notice into language.', Icon: Images,
    ink: '#dd7227', tint: '#fff4ea' },
] as const;

export function CoachModeChooser({ profile, availability, onMode, compact, onReadingLab, onExpressionChange }: {
  profile: CoachProfile;
  availability: Availability | undefined;
  onMode: (mode: StructuredMode) => void;
  compact: boolean;
  onReadingLab: () => void;
  onExpressionChange?: (active: boolean) => void;
}) {
  const colors = useColors();
  const router = useRouter();
  const { height } = useWindowDimensions();
  const [exploring, setExploring] = useState(false);
  const afterExplore = useRef<(() => void) | null>(null);
  const choices = practiceOptions.map(option => {
    const mode = option.mode;
    const allowed = mode === 'reading_lab' ? availability?.capabilities.reading_lab_start.allowed
      : structuredEnabled(mode, profile) && startAllowed(mode, availability);
    const phrase = 'descriptionId' in option ? resolveAdaptivePhrase(option.descriptionId, profile.learningLanguage, profile.proficiencyLevel) : undefined;
    return {
      ...option,
      detail: mode === 'reading_lab' && FEATURES.READING_LAB_NEWS_ENABLED ? 'Stories & Today’s News'
        : mode === 'roleplay' && FEATURES.PRACTICE_CALLS_ENABLED ? 'Calls, Texts & Real-World Scenes'
        : phrase ? mode === 'reading_lab' && phrase.languageTag ? phrase.text + '\n(' + phrase.english + ')' : phrase.text
          : 'detail' in option ? option.detail : undefined,
      onPress: allowed ? mode === 'reading_lab' ? onReadingLab : () => onMode(mode) : undefined,
    };
  });
  const close = () => setExploring(false);
  const closeThen = (launch: () => void) => {
    if (afterExplore.current !== null) return;
    afterExplore.current = launch;
    close();
  };

  return <View style={[styles.section, !compact && { gap: desktopHomeSpacing(height).related }]}
    accessibilityRole="navigation" accessibilityLabel="Ways to practice">
    <View style={[styles.practiceHeading, !compact && styles.desktopPracticeHeading]}>
      <Label variant="heading" style={styles.practiceTitle}>Practice</Label>
      <Pressable accessibilityRole="button" aria-haspopup="dialog" accessibilityState={{ expanded: exploring }}
        onPress={() => setExploring(true)} style={[styles.explore, !compact && styles.desktopExplore]}>
        <Label color={colors.accent} style={styles.exploreLabel}>Explore all</Label><ChevronRight size={16} color={colors.accent} />
      </Pressable>
    </View>
    <View style={[styles.practiceGrid, compact && styles.practiceGridCompact]}>
      {choices.map(choice => <PracticeEntry {...choice} key={choice.mode} compact={compact} onExpressionChange={onExpressionChange} />)}
    </View>
    <HomeSheet open={exploring} onPullOpen={() => setExploring(true)} title="Practice" closeLabel="Close Practice" onClose={close}
      onClosed={() => {
        const launch = afterExplore.current;
        afterExplore.current = null;
        launch?.();
      }}>
      <View style={styles.practiceSheetRows}>
        {choices.map(({ onPress, ...choice }) => <PracticeEntry {...choice} key={choice.mode} sheet
          onPress={onPress && (() => closeThen(onPress))} />)}
        {FEATURES.LIFE_EPISODE_ENABLED && profile.learningLanguage === 'it' && <PracticeEntry
          label="Life · Borgo delle Tessere" detail="Walk the Italian neighborhood and talk with locals."
          Icon={Footprints} tint="#f3ebdd" ink="#826444" sheet onPress={() => closeThen(() => router.push('/life'))} />}
      </View>
    </HomeSheet>
  </View>;
}

function PracticeEntry({ label, Icon, ink, tint, compact, sheet, detail, onPress, onExpressionChange }: {
  label: string; Icon: typeof BookOpen; ink: string; tint: string;
  compact?: boolean; sheet?: boolean; detail?: string; onPress?: () => void; onExpressionChange?: (active: boolean) => void;
}) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress}
    onHoverIn={() => { setHovered(true); onExpressionChange?.(true); }}
    onHoverOut={() => { setHovered(false); onExpressionChange?.(false); }}
    onFocus={() => { setFocused(true); onExpressionChange?.(true); }}
    onBlur={() => { setFocused(false); onExpressionChange?.(false); }}
    style={({ pressed }) => [styles.practiceOption, compact && styles.practiceOptionCompact, sheet && styles.practiceSheetOption, {
      backgroundColor: pressed || hovered ? colors.accentSurface : sheet ? colors.background : colors.card,
      borderColor: pressed ? colors.accent : colors.border,
      transform: hovered && width >= 640 && !reduceMotion && onPress ? [{ translateY: -2 }] : undefined,
      ...(Platform.OS === 'web' && focused ? { outlineColor: colors.accent, outlineStyle: 'solid' as const, outlineWidth: 2, outlineOffset: 3 } : {}),
      opacity: onPress ? 1 : sheet ? .55 : .45,
    }]}>
    <View style={[styles.practiceIcon, compact && styles.practiceIconCompact, { backgroundColor: tint }]}>
      <Icon size={20} strokeWidth={1.8} color={ink} />
    </View>
    <View style={styles.practiceCopy}>
      <Label style={[styles.practiceLabel, compact && styles.practiceLabelCompact, sheet && styles.practiceSheetLabel]}>{label}</Label>
      {sheet && <Label variant="caption">{detail}</Label>}
    </View>
    {sheet && (onPress ? <ChevronRight size={16} color={colors.muted} /> : <Label variant="caption">Soon</Label>)}
  </Pressable>;
}

export function StructuredPage({ children, resetOn, setup }: { children: ReactNode; resetOn?: string; setup?: boolean }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { width } = useWindowDimensions();
  useLayoutEffect(() => {
    if (resetOn) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [resetOn]);
  return <ScrollView ref={scroll} style={styles.fill}
    contentContainerStyle={[styles.column, setup && styles.setupLane, setup && width >= 640 && styles.setupLaneWide]} keyboardShouldPersistTaps="handled"
    contentInsetAdjustmentBehavior="automatic">{children}</ScrollView>;
}

const stageTiming = motionTiming('ui');
const stageEntrance = FadeIn.duration(stageTiming.duration).easing(stageTiming.easing).reduceMotion(ReduceMotion.System);
const stageForward = FadeInRight.duration(stageTiming.duration).easing(stageTiming.easing).reduceMotion(ReduceMotion.System);
const stageBackward = FadeInLeft.duration(stageTiming.duration).easing(stageTiming.easing).reduceMotion(ReduceMotion.System);

export function SetupStage({ stage, progress, onExit, children }: {
  stage: string;
  progress?: { steps: readonly string[]; activeStep: number } | null;
  onExit?: () => void;
  children: ReactNode;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const step = progress?.activeStep ?? -1;
  const [previous, setPrevious] = useState({ stage, step, direction: 0 });
  if (previous.stage !== stage) setPrevious({ stage, step, direction: step < previous.step ? -1 : 1 });
  return <View style={styles.setup}>
    {onExit && <Pressable accessibilityRole="button" onPress={() => { play('navigation.backward'); onExit(); }} style={styles.setupExit}>
      <ArrowLeft size={16} color={colors.muted} />
      <Label variant="muted" style={styles.setupExitLabel}>Back to Home</Label>
    </Pressable>}
    {progress && <View accessibilityRole="progressbar" accessibilityLabel="Setup progress"
      accessibilityValue={{ min: 0, max: progress.steps.length, now: progress.activeStep + 1 }} style={styles.setupProgress}>
      {progress.steps.map((step, index) => <View key={step} style={styles.setupStep}>
        <View style={[styles.setupStepTrack, { backgroundColor: index <= progress.activeStep ? colors.accent : colors.mutedSurface }]} />
        <Label numberOfLines={1} color={index === progress.activeStep ? colors.text : index < progress.activeStep ? colors.accent : colors.muted + '8c'}
          style={styles.setupStepLabel}>{step}</Label>
      </View>)}
    </View>}
    <Animated.View key={stage} entering={previous.direction < 0 ? stageBackward : previous.direction > 0 ? stageForward : stageEntrance}>
      <Card variant="raised" style={styles.setupContent}>{children}</Card>
    </Animated.View>
  </View>;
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
  return <View style={[styles.setupActions, { borderTopColor: colors.border + '99' }]}>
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
      {detail && <Label variant={Icon ? 'muted' : 'caption'} color={colors.muted}
        style={!Icon && styles.choiceDetail}>{detail}</Label>}
    </View>
    {Icon ? <ChevronRight color={colors.muted} size={16} /> : selected ? (
      <View aria-hidden style={[styles.choiceCheck, { backgroundColor: colors.accent }]}>
        <Check size={14} strokeWidth={2.75} color={colors.onAccent} />
      </View>
    ) : null}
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
  const twoColumns = options.length === 4 && width < 640;
  return <View accessibilityRole="radiogroup" style={[styles.segments, twoColumns && { flexWrap: 'wrap' }, {
    backgroundColor: colors.mutedSurface, borderColor: colors.border,
  }]}>
    {options.map(({ id, label, detail }) => {
      const current = value === id;
      return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: current }} onPress={() => onChange(id)}
        style={({ pressed }) => [styles.segment, twoColumns && { flexBasis: '48%' }, { backgroundColor: current ? colors.accent : pressed ? colors.accentSoft : 'transparent' }]}>
        <Label style={styles.segmentLabel} color={current ? colors.onAccent : colors.muted}>{label}</Label>
        {detail && <Label style={styles.segmentDetail} variant="caption" color={current ? colors.onAccent + 'b3' : colors.muted + 'b3'}>{detail}</Label>}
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

export function StructuredMessage({ mine, scene, speaker, content, translation, onTranslate, onExplain, plainText }: {
  mine: boolean;
  scene?: boolean;
  plainText?: boolean;
  speaker?: string;
  content: string;
  translation?: string;
  onTranslate?: () => void;
  onExplain?: () => void;
}) {
  const colors = useColors();
  if (mine) return <TurnBubble mine content={content} />;
  return <Card style={scene ? styles.sceneMessage : styles.reply} variant={scene ? 'quiet' : 'plain'}>
    {(scene || speaker) && <Label variant="caption" color={colors.accent}>{scene ? 'Scene' : speaker}</Label>}
    <SelectableCoachText text={content}>{scene || plainText
      ? <Text selectable style={{ color: colors.text, fontSize: 15, lineHeight: 23 }}>{content}</Text>
      : <MessageMarkdown text={content} />}</SelectableCoachText>
    {!!content.trim() && (scene || !!translation || !!onTranslate || !!onExplain) && <CoachReplyActions key={content} text={content}
      translation={translation} allowTranslate={!!onTranslate} onTranslate={onTranslate} onExplain={onExplain} speedControls={!!onTranslate && !scene} />}
  </Card>;
}

export function StructuredThread({ children, controls, dockActions, panel, reference, floatingReference, sideReference, reviewDock, reviewClearance, underOverlayHeader, initiallyFollow = true, draft, setDraft, onSend, disabled, waiting, assistance, placeholder, onDictatedDraft, onSuggestionUsed }: {
  children: ReactNode;
  controls?: ReactNode;
  dockActions?: ReactNode;
  panel?: ReactNode;
  reference?: ReactNode;
  floatingReference?: ReactNode;
  sideReference?: ReactNode;
  reviewDock?: ReactNode;
  reviewClearance?: boolean;
  underOverlayHeader?: boolean;
  initiallyFollow?: boolean;
  placeholder?: string;
  draft: string;
  setDraft: (value: string) => void;
  onSend?: () => void;
  onDictatedDraft?: (value: string) => void;
  onSuggestionUsed?: () => void;
  disabled: boolean;
  waiting?: boolean;
  assistance?: { surface: ProductionAssistanceSurface; context?: string; targetLabel?: string; faceOverride?: ReactNode; externalPanelOpen?: boolean; onOpenTool?: () => void };
}) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const { learningProfileId, profile } = useL2();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const following = useRef(initiallyFollow);
  const offset = useRef(0);
  const referenceBottom = useRef<number | undefined>(undefined);
  const [referencePassed, setReferencePassed] = useState(false);
  const [away, setAway] = useState(false);
  const [dictating, setDictating] = useState(false);
  const dictatingRef = useRef(false);
  const [template, setTemplate] = useState<ComposerTemplate | null>(null);
  const composer = useRef<ComposerHandle>(null);
  const showAssistance = FEATURES.ADAPTIVE_PRODUCTION_DOCK_ENABLED && Boolean(assistance && onSend && learningProfileId);

  function updateReference() {
    setReferencePassed(referenceBottom.current !== undefined && offset.current + (underOverlayHeader ? wide ? 96 : 68 : 0) >= referenceBottom.current - 1);
  }

  function latest(animated: boolean) {
    following.current = true;
    setAway(false);
    scroller.current?.scrollToEnd({ animated });
  }

  return <View style={styles.fill}>
    <View style={styles.fill}><ScrollView ref={scroller} style={[styles.fill, underOverlayHeader && (wide ? conversationMask : compactThreadMask)]}
      contentContainerStyle={[styles.column, styles.threadColumn, wide && styles.threadColumnWide,
        underOverlayHeader && (wide ? styles.threadHeadWide : styles.threadHeadCompact),
        reviewClearance && (wide ? styles.sceneReviewClearanceWide : styles.sceneReviewClearance),
        Boolean(reviewDock) && wide && styles.reviewThreadWide]} keyboardShouldPersistTaps="handled"
      onContentSizeChange={() => { if (following.current) scroller.current?.scrollToEnd({ animated: false }); }}
      onLayout={() => { if (following.current) scroller.current?.scrollToEnd({ animated: false }); }}
      onScroll={({ nativeEvent }) => {
        offset.current = nativeEvent.contentOffset.y;
        following.current = nativeEvent.contentSize.height - nativeEvent.layoutMeasurement.height - offset.current < 96;
        setAway(!following.current);
        updateReference();
      }} scrollEventThrottle={16}>
      {reference && <View onLayout={({ nativeEvent: { layout } }) => {
        referenceBottom.current = layout.y + layout.height;
        updateReference();
      }}>{reference}</View>}
      {children}
    </ScrollView>
    {reference && referencePassed && floatingReference && <View pointerEvents="box-none" style={[styles.floatingReference, underOverlayHeader && styles.floatingReferenceOverlay]}>
      {floatingReference}
    </View>}
    {referencePassed && sideReference && <View pointerEvents="box-none" style={[styles.sideReference, underOverlayHeader && styles.sideReferenceOverlay]}>{sideReference}</View>}
    {away && <LatestCoachTurn unread={0} onPress={() => latest(false)} />}
    </View>
    {reviewDock && <View style={[styles.reviewDock, wide && styles.reviewDockWide]}>
      <View style={[conversationLayout.productionSurface, { backgroundColor: colors.background, borderColor: colors.accent + '40' }]}>
        {panel}
        {reviewDock}
        <View pointerEvents="none" style={{ opacity: 0.55 }}>
          <CoachComposer value="" onChange={setDraft} disabled readOnly embedded stacked={!wide}
            language={profile?.learningLanguage} placeholder={placeholder ?? 'Your reply…'} />
        </View>
      </View>
    </View>}
    {(controls || dockActions || onSend) && <View style={[styles.reviewDock, wide && styles.reviewDockWide, styles.activeDock]}>
      {controls}
      <Animated.View layout={coachLayout} style={(showAssistance || Boolean(panel)) && [conversationLayout.productionSurface, { backgroundColor: colors.background, borderColor: colors.accent + '33' }]}>
        {panel}
        {showAssistance && assistance && learningProfileId && <ProductionAssistance
          profileId={learningProfileId} {...assistance} value={draft}
          change={value => { if (value !== draft) onSuggestionUsed?.(); setDraft(value); }} disabled={disabled || dictating}
          waiting={waiting} template={template} onTemplateChange={setTemplate} leadingActions={dockActions}
          insert={text => {
            const inserted = composer.current?.insertAfterCursor(text) ?? false;
            if (inserted !== false) onSuggestionUsed?.();
            return inserted;
          }} replace={text => { onSuggestionUsed?.(); composer.current?.replace(text); }} />}
        {!showAssistance && (assistance?.faceOverride || dockActions) && <View style={styles.dockTools}>
          {assistance?.faceOverride}{dockActions}
        </View>}
        {onSend && <CoachComposer ref={composer} value={draft} onChange={value => {
          if (dictatingRef.current) onDictatedDraft?.(value);
          setDraft(value);
        }} disabled={disabled} embedded={showAssistance} stacked={!wide} language={profile?.learningLanguage}
          onDictatingChange={value => { dictatingRef.current = value; setDictating(value); }}
          template={template} onTemplateChange={setTemplate} placeholder={placeholder ?? 'Your reply…'}
          onSend={() => { latest(false); setTemplate(null); onSend(); }} />}
      </Animated.View>
    </View>}
  </View>;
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

export function RoleplayComposer({ draft, onChange, onSend, disabled }: {
  draft: string;
  onChange: (value: string) => void;
  onSend: () => void;
  disabled: boolean;
}) {
  return <View style={styles.roleplayComposer}>
    <StructuredInput accessibilityLabel="Your reply" placeholder="Your reply…" value={draft} onChangeText={onChange}
      maxLength={2000} multiline numberOfLines={1} style={styles.roleplayInput} returnKeyType="send"
      submitBehavior="submit" onSubmitEditing={() => { if (!disabled && draft.trim()) onSend(); }} />
    <Button label="Send" icon={Send} disabled={disabled || !draft.trim()} onPress={onSend} />
  </View>;
}

export function ReviewStatus({ failed, busy, onRetry }: { failed: boolean; busy: boolean; onRetry: () => void }) {
  if (!failed && busy) return <Waiting label="Preparing your review…" />;
  return <Card>
    <Label variant="heading">{failed ? 'Your review needs another try' : 'Session finished'}</Label>
    <Button label={failed ? 'Retry review' : 'Get review'} disabled={busy} variant="secondary" onPress={onRetry} />
  </Card>;
}

export const styles = StyleSheet.create({
  roleplayComposer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  roleplayInput: { flex: 1, minHeight: 44, maxHeight: 112 },
  dockTools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  fill: { flex: 1 },
  section: { gap: 10 },
  practiceHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  desktopPracticeHeading: { paddingHorizontal: 3 },
  practiceTitle: { fontFamily: 'Inter-Bold', fontSize: 15, lineHeight: 20, letterSpacing: -.35 },
  explore: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 3 },
  desktopExplore: { minHeight: 36 },
  exploreLabel: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16 },
  practiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  practiceGridCompact: { gap: 7 },
  practiceOption: { flexBasis: '22%', flexGrow: 1, minHeight: 58, borderWidth: 1, borderRadius: 18, paddingHorizontal: 11,
    flexDirection: 'row', alignItems: 'center', gap: 9 },
  practiceOptionCompact: { flexBasis: '46%', minHeight: 56, borderRadius: 15, paddingHorizontal: 10, gap: 7 },
  practiceIcon: { width: 34, height: 34, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  practiceIconCompact: { width: 30, height: 30, borderRadius: 9 },
  practiceCopy: { flex: 1, minWidth: 0, gap: 2 },
  practiceLabel: { fontFamily: 'Inter-Bold', fontSize: 12, lineHeight: 16 },
  practiceLabelCompact: { fontSize: 13, lineHeight: 17 },
  practiceSheetRows: { gap: 8 },
  practiceSheetOption: { flexBasis: 'auto', minHeight: 70, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, gap: 14 },
  practiceSheetLabel: { fontSize: 14, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  column: { width: '100%', maxWidth: uiLayout.collectionWidth, alignSelf: 'center', padding: 16, gap: 12 },
  setupLane: { maxWidth: uiLayout.collectionWidth + 2 * uiLayout.mobileGutter, paddingTop: 0, paddingBottom: 8 },
  setupLaneWide: { maxWidth: uiLayout.collectionWidth + 48, paddingHorizontal: 24 },
  segments: { flexDirection: 'row', width: '100%', borderWidth: 1, borderRadius: 999, padding: 4, gap: 2 },
  segment: { flex: 1, minHeight: 44, justifyContent: 'center', gap: 2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 8 },
  segmentLabel: { textAlign: 'center', fontFamily: 'Inter-Medium', fontSize: 14, lineHeight: 20 },
  segmentDetail: { textAlign: 'center', fontFamily: 'Inter-Medium', fontSize: 11, lineHeight: 14, textTransform: 'uppercase', letterSpacing: 0.4 },
  setup: { width: '100%', gap: 16 },
  setupExit: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
  setupExitLabel: { fontFamily: 'Inter-Medium', fontSize: 14, lineHeight: 20 },
  setupProgress: { flexDirection: 'row', gap: 6, paddingHorizontal: 4 },
  setupStep: { flex: 1, minWidth: 0, gap: 6 },
  setupStepTrack: { height: 4, borderRadius: 2 },
  setupStepLabel: { fontFamily: 'Inter-Medium', fontSize: 11, lineHeight: 16 },
  setupContent: { gap: 8, padding: 20, borderRadius: 16 },
  setupTitle: { fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 28, letterSpacing: -.4 },
  setupIntro: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
  introChoices: { gap: 8, marginTop: 12 },
  setupGrid: { gap: 8, marginTop: 12 },
  setupGridWide: Platform.OS === 'web'
    ? ({ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 12 } as unknown as ViewStyle)
    : { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  setupGridCell: Platform.OS === 'web' ? { minWidth: 0 } : { width: '48%', flexGrow: 1 },
  setupActions: { flexDirection: 'row', gap: 8, marginTop: 16, paddingTop: 16, borderTopWidth: 1 },
  setupActionButton: { flex: 1, minHeight: 44, borderRadius: 22 },
  floatingReference: { position: 'absolute', top: 6, left: 16, right: 16, alignItems: 'center' },
  sideReference: { position: 'absolute', top: 32, right: 24, alignItems: 'flex-end' },
  threadColumn: { paddingBottom: 32, gap: 24 },
  threadColumnWide: { maxWidth: 672, paddingHorizontal: 24 },
  threadHeadWide: { paddingTop: 112 },
  threadHeadCompact: { paddingTop: 84 },
  reviewThreadWide: { paddingBottom: 72 },
  sceneReviewClearance: { paddingBottom: 166, paddingHorizontal: 32 },
  sceneReviewClearanceWide: { paddingBottom: 126, paddingHorizontal: 48 },
  reviewDock: { width: '100%', maxWidth: 800, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 30 },
  reviewDockWide: { paddingBottom: 26 },
  floatingReferenceOverlay: { top: 112 },
  sideReferenceOverlay: { top: 112 },
  activeDock: { gap: 8 },
  choice: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1 },
  illustratedChoice: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 16, borderRadius: 12 },
  choiceIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1 },
  choiceCopy: { flex: 1, minWidth: 0, gap: 4 },
  choiceTitle: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20 },
  illustratedChoiceTitle: { fontSize: 15, lineHeight: 21 },
  choiceDetail: { fontFamily: 'Inter-Regular', fontSize: 12, lineHeight: 16 },
  choiceCheck: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  input: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderRadius: 12, fontSize: 16 },
  reply: { alignSelf: 'flex-start', maxWidth: '96%' },
  sceneMessage: { alignSelf: 'center', width: '100%', maxWidth: 520, borderStyle: 'dashed', alignItems: 'center' },
});
