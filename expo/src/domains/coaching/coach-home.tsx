import { useQuery } from 'convex/react';
import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { ArrowDown, ArrowRight, BookOpen, Dumbbell, Headphones, MapPin, MessagesSquare, Plus, Sparkles, Type } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import { Card, Label, useColors } from '@/components/ui';
import { selectHomeCompanionExpression, selectHomeGreeting } from '@l2/domains/coaching/chat-home-model';
import { fillGreetingPlaceholders, resolveChatHomeGreeting } from '@l2/domains/coaching/chat-home-greeting-copy';
import { selectHomeChatSuggestions, type HomeChatSuggestion } from '@l2/domains/coaching/chat-suggestions';
import { homeChatSuggestionsForSession } from '@l2/domains/coaching/client/use-home-chat-suggestions';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { localDateContext } from '@l2/platform/local-date';
import type { FunctionReturnType } from 'convex/server';
import type { ReactNode } from 'react';
import type { TurnInput } from './use-coach-conversation';
import type { Id } from '@backend/_generated/dataModel';
import { FEATURES } from '@l2/constants/features';
import { CoachHomeBubble, invitationEvent, ProactiveInvitationCard, useCoachHomeInvitation } from './proactive-invitation';
import { LearningProgressCard } from '@/domains/learning-plan/learning-progress';
import type { PlanningFollowUp } from '@/domains/learning-plan/plan-summary';
import { coachAvailabilitySpeech } from '@l2/domains/coach-access/availability-presentation';
import { HomeSheet } from './home-sheet';
import { Sheet } from '@/components/sheet';
import { ExposureForm } from '@/domains/learning-plan/exposure-form';
import { ReadingImport } from '@/domains/reading/reading-import';
import { TermEditor } from '@/domains/vocabulary/term-editor';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import { localValue } from '@/platform/storage/local-value';
import { motionTiming } from '@/theme/motion';
import { continueRowLayout, desktopHomeLayout, desktopHomeSpacing } from './home-layout';
import { L2_EXPRESSION_SEQUENCES } from '@l2/platform/sensory/expression-events';
import type { L2Expression } from '@l2/platform/sensory/model';
import { MOTION_DURATION, MOTION_EASE_OUT } from '@l2/platform/sensory/motion';
import { HomeFace } from './home-art';
import { LanguageGlyphs } from '@/components/language-glyphs';
import { readCardJson } from './chat-card-renderer';

export const FACE = require('../../../assets/l2-face.png');
const VILLAGES = {
  it: require('./assets/it-village.webp'),
  de: require('./assets/de-village.webp'),
  es: require('./assets/es-village.webp'),
  fr: require('./assets/fr-village.webp'),
};

export type CoachAvailability = FunctionReturnType<typeof api.domains.coach_access.availability_interface.getStatus>;
export type HomeData = FunctionReturnType<typeof api.domains.coaching.chat_home_interface.get>;
type Profile = NonNullable<FunctionReturnType<typeof api.domains.learning_profile.interface.getActive>>;
type ContinueAction = FunctionReturnType<typeof api.domains.learning_plan.challenges_interface.getContinueAction>;
type ContinueRoute =
  | { kind: 'challenge_step'; challengeKey: string; edition: number; stepKey: string }
  | { kind: 'start_challenge'; challengeKey: string }
  | { kind: 'everyday_1000'; action?: 'view_journey'; size?: number }
  | { kind: 'practice'; size: number };

export function useCoachHomeData(learningProfileId: Profile['learningProfileId'], now: number, enabled: boolean) {
  const date = new Date(now);
  const context = localDateContext(date);
  const key = `l2.home-summary:${learningProfileId}`;
  const scope = `${key}:${context.localDate}:${context.timeZone}`;
  const [held, setHeld] = useState<{ scope: string; data: HomeData }>();
  const live = useQuery(api.domains.coaching.chat_home_interface.get, enabled ? {
    learningProfileId, ...context,
    now: Math.floor(now / 3_600_000) * 3_600_000,
    timezoneOffsetMinutes: date.getTimezoneOffset(),
  } : 'skip');
  const cached = useMemo(() => {
    if (!enabled) return;
    try {
      const snapshot = JSON.parse(localValue.get(key) ?? 'null');
      if (snapshot?.scope === scope) return snapshot.data as HomeData;
    } catch { /* Refresh through Convex if local storage is unavailable. */ }
  }, [enabled, key, scope]);
  useEffect(() => {
    if (live === undefined) return;
    setHeld({ scope, data: live });
    try { localValue.set(key, JSON.stringify({ scope, data: live })); }
    catch { /* Keep the current snapshot in memory. */ }
  }, [key, live, scope]);
  return enabled ? (live !== undefined ? live : held?.scope === scope ? held.data : cached) : undefined;
}

export function CoachHomeBackdrop({ language }: { language: Profile['learningLanguage'] }) {
  const p = useColors();
  const compact = useWindowDimensions().width < 640;
  return <><LanguageGlyphs /><View pointerEvents="none" style={[styles.art, {
    position: Platform.OS === 'web' ? 'fixed' as unknown as 'absolute' : 'absolute',
    width: Platform.OS === 'web'
      ? (compact ? '70vw' : 'min(34vw, 500px)') as ViewStyle['width']
      : compact ? '70%' : '34%',
    opacity: p.dark ? (compact ? 0.16 : 0.3) : (compact ? 0.22 : 0.65),
  }]}>
    <Image source={VILLAGES[language]} contentFit="contain" contentPosition="bottom right" style={StyleSheet.absoluteFill} accessible={false} alt="" />
  </View></>;
}

export const HOME_PROMPTS = [
  { label: 'Plan my next 10 minutes', content: 'Based on my current Home plan, what should I do in the next 10 minutes?', quickAction: 'home_next' },
  { label: 'Give me the small version', content: "Give me the smallest useful version of today's plan.", quickAction: 'home_minimum' },
] as const;

const starterTones = {
  prepare: { Icon: MapPin, color: '#0369a1', darkColor: '#bae6fd', surface: '#f0f9ffe6', darkSurface: '#091e2c',
    ink: '#082f49', darkInk: '#e0f2fe', border: '#bae6fdcc', darkBorder: '#07557a', iconFill: '#e0f2fe', darkIconFill: '#0b3d58' },
  explore: { Icon: MessagesSquare, color: '#b45309', darkColor: '#fde68a', surface: '#fffbebe6', darkSurface: '#271508',
    ink: '#451a03', darkInk: '#fef3c7', border: '#fde68acc', darkBorder: '#743607', iconFill: '#fef3c7', darkIconFill: '#602c0c' },
  practice: { Icon: Sparkles, color: '#6d28d9', darkColor: '#ddd6fe', surface: '#f5f3ffe6', darkSurface: '#1a1031',
    ink: '#2e1065', darkInk: '#ede9fe', border: '#ddd6fecc', darkBorder: '#4c2192', iconFill: '#ede9fe', darkIconFill: '#3b186c' },
} as const;
const compactGreetings = {
  en: ['Hey, {name}!', 'Hey there!'],
  it: ['Ciao, {name}!', 'Ciao!'],
  de: ['Hallo, {name}!', 'Hallo!'],
  es: ['¡Hola, {name}!', '¡Hola!'],
  fr: ['Salut, {name} !', 'Salut !'],
} as const;

const nativeSuggestionSession = new Map<string, string>();
const homeArrival = L2_EXPRESSION_SEQUENCES.home_arrival;
const webHoverTransition = {
  transitionProperty: 'transform, background-color, border-color, box-shadow, color',
  transitionDuration: `${MOTION_DURATION.fast}s`,
  transitionTimingFunction: `cubic-bezier(${MOTION_EASE_OUT.join(',')})`,
} as ViewStyle;
type HomePressState = { pressed: boolean; hovered?: boolean };
let homeArrived = false;

export function CoachHome({ profile, data, name, now, availability, composer, compact, modes, disabled, showStarters = true, progressOpen, onProgressOpenChange, onPrompt, onPractice, onOpenSession, onPlanning, onCatchUp, scheduleNeedsReview }: {
  profile: Profile;
  data: HomeData | undefined;
  name?: string;
  now: number;
  availability: CoachAvailability | undefined;
  composer: ReactNode;
  compact: boolean;
  modes?: ReactNode | ((onExpressionChange: (active: boolean) => void) => ReactNode);
  progressOpen?: boolean;
  onProgressOpenChange?: (open: boolean) => void;
  onPlanning: (followUp?: PlanningFollowUp) => void;
  onCatchUp: (settings: boolean) => void;
  disabled: boolean;
  showStarters?: boolean;
  scheduleNeedsReview?: boolean;
  onPrompt: (input: TurnInput) => void;
  onReadingLab?: () => void;
  onLibrary?: () => void;
  onReadings?: () => void;
  onPractice: () => void;
  onOpenSession: (id: Id<'coachSessions'>) => void;
}) {
  const colors = useColors();
  const focused = useIsFocused();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [animateArrival] = useState(() => !homeArrived);
  const [arrivalExpression, setArrivalExpression] = useState<L2Expression | null>(
    () => animateArrival && !reduceMotion ? homeArrival[0].expression : null,
  );
  const [showPrompts, setShowPrompts] = useState(false);
  const [practiceFocused, setPracticeFocused] = useState(false);
  const [localProgressOpen, setLocalProgressOpen] = useState(false);
  const showProgress = progressOpen ?? localProgressOpen;
  const setShowProgress = onProgressOpenChange ?? setLocalProgressOpen;
  const afterProgress = useRef<(() => void) | null>(null);
  const [capture, setCapture] = useState(false);
  const [termCapture, setTermCapture] = useState(false);
  const captureNext = useRef<'term' | 'reading' | null>(null);
  const [addTime, setAddTime] = useState(false);
  const [savingTime, setSavingTime] = useState(false);
  const savingTimeRef = useRef(false);
  const [importing, setImporting] = useState(false);
  const [dismissedInvitation, setDismissedInvitation] = useState<string | null>(null);
  const [invitationStarting, setInvitationStarting] = useState(false);
  const planningInvitationTracked = useRef(false);
  const [suggestions, setSuggestions] = useState<HomeChatSuggestion[]>([]);
  const date = new Date(now);
  const local = localDateContext(date);
  const localHour = date.getHours();
  const profileId = profile.learningProfileId;
  const fullCoachAccess = !FEATURES.CALENDAR_GATED_ACCESS_ENABLED
    || !availability || availability.accessMode === 'unrestricted' || availability.state === 'available';
  const showContinue = FEATURES.REAL_WORLD_CHALLENGES_ENABLED;
  const continueAction = useQuery(api.domains.learning_plan.challenges_interface.getContinueAction,
    showContinue ? { learningProfileId: profileId, ...local } : 'skip');
  const planning = useQuery(api.domains.learning_plan.planning_interface.get, FEATURES.COORDINATED_LEARNING_PLAN_ENABLED
    ? { learningProfileId: profileId, includeConversation: false } : 'skip');
  const showPlanningInvitation = data !== undefined && planning != null && !planning.agreement?.agreed;
  const firstName = name && !name.includes('@') ? name.trim().split(/[\s._-]+/)[0] || null : null;
  const invitation = useCoachHomeInvitation({
    profileId, language: profile.learningLanguage, level: profile.proficiencyLevel, name,
    enabled: FEATURES.PROACTIVE_HOME_INVITATIONS_ENABLED && focused,
  });
  const activeInvitation = invitation?.templateId === dismissedInvitation || showPrompts ? null : invitation;

  useEffect(() => { homeArrived = true; }, []);
  useEffect(() => {
    if (!animateArrival) return;
    let elapsed = homeArrival[0].holdMs;
    const timers = homeArrival.slice(1).map(({ expression, holdMs }) => {
      const timer = setTimeout(() => setArrivalExpression(expression), elapsed);
      elapsed += holdMs;
      return timer;
    });
    const settle = setTimeout(() => setArrivalExpression(null), elapsed);
    return () => { timers.forEach(clearTimeout); clearTimeout(settle); };
  }, [animateArrival]);
  useEffect(() => {
    if (!focused || !showPlanningInvitation || planningInvitationTracked.current) return;
    planningInvitationTracked.current = true;
    createWideEvent('plan_with_l2_interaction').setUser(profileId).set('plan.interaction', 'home_invitation_shown')
      .set('surface.kind', 'chat_home').success().emit();
  }, [focused, profileId, showPlanningInvitation]);
  useEffect(() => {
    const options = { language: profile.learningLanguage, proficiencyLevel: profile.proficiencyLevel };
    try {
      setSuggestions(homeChatSuggestionsForSession({
        ...options, learningProfileId: profileId, interests: profile.interests,
        sessionStorage: Platform.OS === 'web' ? globalThis.sessionStorage : {
          getItem: key => nativeSuggestionSession.get(key) ?? null,
          setItem: (key, value) => { nativeSuggestionSession.set(key, value); },
        },
        persistentStorage: { getItem: localValue.get, setItem: localValue.set },
      }));
    } catch {
      setSuggestions(selectHomeChatSuggestions(profile.interests, options));
    }
  }, [profile.interests, profile.learningLanguage, profile.proficiencyLevel, profileId]);

  const language = LANGUAGES[profile.learningLanguage];
  const greeting = data ? selectHomeGreeting({
    firstName,
    language: profile.learningLanguage,
    battery: data.learningPlan.languageBattery,
    todayActivity: data.todayActivity,
    daysSinceActivity: data.daysSinceActivity,
    localDateKey: local.localDate,
    localDay: date.getDay(),
    localHour,
  }) : null;
  const phrase = greeting && resolveChatHomeGreeting(greeting.copyId, profile.learningLanguage, profile.proficiencyLevel ?? 1);
  const restingSpeech = FEATURES.CALENDAR_GATED_ACCESS_ENABLED && availability && !fullCoachAccess
    ? coachAvailabilitySpeech(availability) : null;
  let greetingText = phrase ? fillGreetingPlaceholders(phrase.text, {
    lang: phrase.languageTag ? language.nativeLabel : language.label, name: firstName,
  }) : `A little ${language.label}?`;
  if (compact && phrase && greetingText.length > 35) {
    greetingText = fillGreetingPlaceholders(compactGreetings[phrase.languageTag ?? 'en'][firstName ? 0 : 1], { name: firstName, lang: language.label });
  }
  const faceSize = compact ? Math.max(80, Math.min(96, Math.round(height * .103))) : desktopHomeLayout.faceSize;
  const spacing = desktopHomeSpacing(height, showContinue);
  const desktopGreetingSize = Math.min(29.6, Math.max(20, width * .0225));
  const desktopGreetingHeight = desktopGreetingSize * 1.12;
  const shortDesktop = Platform.OS === 'web' && !compact && height <= 840;
  const trimForContinue = showContinue && height <= 940;
  const inlineProgress = compact || shortDesktop || trimForContinue;
  const desktopWeb = Platform.OS === 'web' && !compact;
  const settledExpression = scheduleNeedsReview ? 'thinking' : !fullCoachAccess ? 'sleepy' : data ? selectHomeCompanionExpression({
    battery: data.learningPlan.languageBattery,
    todayActivity: data.todayActivity,
    daysSinceActivity: data.daysSinceActivity,
    termCount: data.termCount,
    completedPieces: data.completedPieces,
    unreadDelivered: data.unreadDelivered,
    localHour,
  }) : 'happy';
  const homeExpression = practiceFocused ? 'excited' : activeInvitation ? 'happy'
    : (focused && !reduceMotion ? arrivalExpression : null) ?? settledExpression;
  const hoverTransition = Platform.OS === 'web' && !reduceMotion && webHoverTransition;
  const animation = reduceMotion ? FadeIn : FadeInDown;
  const arrival = (offset: number) => animateArrival
    ? animation.duration(motionTiming('ui').duration).easing(motionTiming('ui').easing).delay(reduceMotion ? 0 : offset) : undefined;

  function dismissInvitation(source: 'mascot_open' | 'dismiss_button') {
    if (!activeInvitation) return;
    invitationEvent(profileId, activeInvitation, source === 'mascot_open' ? 'superseded' : 'dismissed')
      .set('proactive_invitation.disposition_source', source).success().emit();
    setDismissedInvitation(activeInvitation.templateId);
  }

  function sendStarter(message: string, index: number) {
    createWideEvent('chat_suggestion_select').setUser(profileId).set('suggestion.source', 'home')
      .set('suggestion.index', index).set('coach.session_id', 'new').success().emit();
    onPrompt({ content: message });
  }

  return (
    <View {...(desktopWeb ? { dataSet: { desktopCoachHome: '' } } : {})}
      style={[styles.home, compact ? styles.compactHome : styles.desktopHome,
        !compact && trimForContinue && { paddingTop: 18, paddingBottom: 12 }]}>
      {desktopWeb && <style href="l2-desktop-coach-home" precedence="default">
        {'[data-desktop-coach-home] { justify-content: safe center; }'}
      </style>}

      <View style={[styles.hero, !compact && { gap: spacing.related, marginBottom: spacing.section }]}>
        <Animated.View entering={arrival(0)} style={styles.presence}>
          <Pressable nativeID={focused ? "l2-expo-home-face" : undefined} accessibilityRole="button" accessibilityLabel="Ask L2 about today" accessibilityState={{ expanded: showPrompts || !!activeInvitation }}
            disabled={invitationStarting} onPress={() => {
              dismissInvitation('mascot_open');
              setShowPrompts(open => !open);
            }}
            style={({ pressed }) => [styles.faceButton, {
              width: faceSize, height: faceSize,
              transform: pressed && !reduceMotion ? [{ scale: .97 }] : undefined,
            }]}>
            {FEATURES.COACH_FACE_ENABLED ? <HomeFace size={faceSize} expression={homeExpression} animated={focused} />
              : <Image source={FACE} style={{ width: faceSize, height: faceSize }} accessible={false} alt="" />}
          </Pressable>
          {activeInvitation && <ProactiveInvitationCard key={activeInvitation.templateId} invitation={activeInvitation}
            profileId={profileId} faceSize={faceSize} onBusyChange={setInvitationStarting} onOpen={id => {
              setDismissedInvitation(activeInvitation.templateId);
              onOpenSession(id);
            }} onDismiss={() => dismissInvitation('dismiss_button')} />}
          {showPrompts && <CoachHomeBubble faceSize={faceSize} onDismiss={() => setShowPrompts(false)} closeLabel="Close L2 suggestions">
            <Label style={styles.bubbleTitle}>What should we do?</Label>
            {HOME_PROMPTS.map(({ label, ...prompt }) => <Pressable key={label} accessibilityRole="button"
              disabled={disabled} onPress={() => { setShowPrompts(false); onPrompt({ ...prompt, homeContext: local }); }}
              style={({ pressed }) => [styles.promptRow, { borderColor: colors.border, opacity: disabled ? .55 : 1,
                backgroundColor: pressed ? colors.mutedSurface : undefined }]}>
              <Label style={styles.promptText}>{label}</Label>
              <ArrowRight size={14} color={colors.muted} />
            </Pressable>)}
          </CoachHomeBubble>}
        </Animated.View>
        <Animated.View entering={arrival(40)} style={styles.greetingWrap}>
          {phrase ? <HomeGreeting text={greetingText} english={phrase.languageTag ? fillGreetingPlaceholders(phrase.english, {
            name: firstName, lang: language.label,
          }) : undefined} language={phrase.languageTag ?? undefined} compact={compact}
            fontSize={desktopGreetingSize} lineHeight={desktopGreetingHeight} />
            : <Label variant="heading" style={styles.greeting}>{greetingText}</Label>}
        </Animated.View>
        {restingSpeech && <Animated.View entering={arrival(100)} style={[styles.restingSpeech, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {availability?.scheduleRequired ? <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/onboarding', params: { edit: 'coachSchedule' } })}>
            <Label variant="caption" color={colors.accent}>{restingSpeech}</Label>
          </Pressable> : <Label variant="caption">{restingSpeech}</Label>}
        </Animated.View>}
        {showPlanningInvitation && <Pressable accessibilityRole="button" onPress={() => {
          createWideEvent('plan_with_l2_interaction').setUser(profileId).set('plan.interaction', 'home_invitation_opened')
            .set('surface.kind', 'chat_home').success().emit();
          onPlanning();
        }} style={[styles.planInvitation, !compact && showContinue && styles.planInvitationWithContinue,
          { backgroundColor: colors.accentSurface, borderColor: colors.border }]}>
          <View style={styles.invitationCopy}>
            <Label style={styles.invitationTitle}>Not sure what to practice?</Label>
            <Label variant="caption" style={styles.invitationDescription}>Let’s figure it out together.</Label>
          </View>
          <View style={[styles.invitationAction, { backgroundColor: colors.accent }]}>
            <Label color={colors.onAccent} style={styles.invitationTitle}>Find my next step</Label>
            <ArrowRight size={14} color={colors.onAccent} />
          </View>
        </Pressable>}
      </View>
      {!compact && composer}
      <View style={compact ? styles.compactSections : { marginTop: spacing.related }}>
        {showContinue && <ContinueCard action={continueAction} compact={compact} gapAfter={compact ? 0 : spacing.related} />}
        {showStarters && !disabled && suggestions.length > 0 && (compact
          ? <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
            accessibilityRole="group" accessibilityLabel="Ideas to start a conversation. Select to send."
            style={styles.startersScroll} contentContainerStyle={styles.starters}>
            {suggestions.map((suggestion, index) => <Starter key={suggestion.message} {...suggestion} compact onPress={() => sendStarter(suggestion.message, index)} />)}
          </ScrollView>
          : <View accessibilityRole="group" accessibilityLabel="Ideas to start a conversation. Select to send."
            style={[styles.starters, styles.desktopStarters]}>
            {suggestions.map((suggestion, index) => <Starter key={suggestion.message} {...suggestion}
              compact={false} onPress={() => sendStarter(suggestion.message, index)} />)}
          </View>)}
        <Animated.View entering={arrival(80)} style={[styles.links, !compact && [styles.desktopLinks,
          { paddingTop: spacing.section, paddingBottom: trimForContinue ? 0 : 8 }]]}>
          <HomeLink label="Capture" icon={Plus} compact={compact} onPress={() => setCapture(true)} />
          <HomeLink label="Add time" icon={Headphones} compact={compact} disabled={!data} onPress={() => setAddTime(true)} />
          <HomeLink label="Practice words" icon={Dumbbell} compact={compact} onPress={onPractice} />
        </Animated.View>
        {fullCoachAccess && <View style={!compact && { marginTop: spacing.section }}>
          {typeof modes === 'function' ? modes(setPracticeFocused) : modes}
        </View>}
        <Pressable nativeID="l2-home-progress-trigger" accessibilityRole="button" accessibilityState={{ expanded: showProgress }} onPress={() => setShowProgress(true)}
          style={({ pressed, hovered }: HomePressState) => [styles.progressLink, hoverTransition,
            !inlineProgress && styles.progressLinkWide,
            !compact && { marginTop: shortDesktop && !trimForContinue ? 6 : spacing.major }, {
              backgroundColor: pressed || hovered ? colors.mutedSurface : undefined,
              transform: hovered && !pressed && !reduceMotion ? [{ translateY: -1 }] : undefined,
            }]}>
          {({ pressed, hovered }: HomePressState) => {
            const ink = pressed || hovered ? colors.text : colors.muted;
            return <>
              <Label color={ink} style={[styles.progressText, !compact && styles.desktopProgressText]}>Your progress</Label>
              <ArrowDown size={16} color={ink} />
            </>;
          }}
        </Pressable>
      </View>
      {compact && composer}
      <Sheet open={capture} title="What do you want to capture?" variant="adaptive" onClose={() => setCapture(false)}
        onClosed={() => {
          const next = captureNext.current;
          captureNext.current = null;
          if (next === 'term') setTermCapture(true);
          if (next === 'reading') setImporting(true);
        }}>
        <Label variant="muted">Add something you want to learn or read.</Label>
        <View style={styles.captureOptions}>
          <CaptureChoice title="Capture term" detail="A word or phrase" Icon={Type} onPress={() => {
            captureNext.current = 'term'; setCapture(false);
          }} />
          {FEATURES.READING_IMPORT_ENABLED && <CaptureChoice title="Add reading" detail="Photos, text, or PDF" Icon={BookOpen} onPress={() => {
            captureNext.current = 'reading'; setCapture(false);
          }} />}
        </View>
      </Sheet>
      {termCapture && <TermEditor open learningProfileId={profileId} onCancel={() => setTermCapture(false)}
        onSave={() => setTermCapture(false)} />}
      {FEATURES.READING_IMPORT_ENABLED && <ReadingImport open={importing} learningProfileId={profileId} onClose={() => setImporting(false)} onDismissDraft={() => { captureNext.current = null; }} onImported={id => {
        setImporting(false); router.push({ pathname: '/reading/[id]', params: { id } });
      }} />}
      <Sheet open={addTime} title="Add time" variant="adaptive" dismissible={!savingTime}
        onClose={() => { if (!savingTimeRef.current) setAddTime(false); }}>
        {data && <ExposureForm learningProfileId={profileId} summary={data.learningPlan.outsideL2}
          onSavingChange={saving => { savingTimeRef.current = saving; setSavingTime(saving); }} onSaved={() => setAddTime(false)} />}
      </Sheet>
      <HomeSheet open={showProgress} pullFromHome onPullOpen={() => setShowProgress(true)}
        title={FEATURES.DAILY_DELIVERY_ENABLED ? 'Your progress' : 'Plan & Progress'} closeLabel="Close learning progress" onClose={() => setShowProgress(false)}
        heading={Platform.OS === 'web' && !compact ? <></> : undefined}
        bodyStyle={Platform.OS === 'web' && !compact ? styles.progressSheetBody : undefined}
        onClosed={() => {
          const navigate = afterProgress.current;
          afterProgress.current = null;
          navigate?.();
        }}>
        <LearningProgressCard learningProfileId={profileId} onNavigate={navigateFromProgress} onPlanning={onPlanning} onCatchUp={onCatchUp} />
      </HomeSheet>
    </View>
  );

  function navigateFromProgress(navigate: () => void) {
    if (afterProgress.current) return;
    afterProgress.current = navigate;
    setShowProgress(false);
  }
}

function ContinueCard({ action, compact, gapAfter }: { action?: ContinueAction; compact: boolean; gapAfter: number }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const cta = compact ? 'Continue' : action?.ctaLabel;
  function open() {
    const intent = readCardJson<ContinueRoute>(action?.routeIntentJson);
    switch (intent?.kind) {
      case 'challenge_step':
        router.push({ pathname: '/chat', params: {
          challengeKey: intent.challengeKey, challengeEdition: String(intent.edition), challengeStep: intent.stepKey, fromHome: '1',
        } });
        break;
      case 'start_challenge':
        router.push({ pathname: '/library', params: { tab: 'challenges', challengeKey: intent.challengeKey } });
        break;
      case 'everyday_1000':
        if (intent.action === 'view_journey') router.push({ pathname: '/library', params: { view: 'everyday' } });
        else router.push({ pathname: '/practice', params: { scope: 'everyday_1000', mode: 'smart', size: String(intent.size ?? 10) } });
        break;
      case 'practice':
        router.push({ pathname: '/practice', params: { scope: 'all', mode: 'smart', size: String(intent.size) } });
        break;
      default:
        router.push({ pathname: '/library', params: { tab: 'challenges' } });
    }
  }
  return <Card style={[styles.continueCard, { marginBottom: gapAfter }]}>
    <View style={styles.continueCopy}>
      <View style={styles.continueHeader}>
        <Label variant="caption" style={styles.continueEyebrow}>Continue</Label>
        <Label numberOfLines={1} style={styles.continueTitle}>{action?.title ?? 'Finding your next step…'}</Label>
      </View>
      {action && <Label variant="caption" numberOfLines={1}>{action.subtitle}</Label>}
    </View>
    {action && <Pressable accessibilityRole="button" accessibilityLabel={cta} onPress={open}
      style={({ pressed, hovered }: HomePressState) => [styles.continueAction,
        Platform.OS === 'web' && !reduceMotion && webHoverTransition, {
          backgroundColor: pressed || hovered ? colors.accentSoft : colors.accentSurface,
          transform: hovered && !pressed && !reduceMotion ? [{ translateY: -1 }] : undefined,
        }]}>
      <Label color={colors.accent} style={styles.continueActionLabel}>{cta}</Label>
      <ArrowRight size={16} color={colors.accent} aria-hidden />
    </Pressable>}
  </Card>;
}

let typesetNative = false;

function HomeGreeting({ text, english, language, compact, fontSize, lineHeight }: {
  text: string; english?: string; language?: string; compact: boolean; fontSize: number; lineHeight: number;
}) {
  const [typeset] = useState(() => {
    if (Platform.OS !== 'web') return !typesetNative;
    try { return typeof window !== 'undefined' && sessionStorage.getItem('l2:home-greeting-typeset') !== '1'; }
    catch { return false; }
  });
  const reduced = useReducedMotion();
  const colors = useColors();
  const title = useRef<React.ComponentRef<typeof Text>>(null);
  useLayoutEffect(() => {
    if (typeof HTMLElement !== 'undefined' && title.current instanceof HTMLElement) {
      if (english) title.current.title = english;
      else title.current.removeAttribute('title');
    }
  }, [english]);
  useEffect(() => {
    if (Platform.OS !== 'web') typesetNative = true;
    else if (typeset) {
      try { sessionStorage.setItem('l2:home-greeting-typeset', '1'); } catch { /* The greeting still renders. */ }
    }
  }, [typeset]);
  return <Text ref={title} accessibilityRole="header" accessibilityLabel={text} accessibilityLanguage={language}
    numberOfLines={compact ? undefined : 1} style={[styles.greeting, { color: colors.text },
      !compact && { fontSize, lineHeight, letterSpacing: -.045 * fontSize }]}>
    {typeset && !reduced ? text.split(' ').map((word, index) =>
      <Animated.Text key={index} entering={FadeIn.duration(240).delay(65 + index * 44)}>{index ? ' ' : ''}{word}</Animated.Text>) : text}
  </Text>;
}

function Starter({ message, intent, compact, onPress }: HomeChatSuggestion & {
  compact: boolean; onPress: () => void;
}) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const tone = starterTones[intent];
  const { Icon } = tone;
  const borderColor = colors.dark ? tone.darkBorder : tone.border;
  const iconColor = colors.dark ? tone.darkColor : tone.color;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Send: ${message}`} onPress={onPress}
    style={({ pressed, hovered }: HomePressState) => [styles.starter, compact ? styles.compactStarter : styles.wideStarter,
      Platform.OS === 'web' && !reduceMotion && webHoverTransition, {
        borderColor: hovered ? iconColor : borderColor,
        backgroundColor: pressed ? colors.accentSurface : colors.dark ? tone.darkSurface : tone.surface,
        boxShadow: hovered && !pressed ? '0 4px 12px #11182712' : undefined,
        transform: hovered && !pressed && !reduceMotion ? [{ translateY: -1 }] : undefined,
      }]}>
    <View style={[styles.starterIcon, !compact && styles.desktopStarterIcon, { backgroundColor: colors.dark ? tone.darkIconFill : tone.iconFill }]}>
      <Icon size={16} color={iconColor} />
    </View>
    <Label color={colors.dark ? tone.darkInk : tone.ink} style={[styles.starterText, !compact && styles.desktopStarterText]}>{message}</Label>
  </Pressable>;
}

function HomeLink({ label, icon: Icon, compact, disabled, onPress }: {
  label: string; icon: typeof BookOpen; compact: boolean; disabled?: boolean; onPress: () => void;
}) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const stacked = useWindowDimensions().width < 360;
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed, hovered }: HomePressState) => [styles.link, compact ? styles.compactLink : styles.desktopLink,
      stacked && styles.stackedLink, Platform.OS === 'web' && !reduceMotion && webHoverTransition, {
        backgroundColor: pressed ? colors.mutedSurface : colors.card,
        borderColor: hovered ? `color-mix(in oklch, ${colors.text} 18%, ${colors.border})` : colors.border,
        boxShadow: hovered && !pressed ? '0 5px 14px #11182712' : compact ? undefined : '0 3px 10px #1118270b',
        transform: hovered && !pressed && !reduceMotion ? [{ translateY: -1 }] : undefined,
        opacity: disabled ? .5 : 1,
      }]}>
    <Icon color={colors.text} size={compact ? 16 : 18} />
    <Label numberOfLines={1} style={[styles.linkLabel, !compact && styles.desktopLinkLabel]}>{label}</Label>
  </Pressable>;
}

function CaptureChoice({ title, detail, Icon, onPress }: { title: string; detail: string; Icon: typeof BookOpen; onPress: () => void }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.captureChoice, { borderColor: colors.border, backgroundColor: pressed ? colors.mutedSurface : colors.card }]}>
    <View style={[styles.captureIcon, { backgroundColor: colors.accentSoft }]}><Icon color={colors.accent} size={24} /></View>
    <Label style={styles.captureTitle}>{title}</Label>
    <Label variant="caption" style={styles.linkLabel}>{detail}</Label>
  </Pressable>;
}

export function Suggestion({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.suggestion, {
      borderColor: colors.border,
      backgroundColor: pressed ? colors.accentSoft : colors.card,
      opacity: disabled ? 0.55 : 1,
    }]}>
      <Label variant="caption">{label}</Label>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  home: { flexGrow: 1 },
  desktopHome: { justifyContent: Platform.OS === 'web' ? undefined : 'center', paddingTop: 32, paddingBottom: 16 },
  // The compact writer and navigation dock have their own space below this scroller.
  compactHome: { gap: 10, paddingTop: 12, paddingBottom: 16 },
  compactSections: { flexGrow: 1, justifyContent: 'space-evenly', gap: 12 },
  hero: { alignItems: 'center', gap: 14 },
  presence: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  faceButton: { zIndex: 2, flexShrink: 0, borderRadius: 64 },
  art: { aspectRatio: 1.5, maxWidth: 500, bottom: 0, right: 0, zIndex: 0 },
  greetingWrap: { maxWidth: '100%' },
  restingSpeech: { maxWidth: 360, borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9 },
  greeting: { textAlign: 'center', fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 25, letterSpacing: -.8 },
  bubbleTitle: { paddingTop: 10, paddingRight: 42, paddingBottom: 6, fontFamily: 'Inter-Bold', fontSize: 12, lineHeight: 17 },
  promptRow: { minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, paddingRight: 16, gap: 8 },
  promptText: { flexShrink: 1, fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 17 },
  planInvitation: { alignSelf: 'center', maxWidth: 560, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, padding: 12 },
  planInvitationWithContinue: { paddingVertical: 8 },
  invitationCopy: { flexShrink: 1 },
  invitationTitle: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16 },
  invitationDescription: { fontSize: 12, lineHeight: 16 },
  invitationAction: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 6 },
  continueCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 14,
    paddingVertical: continueRowLayout.paddingY, boxShadow: '0 1px 3px #1118270a' },
  continueCopy: { flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 2 },
  continueHeader: { flexDirection: 'row', alignItems: 'baseline', gap: 8, minWidth: 0 },
  continueEyebrow: { textTransform: 'uppercase', letterSpacing: 0.6 },
  continueTitle: { flexShrink: 1, fontFamily: 'Inter-Bold', fontSize: 15, lineHeight: 20 },
  continueAction: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6,
    minHeight: continueRowLayout.actionHeight, borderRadius: 18, paddingHorizontal: 14 },
  continueActionLabel: { fontFamily: 'Inter-SemiBold', fontSize: 13, lineHeight: 18 },
  startersScroll: { flexGrow: 0 },
  starters: { flexDirection: 'row', gap: 8 },
  desktopStarters: { gap: 12, paddingHorizontal: 4, paddingVertical: 4, marginBottom: 8 },
  starter: { minHeight: 64, paddingHorizontal: 12, paddingVertical: 8, gap: 10, borderWidth: 1, borderRadius: 17,
    flexDirection: 'row', alignItems: 'center' },
  compactStarter: { width: 240 },
  wideStarter: { flex: 1, minWidth: 0, minHeight: 72, borderRadius: 16, paddingVertical: 12 },
  starterIcon: { width: 24, height: 24, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  desktopStarterIcon: { width: 32, height: 32, borderRadius: 12 },
  starterText: { flex: 1, fontFamily: 'Inter-Medium', fontSize: 12, lineHeight: 17 },
  desktopStarterText: { lineHeight: 19.5 },
  progressLink: { minHeight: 44, paddingHorizontal: 12, borderRadius: 16, alignSelf: 'center', alignItems: 'center',
    justifyContent: 'center', flexDirection: 'row', gap: 6 },
  progressLinkWide: { flexDirection: 'column', gap: 8, paddingHorizontal: 20, paddingVertical: 14 },
  progressText: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16 },
  desktopProgressText: { fontSize: 13, lineHeight: 18 },
  progressSheetBody: { maxWidth: 840 },
  suggestion: { minHeight: 42, justifyContent: 'center', flexShrink: 1, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  links: { flexDirection: 'row', gap: 4 },
  desktopLinks: { justifyContent: 'center', gap: 20 },
  link: { minWidth: 0, minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingHorizontal: 4, borderRadius: 16 },
  compactLink: { flex: 1, gap: 4, paddingHorizontal: 2 },
  stackedLink: { flexDirection: 'column', gap: 4 },
  desktopLink: { minHeight: 46, paddingHorizontal: 16, gap: 8, borderWidth: 1, borderRadius: 15 },
  linkLabel: { flexShrink: 1, textAlign: 'center', fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 15 },
  desktopLinkLabel: { flexShrink: 0, fontSize: 13, lineHeight: 18 },
  captureOptions: { flexDirection: 'row', gap: 12 },
  captureChoice: { minHeight: 128, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderWidth: 1, borderRadius: 16 },
  captureIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  captureTitle: { textAlign: 'center', fontFamily: 'Inter-SemiBold' },
});
