import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { useQuery } from 'convex/react';
import { Image } from 'expo-image';
import { router, useIsFocused, useRouter } from 'expo-router';
import { BookOpen, Check, ChevronRight, Headphones, ListChecks, MapPin, MessagesSquare, Play, Plus, Sparkles, Type } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import { Label, useColors } from '@/components/ui';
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
import { invitationEvent, ProactiveInvitationCard, useCoachHomeInvitation } from './proactive-invitation';
import { activityIcons, nextPlannedActivity, openActivity, useEnsureToday } from '@/domains/learning-plan/today-activities';
import { coachAvailabilitySpeech } from '@l2/domains/coach-access/availability-presentation';
import { Sheet } from '@/components/sheet';
import { ExposureForm } from '@/domains/learning-plan/exposure-form';
import { ReadingImport } from '@/domains/reading/reading-import';
import { TermEditor } from '@/domains/vocabulary/term-editor';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import { localValue } from '@/platform/storage/local-value';
import { motionTiming } from '@/theme/motion';
import { desktopHomeLayout } from './home-layout';
import { L2_EXPRESSION_SEQUENCES } from '@l2/platform/sensory/expression-events';
import type { L2Expression } from '@l2/platform/sensory/model';
import { MOTION_DURATION, MOTION_EASE_OUT } from '@l2/platform/sensory/motion';
import { HomeFace } from './home-art';
import { LanguageGlyphs } from '@/components/language-glyphs';
import { goToTab } from '@/shell/navigation';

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

const starterTones = {
  prepare: { Icon: MapPin, color: '#0369a1', darkColor: '#bae6fd', surface: '#f0f9ffe6', darkSurface: '#091e2c',
    ink: '#082f49', darkInk: '#e0f2fe', border: '#bae6fdcc', darkBorder: '#07557a', iconFill: '#e0f2fe', darkIconFill: '#0b3d58' },
  explore: { Icon: MessagesSquare, color: '#b45309', darkColor: '#fde68a', surface: '#fffbebe6', darkSurface: '#271508',
    ink: '#451a03', darkInk: '#fef3c7', border: '#fde68acc', darkBorder: '#743607', iconFill: '#fef3c7', darkIconFill: '#602c0c' },
  practice: { Icon: Sparkles, color: '#6d28d9', darkColor: '#ddd6fe', surface: '#f5f3ffe6', darkSurface: '#1a1031',
    ink: '#2e1065', darkInk: '#ede9fe', border: '#ddd6fecc', darkBorder: '#4c2192', iconFill: '#ede9fe', darkIconFill: '#3b186c' },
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

/**
 * Home is where the learner talks with L2. It shows the face and one line
 * from L2, the next activity from Today's plan, the two things people open
 * the app to do outside a session (Capture, Add time), and the composer with
 * a few ways to start. Everything else to do lives in Practice, and the full
 * day lives in Plan.
 */
export function CoachHome({ profile, data, name, now, availability, composer, compact, disabled, showStarters = true, onPrompt, onOpenSession, onFacePress, scheduleNeedsReview }: {
  profile: Profile;
  data: HomeData | undefined;
  name?: string;
  now: number;
  availability: CoachAvailability | undefined;
  composer: ReactNode;
  compact: boolean;
  disabled: boolean;
  showStarters?: boolean;
  scheduleNeedsReview?: boolean;
  onPrompt: (input: TurnInput) => void;
  onOpenSession: (id: Id<'coachSessions'>) => void;
  onFacePress: () => void;
}) {
  const focused = useIsFocused();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [animateArrival] = useState(() => !homeArrived);
  const [arrivalExpression, setArrivalExpression] = useState<L2Expression | null>(
    () => animateArrival && !reduceMotion ? homeArrival[0].expression : null,
  );
  const [capture, setCapture] = useState(false);
  const [termCapture, setTermCapture] = useState(false);
  const captureNext = useRef<'term' | 'reading' | null>(null);
  const [addTime, setAddTime] = useState(false);
  const [savingTime, setSavingTime] = useState(false);
  const savingTimeRef = useRef(false);
  const [importing, setImporting] = useState(false);
  const [dismissedInvitation, setDismissedInvitation] = useState<string | null>(null);
  const [invitationStarting, setInvitationStarting] = useState(false);
  const [suggestions, setSuggestions] = useState<HomeChatSuggestion[]>([]);
  const date = new Date(now);
  const local = localDateContext(date);
  const localHour = date.getHours();
  const profileId = profile.learningProfileId;
  const fullCoachAccess = !FEATURES.CALENDAR_GATED_ACCESS_ENABLED
    || !availability || availability.accessMode === 'unrestricted' || availability.state === 'available';
  const firstName = name && !name.includes('@') ? name.trim().split(/[\s._-]+/)[0] || null : null;
  const invitation = useCoachHomeInvitation({
    profileId, language: profile.learningLanguage, level: profile.proficiencyLevel, name,
    enabled: FEATURES.PROACTIVE_HOME_INVITATIONS_ENABLED && focused,
  });
  const activeInvitation = invitation?.templateId === dismissedInvitation ? null : invitation;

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
  const greetingText = phrase ? fillGreetingPlaceholders(phrase.text, {
    lang: phrase.languageTag ? language.nativeLabel : language.label, name: firstName,
  }) : `A little ${language.label}?`;
  const faceSize = compact ? Math.max(80, Math.min(96, Math.round(height * .103))) : desktopHomeLayout.faceSize;
  const settledExpression = scheduleNeedsReview ? 'thinking' : !fullCoachAccess ? 'sleepy' : data ? selectHomeCompanionExpression({
    battery: data.learningPlan.languageBattery,
    todayActivity: data.todayActivity,
    daysSinceActivity: data.daysSinceActivity,
    termCount: data.termCount,
    completedPieces: data.completedPieces,
    unreadDelivered: data.unreadDelivered,
    localHour,
  }) : 'happy';
  const homeExpression = activeInvitation ? 'happy' : (focused && !reduceMotion ? arrivalExpression : null) ?? settledExpression;
  const animation = reduceMotion ? FadeIn : FadeInDown;
  const arrival = (offset: number) => animateArrival
    ? animation.duration(motionTiming('ui').duration).easing(motionTiming('ui').easing).delay(reduceMotion ? 0 : offset) : undefined;

  function sendStarter(message: string, index: number) {
    createWideEvent('chat_suggestion_select').setUser(profileId).set('suggestion.source', 'home')
      .set('suggestion.index', index).set('coach.session_id', 'new').success().emit();
    onPrompt({ content: message });
  }

  const starterCards = suggestions.map((suggestion, index) => <Starter key={suggestion.message} {...suggestion} wide={!compact}
    onPress={() => sendStarter(suggestion.message, index)} />);
  const startersLabel = 'Ideas to start a conversation. Select to send.';
  // Phones scroll the row sideways; desktop lays the cards out in a plain row, so their hover lift is not clipped.
  const starters = showStarters && !disabled && suggestions.length > 0 && (compact
    ? <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      accessibilityRole="group" accessibilityLabel={startersLabel} style={styles.startersScroll} contentContainerStyle={styles.starters}>
      {starterCards}
    </ScrollView>
    : <View accessibilityRole="group" accessibilityLabel={startersLabel} style={[styles.starters, styles.desktopStarters]}>{starterCards}</View>);
  const upNext = <UpNext learningProfileId={profileId} data={data} availability={availability} />;
  const links = <View style={[styles.links, !compact && styles.desktopLinks]}>
    <HomeLink label="Capture" icon={Plus} compact={compact} onPress={() => setCapture(true)} />
    <HomeLink label="Add time" icon={Headphones} compact={compact} disabled={!data} onPress={() => setAddTime(true)} />
  </View>;

  return (
    <View style={[styles.home, compact ? styles.compactHome : styles.desktopHome]}>
      <View style={[styles.hero, !compact && styles.desktopHero]}>
        <Animated.View entering={arrival(0)} style={styles.presence}>
          <Pressable nativeID={focused ? "l2-expo-home-face" : undefined} accessibilityRole="button" accessibilityLabel="Talk with L2"
            disabled={invitationStarting} onPress={onFacePress}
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
            }} onDismiss={() => {
              invitationEvent(profileId, activeInvitation, 'dismissed').set('proactive_invitation.disposition_source', 'dismiss_button').success().emit();
              setDismissedInvitation(activeInvitation.templateId);
            }} />}
        </Animated.View>
        {/* An invitation is L2's line; the greeting would be a second hello. */}
        {!activeInvitation && <Animated.View entering={arrival(40)} style={styles.greetingWrap}>
          {phrase ? <HomeGreeting text={greetingText} english={phrase.languageTag ? fillGreetingPlaceholders(phrase.english, {
            name: firstName, lang: language.label,
          }) : undefined} language={phrase.languageTag ?? undefined} compact={compact} />
            : <Label variant="heading" style={styles.greeting}>{greetingText}</Label>}
        </Animated.View>}
        {!!restingSpeech && <Animated.View entering={arrival(100)} style={styles.restingSpeech}>
          {availability?.scheduleRequired ? <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/onboarding', params: { edit: 'coachSchedule' } })}>
            <Label variant="caption" color={undefined}>{restingSpeech}</Label>
          </Pressable> : <Label variant="caption">{restingSpeech}</Label>}
        </Animated.View>}
      </View>
      {compact ? <>
        <Animated.View entering={arrival(80)} style={styles.compactSections}>
          {upNext}
          {links}
        </Animated.View>
        <View style={styles.rest} />
        {starters}
      </> : <>
        {composer}
        {starters}
        <Animated.View entering={arrival(80)} style={styles.desktopLower}>
          <View style={styles.fill}>{upNext}</View>
          {links}
        </Animated.View>
      </>}
      <Sheet open={capture} title="What do you want to capture?" variant="adaptive" onClose={() => setCapture(false)}
        onClosed={() => {
          const next = captureNext.current;
          captureNext.current = null;
          if (next === 'term') setTermCapture(true);
          if (next === 'reading') setImporting(true);
        }}>
        <Label variant="muted">Save something you want to learn or read.</Label>
        <View style={styles.captureOptions}>
          <CaptureChoice title="A word or phrase" detail="Save it to your Library" Icon={Type} onPress={() => {
            captureNext.current = 'term'; setCapture(false);
          }} />
          {FEATURES.READING_IMPORT_ENABLED && <CaptureChoice title="A reading" detail="Photos, text or a PDF" Icon={BookOpen} onPress={() => {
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
    </View>
  );
}

/**
 * The one answer Home gives to "what should I do now?": the next activity on
 * Today's plan. The rest of the day is a tap away in Plan.
 */
function UpNext({ learningProfileId, data, availability }: {
  learningProfileId: Id<'learningProfiles'>; data: HomeData | undefined; availability: CoachAvailability | undefined;
}) {
  const colors = useColors();
  const nav = useRouter();
  const plan = data?.learningPlan.plan;
  const { failed } = useEnsureToday(learningProfileId, plan ?? null, data !== undefined);
  const ready = Boolean(plan && !plan.needsPublish);
  const done = plan?.completedCount ?? 0;
  const total = plan?.totalCount ?? 0;
  const next = ready ? nextPlannedActivity(plan ?? null, availability) : undefined;
  const complete = ready && total > 0 && done >= total;
  const Icon = next ? activityIcons[next.launchKind as keyof typeof activityIcons] ?? ListChecks : complete ? Check : ListChecks;
  const title = !data ? 'Getting today ready…' : next ? next.title : complete ? 'You’re done for today' : 'Today’s plan';
  const detail = next ? next.detail : complete ? 'Nicely done. Talk with L2 any time.'
    : ready ? 'The rest opens during your time with L2.' : failed ? 'Couldn’t prepare today. Open Plan to try again.'
      : data ? 'Getting today ready…' : undefined;
  const openPlan = () => goToTab('/plan');
  const start = next ? () => openActivity(nav, next) : complete ? undefined : openPlan;
  const action = next ? (next.status === 'in_progress' ? 'Resume' : 'Start') : 'Open Plan';
  // One row: the whole card starts the activity. Today's count lives in the
  // Today pill above, so the card doesn't repeat it.
  return <Pressable accessibilityRole="button" disabled={!start} onPress={start}
    accessibilityLabel={[complete ? 'Today' : 'Up next', title, detail, start && action].filter(Boolean).join('. ')}
    style={({ pressed }) => [styles.upNext, {
      backgroundColor: pressed ? colors.accentSurface : colors.card, borderColor: colors.border,
      boxShadow: colors.dark ? '0 10px 28px #00000040' : '0 10px 28px #1118270f',
    }]}>
    <View style={[styles.upNextIcon, { backgroundColor: complete ? colors.successSoft : colors.accentSoft }]}>
      <Icon size={20} color={complete ? colors.onSuccessSoft : colors.accent} />
    </View>
    <View style={styles.upNextCopy}>
      <Label variant="caption" color={complete ? colors.success : colors.accent} style={styles.upNextLabel}>{complete ? 'Today' : 'Up next'}</Label>
      <Label style={styles.upNextTitle} numberOfLines={2}>{title}</Label>
      {!!detail && <Label variant="caption" numberOfLines={1}>{detail}</Label>}
    </View>
    {start && <View style={[styles.upNextGo, { backgroundColor: next ? colors.accent : colors.mutedSurface }]}>
      {next ? <Play size={18} color={colors.onAccent} fill={colors.onAccent} /> : <ChevronRight size={18} color={colors.text} />}
    </View>}
  </Pressable>;
}

let typesetNative = false;

function HomeGreeting({ text, english, language, compact }: {
  text: string; english?: string; language?: string; compact: boolean;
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
    style={[styles.greeting, { color: colors.text }, !compact && styles.desktopGreeting]}>
    {typeset && !reduced ? text.split(' ').map((word, index) =>
      <Animated.Text key={index} entering={FadeIn.duration(motionDuration.surface).easing(motionEasing.out).delay(65 + index * 44)}>{index ? ' ' : ''}{word}</Animated.Text>) : text}
  </Text>;
}

/** A way to start a conversation, sent as the learner's first message. */
function Starter({ message, intent, wide, onPress }: HomeChatSuggestion & { wide: boolean; onPress: () => void }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const tone = starterTones[intent];
  const { Icon } = tone;
  const borderColor = colors.dark ? tone.darkBorder : tone.border;
  const iconColor = colors.dark ? tone.darkColor : tone.color;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Send: ${message}`} onPress={onPress}
    style={({ pressed, hovered }: HomePressState) => [styles.starter, wide && styles.wideStarter,
      Platform.OS === 'web' && !reduceMotion && webHoverTransition, {
        borderColor: hovered ? iconColor : borderColor,
        backgroundColor: pressed ? colors.accentSurface : colors.dark ? tone.darkSurface : tone.surface,
        boxShadow: hovered && !pressed ? '0 4px 12px #11182712' : undefined,
        transform: hovered && !pressed && !reduceMotion ? [{ translateY: -1 }] : undefined,
      }]}>
    <Icon size={15} color={iconColor} />
    {/* Phones scroll the row, so one line each; on desktop the row wraps and each idea is read whole. */}
    <Label numberOfLines={wide ? undefined : 1} color={colors.text} style={styles.starterText}>{message}</Label>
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
        boxShadow: hovered && !pressed ? '0 5px 14px #11182712' : undefined,
        transform: hovered && !pressed && !reduceMotion ? [{ translateY: -1 }] : undefined,
        opacity: disabled ? .5 : 1,
      }]}>
    <Icon color={colors.text} size={18} />
    <Label numberOfLines={1} style={styles.linkLabel}>{label}</Label>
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
  desktopHome: { justifyContent: Platform.OS === 'web' ? 'center' : 'center', paddingTop: 32, paddingBottom: 24, gap: 16 },
  // The compact composer and the tab bar have their own space below this scroller.
  compactHome: { gap: 20, paddingTop: 12, paddingBottom: 12 },
  compactSections: { gap: 12 },
  rest: { flexGrow: 1 },
  fill: { flex: 1, minWidth: 0 },
  strong: { fontFamily: 'Inter-SemiBold' },
  hero: { alignItems: 'center', gap: 14 },
  desktopHero: { marginBottom: 8 },
  presence: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  faceButton: { zIndex: 2, flexShrink: 0, borderRadius: 64 },
  art: { aspectRatio: 1.5, maxWidth: 500, bottom: 0, right: 0, zIndex: 0 },
  greetingWrap: { maxWidth: '100%' },
  restingSpeech: { maxWidth: 360 },
  // Balanced lines, so a long greeting never leaves one word on its own line.
  greeting: { textAlign: 'center', fontFamily: 'Inter-Bold', fontSize: 22, lineHeight: 28, letterSpacing: -.6, textWrap: 'balance' } as TextStyle,
  desktopGreeting: { fontSize: 30, lineHeight: 36, letterSpacing: -1.1, maxWidth: 720 },
  // Grows to the height of the Capture and Add time column beside it on desktop.
  upNext: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, paddingRight: 12, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth },
  upNextLabel: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16 },
  upNextCopy: { flex: 1, minWidth: 0, gap: 1 },
  upNextIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  upNextTitle: { fontFamily: 'Inter-SemiBold', fontSize: 16, lineHeight: 21, letterSpacing: -.2 },
  upNextGo: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  startersScroll: { flexGrow: 0 },
  starters: { flexDirection: 'row', gap: 8 },
  desktopStarters: { width: '100%' },
  wideStarter: { flex: 1, maxWidth: undefined, minHeight: 56, borderRadius: 16, paddingVertical: 8 },
  starter: { minHeight: 40, maxWidth: 360, paddingHorizontal: 14, gap: 8, borderWidth: 1, borderRadius: 20,
    flexDirection: 'row', alignItems: 'center' },
  starterText: { flexShrink: 1, fontFamily: 'Inter-Regular', fontSize: 14, lineHeight: 20 },
  suggestion: { minHeight: 42, justifyContent: 'center', flexShrink: 1, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  links: { flexDirection: 'row', gap: 10 },
  desktopLinks: { flexDirection: 'column', gap: 8 },
  link: { minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingHorizontal: 16, borderWidth: 1, borderRadius: 16 },
  compactLink: { flex: 1 },
  stackedLink: { flexDirection: 'column', gap: 4 },
  desktopLink: { justifyContent: 'flex-start', minWidth: 160 },
  linkLabel: { flexShrink: 1, textAlign: 'center', fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  desktopLower: { flexDirection: 'row', alignItems: 'stretch', gap: 12, marginTop: 16 },
  captureOptions: { flexDirection: 'row', gap: 12 },
  captureChoice: { minHeight: 128, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderWidth: 1, borderRadius: 16 },
  captureIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  captureTitle: { textAlign: 'center', fontFamily: 'Inter-SemiBold' },
});
