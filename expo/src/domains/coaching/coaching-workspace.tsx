import { useAction, useMutation, useQuery } from 'convex/react';
import { Redirect, useIsFocused, useLocalSearchParams, useNavigation, usePathname, usePreventRemove, useRouter, type ErrorBoundaryProps } from 'expo-router';
import { Bookmark, BookOpen, Images, Pencil, X } from 'lucide-react-native';
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator, AppState, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View,
} from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { Button, IconButton, Label, Waiting, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { FEATURES } from '@l2/constants/features';
import { FOCUS_QUICK_ACTION_MESSAGES, GENERAL_CONVERSATION_QUICK_ACTIONS, GENERAL_CONVERSATION_QUICK_ACTION_MESSAGES, READING_QUICK_ACTIONS } from '@l2/domains/coaching/quick-actions';
import { Sheet, type SheetAnchor } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { motionTiming } from '@/theme/motion';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import { ConversationFocusPicker } from './conversation-focus-picker';
import { CoachComposer, type ComposerHandle, type ComposerTemplate } from './coach-composer';
import { CoachHistory } from './coach-history';
import { LanguageGlyphs } from '@/components/language-glyphs';
import { CoachHome, CoachHomeBackdrop, Suggestion, useCoachHomeData } from './coach-home';
import { HomeSheet, HomeSheetViewport } from './home-sheet';
import { desktopHomeLayout } from './home-layout';
import { CoachHomeHeader } from './coach-home-header';
import { CoachTurns, LatestCoachTurn, coachLayout, useCoachTranscript } from './coach-transcript';
import { conversationLayout, conversationMask } from './conversation-layout';
import { ReadingLabSetup, ReadingLabArticle, ReadingLabDiscussion, type ReadingLabPassage } from './reading-lab';
import { StructuredActivityEntry } from './structured-entry';
import { structuredEnabled, structuredError, structuredMode, type SessionPreset, type StructuredMode } from './structured-model';
import { StructuredSession } from './structured-sessions';
import { StructuredSetup } from './structured-setup';
import { SpeakingSetup } from './structured-speaking';
import { SpeakingSession } from './structured-speaking-transcript';
import { CoachModeChooser, StructuredError, StructuredPage } from './structured-ui';
import { MAX_MESSAGE_LENGTH, newClientTurnId, useCoachConversation, type TurnInput } from './use-coach-conversation';
import { CoachAttachmentPreview, useCoachAttachments } from './coach-attachments';
import { ProductionAssistance } from './production-assistance';
import { usePersistentComposer } from './persistent-composer';
import { useCatchUpConversation, CatchUpConversationControls } from '@/domains/learning-plan/catch-up-conversation';
import { CatchUpJourney } from '@/domains/learning-plan/catch-up-screen';
import { PlanningWorkspace } from '@/domains/learning-plan/learning-plan-screen';
import { PlanRouteProfile, type PlanningParams } from '@/domains/learning-plan/plan-route';
import type { PlanningFollowUp } from '@/domains/learning-plan/plan-summary';
import { useConversationGoalCompletion } from '@l2/domains/coaching/ui/use-conversation-goal-completion';
import { LearningProgressCard } from '@/domains/learning-plan/learning-progress';
import { CoachScheduleReview, useCoachScheduleReview } from '@/domains/learning-profile/schedule-review';
import { DailyMoodArrival } from './daily-mood';
import { ReadingText } from '@/domains/reading/reading-text';
import { readingFromDoc } from '@l2/domains/reading/client/projections';
import { CONVERSATION_FOCUS_LIMITS } from '@l2/domains/coaching/policy';
import { SettingsOverlay } from '@/domains/identity/settings-screen';
import { startHomeCompanionFlight } from '@/shell/home-companion-flight';
import { appDestination, coachLinkedRoute } from '@/shell/return-destination';
import { authoredChallengeByKey, authoredOutcomeByKey } from '@l2/domains/challenges/packs';
import type { AuthoredChallenge, AuthoredChallengeStep } from '@l2/domains/challenges/model';
import { runWithOneTransientRetry } from '@l2/domains/coaching/client/transient-action-retry';
import { roleplayChannelLabel, type CardLaunchIntent } from './chat-card-renderer';

type Profile = NonNullable<ReturnType<typeof useL2>['profile']>;
const generateRoleplay = api.domains.roleplay.actions_interface.generateScenario;
type RoleplaySetupRequest = Omit<FunctionArgs<typeof generateRoleplay>, 'coachSessionId' | 'clientRequestId'>;
type CardSessionLaunch = {
  messageId?: Id<'chatMessages'>;
  clientRequestId?: string;
} & (
  | { kind: 'roleplay'; title: string; parentId?: Id<'coachSessions'>; request: RoleplaySetupRequest }
  | { kind: 'news'; region: string; topic?: string }
);

function challengeRoleplay(challenge: AuthoredChallenge, step: AuthoredChallengeStep): CardSessionLaunch {
  return {
    kind: 'roleplay', title: step.title,
    request: {
      situation: step.roleplaySeed.situation, pressure: step.roleplaySeed.pressure,
      difficulty: 'adaptive', castMode: 'one', channel: step.preferredChannel,
      exerciseRef: challengeExerciseRef(challenge, step), briefGoals: step.roleplaySeed.briefGoals,
    },
  };
}

function challengeExerciseRef(challenge: AuthoredChallenge, step: AuthoredChallengeStep): RoleplaySetupRequest['exerciseRef'] {
  const { outcomeKey, criterionKey, variantKey, rubricVersion } = step;
  return { challengeKey: challenge.challengeKey, edition: challenge.edition, outcomeKey, criterionKey, variantKey, rubricVersion };
}

const SEND_ERRORS = {
  upload: 'Couldn’t upload these images.',
  allowance: 'Your time with L2 is used up for today.',
  session_allowance: 'You’ve reached the limit for this conversation. Start a new conversation to keep going.',
  appointment: 'This conversation opens during your Coach Appointment.',
  conflict: 'The conversation changed on another device. Review the latest replies before trying again.',
  send: 'Couldn’t confirm that your message was sent.',
};

export function CoachingWorkspace() {
  const { learningProfileId, loading, profile, user } = useL2();
  const params = useLocalSearchParams();
  if (loading) return <Waiting label="Getting Home ready…" />;
  if (!learningProfileId || !profile) return <Waiting label="Opening your Learning Profile…" />;
  const linked = coachLinkedRoute(params);
  if (linked) return <Redirect href={linked} />;
  return <ProfileWorkspace key={learningProfileId} profile={profile} name={user?.displayName} />;
}

export function CoachingError({ retry }: ErrorBoundaryProps) {
  const router = useRouter();
  const colors = useColors();
  return (
    <View style={[styles.empty, { backgroundColor: colors.background }]}>
      <Label variant="heading">Couldn’t open the conversation</Label>
      <Button label="Try again" onPress={() => void retry()} />
      <Button label="Back to Home" variant="ghost" onPress={() => { router.replace('/home'); void retry(); }} />
    </View>
  );
}

function ProfileWorkspace({ profile, name }: { profile: Profile; name?: string }) {
  const router = useRouter();
  const navigation = useNavigation();
  const path = usePathname();
  const focused = useIsFocused();
  const colors = useColors();
  const params = useLocalSearchParams<PlanningParams & { coachSessionId?: string; sessionId?: string; readingLab?: string; readingFocus?: string; mode?: string; activity?: string;
    fromHome?: string; planning?: string; planProfile?: string; catchUp?: string; catchUpProfile?: string; chatDraft?: string;
    challengeKey?: string; challengeEdition?: string; challengeStep?: string }>();
  const { readingLab, mode: requestedMode, activity: requestedActivity, fromHome } = params;
  const requestedSessionId = parseSessionId(params.coachSessionId) ?? parseSessionId(params.sessionId);
  const planningOpen = FEATURES.COORDINATED_LEARNING_PLAN_ENABLED && params.planning === '1';
  const setupMode = structuredMode(requestedMode);
  const activityId = typeof requestedActivity === 'string' && /^[a-z0-9]{20,64}$/.test(requestedActivity)
    ? requestedActivity as Id<'masteryMissions'> : null;
  const [setupPreset, setSetupPreset] = useState<SessionPreset>();
  const [cardSetup, setCardSetup] = useState<CardSessionLaunch | null>(null);
  const launchedCards = useRef(new Map<Id<'chatMessages'>, Id<'coachSessions'>>());
  const learningProfileId = profile.learningProfileId;
  const linkedChallenge = FEATURES.REAL_WORLD_CHALLENGES_ENABLED && typeof params.challengeKey === 'string' && params.challengeStep
    ? authoredChallengeByKey(params.challengeKey) : undefined;
  const challengeStep = linkedChallenge?.steps.find(step => step.stepKey === params.challengeStep);
  const linkedSetup = linkedChallenge?.language === profile.learningLanguage
    && linkedChallenge.edition === Number(params.challengeEdition) && challengeStep
    ? challengeRoleplay(linkedChallenge, challengeStep) : null;
  const cardSessionSetup = cardSetup ?? linkedSetup;
  const [localSession, setLocalSession] = useState<Id<'coachSessions'> | null>(null);
  const coachSessionId = planningOpen || setupMode || activityId || readingLab === '1' && !requestedSessionId ? null
    : localSession ?? parseSessionId(requestedSessionId);
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [draft, setDraft] = useState('');
  const composerRef = useRef<ComposerHandle>(null);
  const restoreComposerFocus = useRef(false);
  const [template, setTemplate] = useState<ComposerTemplate | null>(null);
  const [dictating, setDictating] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolsAnchor, setToolsAnchor] = useState<SheetAnchor>();
  const openFocusAfterTools = useRef(false);
  const focusPickerTrigger = useRef<HTMLElement | null>(null);
  const [focusReadingOpen, setFocusReadingOpen] = useState(false);
  const [focusPickerOpen, setFocusPickerOpen] = useState(false);
  const play = useInteractionSound();
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyTrigger = useRef<ComponentRef<typeof View>>(null);
  const [progressOpen, setProgressOpen] = useState(false);
  const afterProgress = useRef<(() => void) | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [catchUpMode, setCatchUpMode] = useState<'open' | 'settings' | null>(null);
  const linkedCatchUp = params.catchUp === 'settings' || params.catchUp === 'open' ? params.catchUp : null;
  const activeCatchUpMode = FEATURES.CATCH_UP_JOURNEY_ENABLED ? catchUpMode ?? linkedCatchUp : null;
  const [readingDiscussion, setReadingDiscussion] = useState<{ id: Id<'readingLabPieces'>; open: boolean; passage?: ReadingLabPassage } | null>(null);
  const [now, setNow] = useState(Date.now);
  const conversation = useCoachConversation({ learningProfileId, coachSessionId, selectSession: adoptSession });
  useEffect(() => {
    if (!focused || !localSession) return;
    if (localSession === requestedSessionId) setLocalSession(null);
    else router.setParams({ coachSessionId: localSession });
  }, [focused, localSession, requestedSessionId, router]);
  const { session, messages, pending, busy, turns } = conversation;
  const availability = useQuery(api.domains.coach_access.availability_interface.getStatus, {
    learningProfileId, presentationNow: now,
  });
  const speakingAvailability = useQuery(api.domains.speaking.interface.availability,
    structuredEnabled('speaking', profile) ? { learningProfileId, refreshMinute: Math.floor(now / 60_000) } : 'skip');
  const article = useQuery(api.domains.reading.lab_interface.getForConversation,
    session?.generalConversationId && (readingLab === '1' || session.readingLabSessionId || session.mode === 'reading_lab')
      ? { generalConversationId: session.generalConversationId } : 'skip');
  const focus = useQuery(api.domains.coaching.interface.getConversationFocus,
    FEATURES.CONVERSATION_FOCUS_ENABLED && session?.mode === 'general' && session.origin === 'chat' && !session.readingLabSessionId
      ? { coachSessionId: session.id } : 'skip');
  const catchUp = useCatchUpConversation(
    FEATURES.CATCH_UP_JOURNEY_ENABLED && session?.mode === 'general' && session.origin === 'chat' && !session.readingLabSessionId
      ? session.id : null);
  const completion = useConversationGoalCompletion(catchUp ? {
    id: catchUp._id, label: 'Catch-up', status: catchUp.status,
    completionMessage: catchUp.ordinal === 2 ? 'Second catch-up complete · Bonus earned' : 'Catch-up complete',
  } : null);
  const roleplay = useQuery(api.domains.roleplay.interface.get, session?.roleplaySessionId && session.mode === 'roleplay'
    ? { roleplaySessionId: session.roleplaySessionId } : 'skip');
  const guided = useQuery(api.domains.guided_learning.interface.get,
    session?.mode === 'guided_learning' && session.guidedLearningSessionId ? { sessionId: session.guidedLearningSessionId } : 'skip');
  const pauseGuided = useMutation(api.domains.guided_learning.interface.pause);
  const exitingGuided = useRef<'pausing' | 'leaving' | null>(null);
  const [guidedExitError, setGuidedExitError] = useState(false);
  const createConversation = useMutation(api.domains.coaching.interface.createGeneral);
  const creatingConversation = useRef(false);
  const [newConversationError, setNewConversationError] = useState(false);
  const attachments = useCoachAttachments(learningProfileId);
  const isReadingLab = readingLab === '1' || Boolean(session?.readingLabSessionId) || session?.mode === 'reading_lab';
  const readingSetup = isReadingLab && article?.status !== 'ready';
  const loadingSavedReading = Boolean((session?.readingLabSessionId || session?.mode === 'reading_lab') && article === undefined);
  const savedMode = session?.origin === 'chat' ? structuredMode(session.mode) : null;
  const mode = setupMode ?? savedMode;
  const isHome = !planningOpen && !coachSessionId && !isReadingLab && !pending && !setupMode && !activityId && !cardSessionSetup;
  const isSupported = session && session.origin === 'chat' && (session.mode === 'general' || session.mode === 'reading_lab');
  const activeFocus = focus?.status === 'active' ? focus : null;
  const effectiveLanguage = activeFocus?.language ?? profile.learningLanguage;
  const openingPending = activeFocus?.openingStatus === 'pending';
  // A previously started Reading Lab may still have a valid lease. The action
  // rechecks the lease and appointment before sending, including after expiry.
  const blocked = !isReadingLab && !catchUp?.active && (activeFocus?.available
    ? availability?.capabilities.conversation_focus.allowed === false
    : availability?.capabilities.general_conversation.allowed === false);
  const canSend = !busy && !pending && !blocked && !openingPending && !readingSetup && !(activeFocus && !activeFocus.available) && (!coachSessionId || Boolean(isSupported && turns !== undefined));
  const loadedArticle = article?.status === 'ready' ? article : null;
  const readingFocused = Boolean(loadedArticle && params.readingFocus === '1');
  const readingOrientationPending = Boolean(loadedArticle?.orientation && !loadedArticle.startedReadingAt);
  const currentDiscussion = readingDiscussion?.id === loadedArticle?._id ? readingDiscussion : null;
  const readingDiscussionOpen = currentDiscussion?.open ?? false;
  const readingPassage = currentDiscussion?.passage;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const { follow, away, unread, scrollProps } = useCoachTranscript(scroller, messages, !loadedArticle || !!loadedArticle.consumedAt, coachSessionId);
  const fullCoachAccess = availability?.capabilities.conversation_focus.allowed === true;
  const showFocusPicker = FEATURES.CONVERSATION_FOCUS_ENABLED && fullCoachAccess && !catchUp?.active
    && !isReadingLab && !mode && !activityId;
  const latest = messages.at(-1);
  const scheduleReview = useCoachScheduleReview(learningProfileId, now, focused && isHome
    && FEATURES.CALENDAR_GATED_ACCESS_ENABLED && FEATURES.COACH_SCHEDULE_REVIEW_ENABLED);
  const productionEnabled = FEATURES.ADAPTIVE_PRODUCTION_DOCK_ENABLED && !blocked && !activeFocus
    && !isHome && !mode && !activityId && !cardSessionSetup && !readingSetup && !catchUp?.active
    && (isReadingLab ? Boolean(loadedArticle && readingDiscussionOpen) : Boolean(isSupported || pending));
  useEffect(() => { if (!productionEnabled) setTemplate(null); }, [productionEnabled]);

  const removeFocus = useMutation(api.domains.coaching.interface.removeConversationFocus);
  useEffect(() => {
    if (!coachSessionId || !activeFocus || !availability || fullCoachAccess) return;
    void removeFocus({ coachSessionId }).catch(() => play('notification.error'));
  }, [activeFocus, availability, coachSessionId, fullCoachAccess, play, removeFocus]);

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const interval = setInterval(refresh, 60_000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { clearInterval(interval); subscription.remove(); };
  }, []);
  const leaseExpiresAt = savedMode ? session?.accessLeaseExpiresAt : undefined;
  const nextAccessChange = Math.min(availability?.nextTransitionAt ?? Infinity, availability?.limitedChat.resetsAt ?? Infinity,
    leaseExpiresAt && leaseExpiresAt > now ? leaseExpiresAt : Infinity);
  useEffect(() => {
    if (!Number.isFinite(nextAccessChange)) return;
    const timeout = setTimeout(() => setNow(Date.now()), Math.max(0, nextAccessChange - Date.now() + 250));
    return () => clearTimeout(timeout);
  }, [nextAccessChange]);

  function adoptSession(id: Id<'coachSessions'>) {
    setLocalSession(id);
  }

  function selectSession(id: Id<'coachSessions'> | '') {
    if (busy || attachments.busy || dictating) return;
    setLocalSession(null);
    attachments.clear(false);
    conversation.reset();
    setHistoryOpen(false);
    setProgressOpen(false);
    setDraft('');
    setTemplate(null);
    setDictating(false);
    setReadingDiscussion(null);
    setFocusReadingOpen(false);
    setFocusPickerOpen(false);
    setGuidedExitError(false);
    setCardSetup(null);
    follow();
    setSetupPreset(undefined);
    if (!id) {
      if (path === '/chat' && fromHome === '1' && router.canGoBack()) router.back();
      else router.replace('/home');
      return;
    }
    if (path === '/home' && isHome && id) {
      router.push({ pathname: '/chat', params: { coachSessionId: id, fromHome: '1' } });
      return;
    }
    router.replace({ pathname: path === '/chat' ? '/chat' : '/home', params: { coachSessionId: id, fromHome } });
  }

  const handleExitGuidedLearning = useCallback(async (leave: () => void) => {
    if (exitingGuided.current) return;
    exitingGuided.current = 'pausing';
    setGuidedExitError(false);
    try {
      if (guided?.status === 'active') await pauseGuided({ sessionId: guided._id });
      play('navigation.backward');
      exitingGuided.current = 'leaving';
      leave();
    } catch {
      setGuidedExitError(true);
      play('notification.error');
    } finally {
      exitingGuided.current = null;
    }
  }, [guided, pauseGuided, play]);
  usePreventRemove(!!cardSetup || guided?.status === 'active', ({ repeat }) => {
    if (cardSetup) setCardSetup(null);
    else if (exitingGuided.current === 'leaving') repeat();
    else void handleExitGuidedLearning(repeat);
  });

  function openMode(next: StructuredMode, preset?: SessionPreset) {
    if (busy || attachments.busy || dictating) return;
    if (next === 'guided_learning') play('navigation.forward');
    if (next === 'speaking' && isHome) startHomeCompanionFlight();
    setLocalSession(null);
    attachments.clear(false);
    conversation.reset();
    setHistoryOpen(false);
    setProgressOpen(false);
    setTemplate(null);
    setDictating(false);
    if (path === '/home' && isHome && !preset) {
      router.push({ pathname: '/chat', params: { mode: next, fromHome: '1' } });
      return;
    }
    setSetupPreset(preset);
    router.setParams({ mode: next, coachSessionId: undefined, readingLab: undefined, activity: undefined });
  }

  function openCardSession(id: Id<'coachSessions'>, reading = false) {
    const destination = { pathname: '/chat' as const, params: { coachSessionId: id, fromHome: '1', readingLab: reading ? '1' : undefined } };
    setCardSetup(null);
    if (linkedSetup) router.replace(destination);
    else router.push(destination);
  }

  function closeCardSetup() {
    if (cardSetup) setCardSetup(null);
    else if (linkedSetup && router.canGoBack()) router.back();
    else selectSession('');
  }

  function launchCard({ messageId, receipt, challenge }: CardLaunchIntent) {
    if (!navigation.isFocused()) return;
    if (challenge) {
      if (challenge.stepKey) {
        router.push({ pathname: '/chat', params: { challengeKey: challenge.challengeKey,
          challengeEdition: String(challenge.edition), challengeStep: challenge.stepKey, fromHome: '1' } });
      } else router.push({ pathname: '/library', params: { tab: 'challenges', challengeKey: challenge.challengeKey } });
      return;
    }
    const launch = receipt.launch;
    const reading = launch?.kind === 'news' || launch?.kind === 'reading_lab' || receipt.route === '/home?mode=reading_lab';
    const resumeId = launchedCards.current.get(messageId)
      // Current card receipts use these IDs to identify the parent conversation.
      ?? (receipt.coachSessionId !== coachSessionId ? receipt.coachSessionId : undefined);
    if (resumeId) { openCardSession(resumeId, reading); return; }

    if (launch?.kind === 'roleplay' && 'channel' in launch) {
      const outcome = 'outcomeKey' in launch && launch.outcomeKey ? authoredOutcomeByKey(launch.outcomeKey) : undefined;
      setCardSetup({
        kind: 'roleplay', title: roleplayChannelLabel[launch.channel ?? 'in_person'],
        parentId: receipt.coachSessionId ?? coachSessionId ?? undefined, clientRequestId: receipt.clientRequestId, messageId,
        request: {
          situation: launch.situation, channel: launch.channel,
          difficulty: 'adaptive', pressure: outcome?.step.roleplaySeed.pressure ?? 'realistic', castMode: 'one',
          exerciseRef: outcome && challengeExerciseRef(outcome.challenge, outcome.step),
          briefGoals: outcome?.step.roleplaySeed.briefGoals,
        },
      });
      return;
    }
    if (launch?.kind === 'news') {
      setCardSetup({ ...launch, messageId, clientRequestId: receipt.clientRequestId });
      return;
    }
    if (!receipt.route) return;
    const [route, query] = receipt.route.split('?', 2);
    const launchParams = new URLSearchParams(query);
    const activity = launchParams.get('activity') ?? undefined;
    if (launch?.kind === 'reading') {
      router.push({ pathname: '/reading/[id]', params: { id: launch.readingId, activity } });
    } else if (route === '/practice' || route === '/life') {
      router.push(appDestination(route, Object.fromEntries(launchParams)));
    } else if (activity) {
      router.push({ pathname: '/chat', params: { activity, fromHome: '1' } });
    } else if (launch?.kind === 'reading_lab') {
      router.push({ pathname: '/chat', params: { readingLab: '1', fromHome: '1' } });
    } else {
      const next = structuredMode(launch?.kind ?? launchParams.get('mode'));
      if (next) router.push({ pathname: '/chat', params: { mode: next, fromHome: '1' } });
    }
  }

  const exitOnAndroidBack = useEffectEvent(() => {
    if (cardSessionSetup) closeCardSetup();
    else if (guided) void handleExitGuidedLearning(() => selectSession(''));
    else if (!busy) selectSession('');
    return true;
  });
  const handleAndroidBack = focused && (Boolean(cardSetup) || Boolean(coachSessionId || readingLab === '1' || setupMode || activityId || linkedSetup)
    && (Boolean(guided) || path !== '/chat' || fromHome !== '1' || !router.canGoBack()));
  useEffect(() => {
    if (Platform.OS !== 'android' || !handleAndroidBack) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => exitOnAndroidBack());
    return () => listener.remove();
  }, [handleAndroidBack]);

  const canAttach = !isReadingLab && !mode && !activityId && (!coachSessionId || session?.mode === 'general');
  const hasAttachments = canAttach && attachments.images.length > 0;
  const preparedAttachments = () => ({ previews: attachments.images, prepare: attachments.upload, onSent: () => attachments.clear(true) });

  useLayoutEffect(() => {
    if (!isHome && restoreComposerFocus.current) {
      restoreComposerFocus.current = false;
      composerRef.current?.focus();
    }
  }, [isHome]);

  function send(input: TurnInput, fromComposer = false) {
    const attach = fromComposer && hasAttachments;
    if (!canSend || dictating || attachments.busy || (!input.content.trim() && !attach)) return;
    const restoreFocus = fromComposer && isHome && width >= 640 && composerRef.current?.isFocused();
    if (isReadingLab && readingPassage) input = { ...input, readingLabSelection: readingPassage };
    const started = conversation.submit(attach ? { ...input, clientTurnId: attachments.turnId() } : input,
      undefined, attach ? preparedAttachments() : undefined);
    if (!started) return;
    if (isHome) startHomeCompanionFlight();
    restoreComposerFocus.current = !!restoreFocus;
    play('interaction.confirm');
    follow();
    if (loadedArticle) setReadingDiscussion({ id: loadedArticle._id, open: true, passage: readingPassage });
    if (fromComposer) {
      setDraft(current => current === input.content ? '' : current);
      setTemplate(null);
    }
  }

  function retry() {
    if (!pending || busy || blocked) return;
    if (conversation.submit(pending, pending, pending.previews?.length ? preparedAttachments() : undefined)) {
      play('interaction.confirm');
      follow();
    }
  }

  function editPending() {
    if (!pending) return;
    if (loadedArticle && pending.readingLabSelection) setReadingDiscussion({ id: loadedArticle._id, open: true, passage: pending.readingLabSelection });
    const restored = draft.trim() ? `${pending.content}\n${draft}` : pending.content;
    setDraft(restored);
    composerRef.current?.replace(restored);
    if (pending.previews?.length) attachments.resetUploads(false);
    conversation.discardFailedTurn();
    if (!pending.coachSessionId && !coachSessionId) setDictating(false);
  }

  const compactHome = isHome && width < 640;
  const compactConversation = width < 640;
  const data = useCoachHomeData(learningProfileId, now, true);
  const openReadingLab = () => router.push({ pathname: '/chat', params: { readingLab: '1', fromHome: '1' } });

  function draftInChat(prompt: string) {
    setTemplate(null);
    setDraft(current => current.trim() ? current : prompt.slice(0, MAX_MESSAGE_LENGTH));
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  const consumeChatDraft = useEffectEvent((prompt: string) => {
    draftInChat(prompt);
    router.setParams({ chatDraft: undefined });
  });
  useEffect(() => {
    if (focused && !planningOpen && !cardSessionSetup && typeof params.chatDraft === 'string' && params.chatDraft.trim()) {
      consumeChatDraft(params.chatDraft.trim());
    }
  }, [cardSessionSetup, focused, params.chatDraft, planningOpen]);

  function openPlanning(followUp?: PlanningFollowUp) {
    if (FEATURES.CHAT_AGENT_HARNESS_V2_ENABLED && (!followUp || followUp.intent === 'adjust')) {
      const prompt = followUp ? 'I’d like to adjust my Learning Plan.' : 'I’d like to work on my Learning Plan.';
      if (isHome || isSupported && !isReadingLab) draftInChat(prompt);
      else router.push({ pathname: '/chat', params: { fromHome: '1', chatDraft: prompt } });
      return;
    }
    router.push({ pathname: '/chat', params: {
      planning: '1', fromHome: '1', planGoal: followUp?.goalId, planCommitment: followUp?.commitmentId, planIntent: followUp?.intent,
    } });
  }
  const openCatchUp = (settings = false) => { setProgressOpen(false); setCatchUpMode(settings ? 'settings' : 'open'); };
  const newConversation = !isHome && !planningOpen && !mode && !isReadingLab && !cardSessionSetup && fullCoachAccess;
  const turnStatus = roleplay && roleplay.maxTurns > 0
    ? { used: roleplay.turnCount, limit: roleplay.maxTurns, finished: roleplay.status === 'completed' }
    : !catchUp && !planningOpen && !mode && availability?.accessMode === 'limited' ? availability.limitedChat : undefined;

  async function openNewConversation() {
    if (busy || dictating || attachments.busy || creatingConversation.current) return;
    creatingConversation.current = true;
    setNewConversationError(false);
    try {
      const created = await createConversation({ learningProfileId });
      selectSession(created.id);
    } catch {
      setNewConversationError(true);
      play('notification.error');
    } finally { creatingConversation.current = false; }
  }
  function rememberFocusPickerTrigger() {
    if (Platform.OS === 'web' && document.activeElement instanceof HTMLElement) {
      focusPickerTrigger.current = document.activeElement;
    }
  }

  const focusPlaceholder = activeFocus?.kind === 'terms' ? activeFocus.terms.length === 1
    ? `Ask about “${activeFocus.terms[0]?.term}”, or try using it…` : 'Talk with L2 using these terms…'
    : activeFocus?.hasPassage ? 'Ask about this passage…' : activeFocus ? 'Ask about this reading…' : undefined;
  const composer = <CoachComposer ref={composerRef} value={draft} onChange={setDraft} onSend={() => send({ content: draft }, true)}
    onDictatingChange={setDictating} stacked={compactConversation} embedded={productionEnabled || !!loadedArticle}
    template={productionEnabled ? template : null} onTemplateChange={setTemplate}
    language={effectiveLanguage} homeLanguage={isHome ? profile.learningLanguage : undefined}
    placeholder={isReadingLab ? 'Talk with L2 about this reading…' : focusPlaceholder ?? `Say anything in ${LANGUAGES[effectiveLanguage].label}…`}
    speak={!mode && !activityId && !isReadingLab && !catchUp && structuredEnabled('speaking', profile)
      ? () => openMode('speaking') : undefined}
    disabled={!canSend || attachments.busy} attach={canAttach || showFocusPicker ? anchor => { rememberFocusPickerTrigger(); setToolsAnchor(anchor); setToolsOpen(true); } : undefined}
    onDropImages={canAttach ? files => void attachments.addDroppedImages(files) : undefined}
    hasAttachments={hasAttachments} attachments={canAttach && !pending?.previews?.length ? <CoachAttachmentPreview attachments={attachments} /> : undefined} />;
  const suggestions = latest?.role === 'assistant' ? latest.suggestions ?? [] : [];
  const focusActions = activeFocus?.kind === 'terms' ? (activeFocus.terms.length === 1
    ? [{ id: 'term_nuance', label: 'Explain the nuance' }, { id: 'term_use', label: 'Use it naturally' }] as const
    : [{ id: 'terms_connect', label: 'Connect these terms' }, { id: 'terms_use', label: 'Use these terms' }] as const) : READING_QUICK_ACTIONS;
  const conversationReady = !planningOpen && !setupMode && !activityId && !cardSessionSetup && !savedMode && session !== null && (!session || Boolean(isSupported))
    && !loadingSavedReading && !readingSetup;
  const showConversationDock = !readingFocused && conversationReady && (!isHome || compactHome);
  const showPersistentWriter = Platform.OS === 'web' && !compactConversation
    && (isHome || showConversationDock && !readingOrientationPending);
  const { writer, portal } = usePersistentComposer(showPersistentWriter, isHome, composer);
  const dockLayout = Platform.OS === 'web' ? undefined : coachLayout;
  const turnRows = <CoachTurns messages={messages} pending={pending} language={effectiveLanguage}
    onCardLaunch={launchCard} onCardPrompt={draftInChat}
    readingLabSessionId={loadedArticle?._id} readingLabParagraphs={loadedArticle?.paragraphs}
    waitingLabel={attachments.busy ? 'Uploading images' : undefined} hideAvatar={isReadingLab || FEATURES.ADAPTIVE_PRODUCTION_DOCK_ENABLED && !activeFocus}
    error={pending?.failure ? <>
      <Label color={colors.danger}>{pending.failure === 'upload' ? attachments.error || SEND_ERRORS.upload : SEND_ERRORS[pending.failure]}</Label>
      <View style={styles.actions}>
        <Button label="Retry" variant="secondary" disabled={busy || blocked || pending.failure === 'session_allowance'
          || (pending.failure === 'conflict' && (!session || session.turnCount === pending.expectedTurnCount))} onPress={retry} />
        <Button label="Edit message" variant="ghost" onPress={editPending} />
      </View>
    </> : undefined} />;

  const webConversation = Platform.OS === 'web' && !isHome && conversationReady && !isReadingLab;
  const webSetup = Platform.OS === 'web' && Boolean(cardSessionSetup || readingSetup || setupMode && setupMode !== 'speaking');
  const setupClearance = webSetup && (compactConversation ? styles.setupCompact : styles.setupWide);
  const overlayHeader = webConversation || webSetup || Platform.OS === 'web' && (savedMode === 'guided_learning' || savedMode === 'roleplay' || savedMode === 'scene_description' || planningOpen);

  return (
    <KeyboardAvoidingView style={[styles.fill, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={top}>
      <View style={styles.fill}>
      {isHome ? <CoachHomeBackdrop language={profile.learningLanguage} /> : <LanguageGlyphs />}
      {!readingFocused && <View style={overlayHeader && styles.overlayHeader}><CoachHomeHeader data={data} now={now} availability={availability} historyTrigger={historyTrigger}
        conversationLabel={catchUp ? 'Catch-up' : undefined} completion={completion?.message}
        turnStatus={turnStatus} newConversation={newConversation}
        onSettings={() => setSettingsOpen(true)} onCatchUp={() => openCatchUp()}
        onUtilityOpen={() => { setHistoryOpen(false); setProgressOpen(false); }}
        historyDisabled={Boolean(coachSessionId && (session === undefined || isSupported && turns === undefined))}
        onHistory={() => { if (!busy && !attachments.busy) { setProgressOpen(false); setHistoryOpen(true); } }}
        onProgress={() => setProgressOpen(true)}
        onHome={cardSessionSetup ? closeCardSetup : isHome ? undefined : newConversation ? () => void openNewConversation()
          : savedMode === 'guided_learning' ? () => void handleExitGuidedLearning(() => selectSession('')) : () => selectSession('')} /></View>}
      {guidedExitError && <Label color={colors.danger} accessibilityLiveRegion="polite" style={[styles.column, styles.guidedExitError, { backgroundColor: colors.background }]}>Couldn’t pause this lesson. Try again.</Label>}
      {newConversationError && <Label color={colors.danger} accessibilityLiveRegion="polite" style={styles.column}>Couldn’t start a new conversation. Try again.</Label>}
      {planningOpen ? <PlanRouteProfile requested={params.planProfile} parameter="planProfile">{profileId =>
        <PlanningWorkspace learningProfileId={profileId} params={params} embedded onClose={() => selectSession('')} />}
      </PlanRouteProfile> : cardSessionSetup ? (
        <View style={[styles.fill, setupClearance]}>
          <CardSessionSetup launch={cardSessionSetup} learningProfileId={learningProfileId}
            allowed={availability?.capabilities[cardSessionSetup.kind === 'news' ? 'reading_lab_start' : 'roleplay_start'].allowed}
            onClose={closeCardSetup}
            onOpen={id => {
              if (cardSessionSetup.messageId) launchedCards.current.set(cardSessionSetup.messageId, id);
              if (navigation.isFocused()) openCardSession(id, cardSessionSetup.kind === 'news');
            }} />
        </View>
      ) : isHome ? (
        <>
        <Animated.View key="welcome" style={styles.fill} exiting={welcomeExit}>
          {focused && <HomeArrivalOverlays profileId={learningProfileId} createdAt={profile.createdAt} name={name}
            recommendation={scheduleReview} blocked={progressOpen || historyOpen || settingsOpen || Boolean(activeCatchUpMode)} />}
          <HomeSheetViewport desktop={!compactHome && focused}>
            <ScrollView style={styles.fill} contentContainerStyle={styles.homeContent}
              keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic">
              <View style={[styles.column, compactHome ? styles.homeContent : styles.desktopHomeColumn]}>
                <CoachHome profile={profile} name={name} now={now} data={data} availability={availability} compact={compactHome}
                  disabled={!canSend} composer={compactHome ? null : writer} onPrompt={send}
                  showStarters={!draft.trim() && !attachments.busy && !dictating}
                  scheduleNeedsReview={Boolean(scheduleReview)} progressOpen={progressOpen} onProgressOpenChange={setProgressOpen}
                  onPlanning={openPlanning} onCatchUp={openCatchUp}
                  modes={onExpressionChange => <CoachModeChooser profile={profile} availability={availability} compact={compactHome}
                    onMode={openMode} onReadingLab={openReadingLab}
                    onExpressionChange={onExpressionChange} />}
                  onReadingLab={openReadingLab} onPractice={() => {
                    startHomeCompanionFlight();
                    router.push('/practice');
                  }}
                  onLibrary={() => router.push('/library')} onReadings={() => router.push('/feed')}
                  onOpenSession={adoptSession} />
                {blocked && <Label variant="muted">Your time with L2 is used up for today. Your Readings and Library stay open.</Label>}
              </View>
            </ScrollView>
          </HomeSheetViewport>
        </Animated.View>
        </>
      ) : activityId ? (
        <StructuredActivityEntry key={activityId} id={activityId} profile={profile} availability={availability}
          speakingAvailability={speakingAvailability} onExit={() => selectSession('')} onOpen={selectSession} onOpenReading={id => {
            router.replace({ pathname: path === '/chat' ? '/chat' : '/home', params: { coachSessionId: id, readingLab: '1', fromHome } });
          }} />
      ) : setupMode ? (
        !structuredEnabled(setupMode, profile) ? <View style={styles.empty}><Label variant="muted">This Coach mode is unavailable.</Label></View>
          : setupMode === 'speaking' ? <SpeakingSetup profile={profile} availability={speakingAvailability} onExit={() => selectSession('')} />
            : <View key={setupMode} style={[styles.fill, setupClearance]}>
              <StructuredSetup mode={setupMode} profile={profile} availability={availability} preset={setupPreset} onOpen={selectSession}
                onExit={() => selectSession('')} />
            </View>
      ) : savedMode && session ? (
        savedMode === 'speaking' && session.speakingSessionId ? <SpeakingSession key={session.id} id={session.speakingSessionId} onExit={() => selectSession('')} />
          : <StructuredSession key={session.id} session={session} availability={availability} underOverlayHeader={overlayHeader} onOpen={selectSession} onRestart={openMode} onHome={() => selectSession('')} />
      ) : session === null || (session && !isSupported) ? (
        <View style={styles.empty}>
          <Label variant="muted">{session ? 'This session type is still moving to the new L2 app.' : 'This session is unavailable for the current Learning Profile.'}</Label>
          <Button label="Back to Home" onPress={() => selectSession('')} />
        </View>
      ) : loadingSavedReading ? (
        <Waiting label="Opening your reading…" />
      ) : readingSetup ? (
        <View style={[styles.fill, setupClearance]}>
          <StructuredPage setup>
            <ReadingLabSetup learningProfileId={learningProfileId} session={session} article={article} interestAreas={profile.interestAreas}
              allowed={availability?.capabilities.reading_lab_start.allowed === true}
              onSession={id => router.setParams({ coachSessionId: id, readingLab: '1' })} onExit={() => selectSession('')} />
          </StructuredPage>
        </View>
      ) : (
        <View key="conversation" style={styles.fill}>
          <ScrollView ref={scroller} style={[styles.fill, webConversation && conversationMask, loadedArticle && !readingFocused && styles.readingScroll]} {...scrollProps} keyboardShouldPersistTaps="handled"
            contentContainerStyle={[!loadedArticle && styles.threadContent,
              webConversation && (compactConversation ? conversationLayout.phoneHeaderClearance : conversationLayout.desktopHeaderClearance)]}>
            <View style={[styles.column, styles.thread, !loadedArticle && styles.threadEnd, loadedArticle && !compactConversation && styles.readingThreadWide,
              webConversation && conversationLayout.transcript, webConversation && !compactConversation && conversationLayout.desktopTranscript]}>
              {loadedArticle && <ReadingLabArticle article={loadedArticle} orientationInDock onExit={() => selectSession('')}
                onFocusChange={next => router.setParams({ readingFocus: next ? '1' : undefined })} onDiscuss={passage => {
                if (readingFocused) router.setParams({ readingFocus: undefined });
                if (!readingDiscussionOpen) play('overlay.expand');
                setReadingDiscussion({ id: loadedArticle._id, open: true, passage });
              }} />}
              {catchUp && coachSessionId && <CatchUpConversationControls coachSessionId={coachSessionId} disabled={busy}
                onOpenJourney={() => openCatchUp()} />}
              {coachSessionId && turns === undefined && !pending && !messages.length ? <ActivityIndicator color={colors.accent} /> : null}
              {turns && !messages.length && !pending && !loadedArticle && !activeFocus
                ? <Label variant="muted">Say hello or tell L2 what you’d like to work on.</Label> : null}
              {!loadedArticle && turnRows}
            </View>
          </ScrollView>
          {away && !loadedArticle && <LatestCoachTurn unread={unread} onPress={() => follow(true)} />}
        </View>
      )}
      {showConversationDock && <Animated.View key="conversation-composer" layout={dockLayout}
        style={[styles.column, compactHome ? styles.homeComposer : styles.dockContent,
          (webConversation || loadedArticle) && conversationLayout.dock, (webConversation || loadedArticle) && !compactConversation && conversationLayout.desktopDock]}>
        {!isHome && <>
          {activeFocus && coachSessionId && <ConversationFocus key={`${coachSessionId}:${activeFocus.attachedAt}`} coachSessionId={coachSessionId} focus={activeFocus}
            allowed={fullCoachAccess && focused} busy={busy}
            onOpenReading={activeFocus.kind === 'reading' && activeFocus.available ? () => setFocusReadingOpen(true) : undefined}
            onChange={showFocusPicker ? () => { rememberFocusPickerTrigger(); setFocusPickerOpen(true); } : undefined} />}
          {canSend && !dictating && !draft.trim() && !hasAttachments && !template &&
            !isReadingLab && (activeFocus || suggestions.length > 0 || !FEATURES.ADAPTIVE_PRODUCTION_DOCK_ENABLED && latest?.role === 'assistant') && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
              style={styles.suggestions} contentContainerStyle={styles.actions}>
              {activeFocus ? focusActions.map(({ id, label }) => <Suggestion key={id} label={label}
                onPress={() => send({ content: FOCUS_QUICK_ACTION_MESSAGES[id], quickAction: id })} />)
              : suggestions.length > 0 ? suggestions.map((suggestion, index) => <Suggestion key={suggestion} label={suggestion}
                onPress={() => {
                  createWideEvent('chat_suggestion_select').setUser(learningProfileId).set('suggestion.source', 'reply')
                    .set('suggestion.index', index).set('coach.session_id', coachSessionId ?? 'new').success().emit();
                  send({ content: suggestion });
                }} />)
              : GENERAL_CONVERSATION_QUICK_ACTIONS.map(({ id, label }) => <Suggestion key={id} label={label}
                onPress={() => send({ content: GENERAL_CONVERSATION_QUICK_ACTION_MESSAGES[id], quickAction: id })} />)}
            </ScrollView>
          )}
          {blocked && <Label variant="muted">{activeFocus?.available ? 'This Conversation Focus opens during your Coach Appointment.'
            : 'Your time with L2 is used up for today.'}</Label>}
        </>}
        <Animated.View layout={dockLayout} accessibilityRole={productionEnabled ? "group" : undefined}
          accessibilityLabel={productionEnabled ? "Production help" : undefined}
          style={productionEnabled || loadedArticle ? [conversationLayout.productionSurface, {
          backgroundColor: colors.background + 'f2', borderColor: colors.accent + '33',
        }] : undefined}>
          {loadedArticle && <ReadingLabDiscussion articleId={loadedArticle._id} article={loadedArticle} open={readingDiscussionOpen}
            onToggle={() => setReadingDiscussion({ id: loadedArticle._id, open: !readingDiscussionOpen, passage: readingPassage })}
            passage={readingPassage} onClearPassage={() => setReadingDiscussion({ id: loadedArticle._id, open: true })}
            disabled={!canSend || dictating} messages={messages} hasMessages={messages.length > 0 || !!pending}
            onQuickAction={content => send({ content })}>{turnRows}</ReadingLabDiscussion>}
          {productionEnabled && !readingOrientationPending && <ProductionAssistance profileId={learningProfileId} surface={isReadingLab ? 'reading_lab' : 'general_chat'}
            contextKey={coachSessionId ?? undefined}
            targetLabel={loadedArticle?.title}
            context={[
              loadedArticle?.title ? `Reading: ${loadedArticle.title}` : undefined,
              readingPassage ? `Selected passage: ${readingPassage.text}\nPassage context: ${readingPassage.context}` : undefined,
              messages.findLast(message => message.role === 'assistant')?.content,
            ].filter(Boolean).join('\n')}
            value={draft} change={setDraft} disabled={!canSend || attachments.busy || dictating} waiting={busy} composerDictating={dictating}
            template={template} onTemplateChange={setTemplate} hideDisplayFace={isReadingLab} insert={(text, options) => composerRef.current?.insertAfterCursor(text, options) ?? false}
            replace={text => composerRef.current?.replace(text)} />}
          {!readingOrientationPending && writer}
        </Animated.View>
      </Animated.View>}
      {portal}
      <Sheet open={toolsOpen} title="Bring into this talk" variant="adaptive" anchor={toolsAnchor} anchorWidth={290} onClose={() => setToolsOpen(false)}
        onClosed={() => {
          if (!openFocusAfterTools.current) return;
          openFocusAfterTools.current = false;
          setFocusPickerOpen(true);
        }}>
        {canAttach && <View style={styles.actions}>
          <Images size={18} color={colors.muted} />
          <Button label="Add images" variant="ghost" disabled={attachments.images.length >= 4 || attachments.busy}
            onPress={() => { setToolsOpen(false); void attachments.pick(); }} />
          <Label variant="caption">JPEG, PNG, or WebP. Up to 4.</Label>
        </View>}
        {showFocusPicker && <View style={styles.actions}>
          <Bookmark size={18} color={colors.muted} />
          <Button label="Choose Conversation Focus" variant="ghost" onPress={() => {
            openFocusAfterTools.current = true;
            setToolsOpen(false);
          }} />
          <Label variant="caption">Bring in Terms or a Reading.</Label>
        </View>}
      </Sheet>
      {focusReadingOpen && activeFocus?.kind === 'reading' && coachSessionId && <FocusedReading
        profileId={learningProfileId} sessionId={coachSessionId} focus={activeFocus}
        onClose={() => setFocusReadingOpen(false)} onPassage={text => {
          const prompt = `Help me understand “${text}” in this passage.`;
          setDraft(prompt);
          setTemplate(null);
          requestAnimationFrame(() => composerRef.current?.replace(prompt));
        }} />}
      <ConversationFocusPicker open={focusPickerOpen && showFocusPicker} profileId={learningProfileId} sessionId={coachSessionId}
        focus={activeFocus} onClose={() => setFocusPickerOpen(false)} onCreated={adoptSession}
        onClosed={() => requestAnimationFrame(() => {
          const trigger = focusPickerTrigger.current;
          focusPickerTrigger.current = null;
          if (trigger?.isConnected) trigger.focus({ preventScroll: true });
          else composerRef.current?.focus();
        })} />
      <CoachHistory open={historyOpen} learningProfileId={learningProfileId} onClose={() => setHistoryOpen(false)} onOpen={selectSession}
        trigger={Platform.OS === 'web' && !compactConversation ? historyTrigger : undefined} />
      {!isHome && <HomeSheet open={progressOpen} title={FEATURES.DAILY_DELIVERY_ENABLED ? 'Your progress' : 'Plan & Progress'} onClose={() => setProgressOpen(false)}
        onClosed={() => {
          const next = afterProgress.current;
          afterProgress.current = null;
          next?.();
        }}>
        <LearningProgressCard learningProfileId={learningProfileId} onPlanning={openPlanning} onCatchUp={openCatchUp}
          onNavigate={next => { afterProgress.current = next; setProgressOpen(false); }} />
      </HomeSheet>}
      {settingsOpen && <SettingsOverlay onClose={() => setSettingsOpen(false)} />}
      {activeCatchUpMode && <PlanRouteProfile requested={params.catchUpProfile} parameter="catchUpProfile">{profileId =>
        <CatchUpJourney key={`${profileId}:${activeCatchUpMode}`} learningProfileId={profileId} settings={activeCatchUpMode === 'settings'}
          onDismiss={() => {
            setCatchUpMode(null);
            if (linkedCatchUp) router.replace(appDestination(path, { ...params, catchUp: undefined, catchUpProfile: undefined }));
          }} onOpen={id => {
            setCatchUpMode(null);
            if (linkedCatchUp) router.replace({ pathname: '/home', params: { coachSessionId: id } });
            else selectSession(id);
          }} />
      }</PlanRouteProfile>}
      </View>
    </KeyboardAvoidingView>
  );
}

function CardSessionSetup({ launch, learningProfileId, allowed, onOpen, onClose }: {
  launch: CardSessionLaunch;
  learningProfileId: Id<'learningProfiles'>;
  allowed?: boolean;
  onOpen: (id: Id<'coachSessions'>) => void;
  onClose: () => void;
}) {
  const create = useMutation(api.domains.coaching.interface.createGeneral);
  const generate = useAction(generateRoleplay);
  const start = useMutation(api.domains.roleplay.interface.start);
  const news = useAction(api.domains.reading.lab_actions_interface.generate);
  const parent = useRef<Awaited<ReturnType<typeof create>>>(null);
  const requestId = useRef<string | undefined>(launch.clientRequestId);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();
  const [pendingNews, setPendingNews] = useState<Id<'chatSessions'>>();
  const reading = useQuery(api.domains.reading.lab_interface.getForConversation,
    pendingNews ? { generalConversationId: pendingNews } : 'skip');

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const finishNews = useEffectEvent((readingResult: NonNullable<typeof reading>) => {
    if (readingResult.status === 'failed') {
      requestId.current = undefined;
      setPendingNews(undefined);
      setError('Couldn’t prepare today’s news. Try again.');
    } else if (readingResult.status === 'ready' && readingResult.coachSessionId) {
      onOpen(readingResult.coachSessionId);
    }
  });
  useEffect(() => {
    if (reading) finishNews(reading);
  }, [reading]);

  async function open() {
    if (!allowed || pendingNews || inFlight.current) return;
    inFlight.current = true;
    setWorking(true);
    setError(undefined);
    const clientRequestId = requestId.current ??= newClientTurnId();
    try {
      if (launch.kind === 'roleplay') {
        const coachSessionId = launch.parentId ?? (parent.current ??= await create({ learningProfileId })).id;
        if (!mounted.current) return;
        const result = await runWithOneTransientRetry(() => generate({ ...launch.request, coachSessionId, clientRequestId }));
        if (!result?.coachSessionId || !['ready', 'active', 'completed'].includes(result.status)) throw new Error('Roleplay is unavailable');
        if (result.status === 'ready' && launch.request.channel !== 'call') await start({ roleplaySessionId: result._id });
        if (mounted.current) onOpen(result.coachSessionId);
      } else {
        // A Reading Lab attaches to its conversation. Give the reading its own
        // session so continuing the source chat still shows the inline card.
        const active = parent.current ??= await create({ learningProfileId });
        if (!mounted.current) return;
        const generalConversationId = active.generalConversationId;
        if (!generalConversationId) throw new Error('Reading Lab requires a conversation');
        const result = await runWithOneTransientRetry(() => news({
          generalConversationId, clientRequestId, topicSource: 'news', newsRegion: launch.region, topic: launch.topic,
          format: 'article', length: 'short', difficulty: 'adaptive',
        }));
        if (result?.status === 'failed') requestId.current = undefined;
        if (!result || result.status === 'failed') throw new Error('Reading Lab is unavailable');
        if (!mounted.current) return;
        if (result.status === 'ready') onOpen(result.coachSessionId ?? active.id);
        else setPendingNews(generalConversationId);
      }
    } catch (reason) {
      if (mounted.current) setError(structuredError(reason,
        launch.kind === 'news' ? 'Couldn’t prepare today’s news. Try again.' : 'Couldn’t prepare this roleplay. Try again.'));
    } finally {
      inFlight.current = false;
      if (mounted.current) setWorking(false);
    }
  }

  const busy = working || !!pendingNews;
  const channel = launch.kind === 'roleplay' ? launch.request.channel ?? 'in_person' : null;
  const channelUnavailable = channel === 'call' && !FEATURES.PRACTICE_CALLS_ENABLED;
  return <StructuredPage setup>
    <Label variant="title">{launch.kind === 'roleplay' ? launch.title : 'Today’s News'}</Label>
    {launch.kind === 'roleplay' && channel && <>
      {launch.title !== roleplayChannelLabel[channel] && <Label variant="caption">{roleplayChannelLabel[channel]}</Label>}
      <Label variant="muted">{launch.request.situation}</Label>
    </>}
    {launch.kind === 'news' && <>
      <Label variant="caption">{launch.region}</Label>
      <Label variant="muted">{launch.topic ?? 'Top stories'}</Label>
    </>}
    {error && <StructuredError message={error} />}
    {(channelUnavailable || allowed === false) && <Label variant="muted">
      {channelUnavailable ? 'Practice Calls are currently unavailable.' : 'This activity is unavailable right now.'}
    </Label>}
    <View style={styles.actions}>
      <Button label={busy ? 'Preparing…' : error ? 'Retry' : launch.kind === 'news' ? 'Create reading' : 'Start roleplay'}
        disabled={busy || !allowed || channelUnavailable} onPress={() => void open()} />
      <Button label="Back" variant="ghost" onPress={onClose} />
    </View>
  </StructuredPage>;
}

function parseSessionId(value: string | null | undefined): Id<'coachSessions'> | null {
  return value && /^[a-z0-9]{20,64}$/.test(value) ? value as Id<'coachSessions'> : null;
}

function HomeArrivalOverlays({ profileId, createdAt, name, recommendation, blocked }: {
  profileId: Id<'learningProfiles'>;
  createdAt: number;
  name?: string;
  recommendation: ReturnType<typeof useCoachScheduleReview>;
  blocked: boolean;
}) {
  const [moodBlocking, setMoodBlocking] = useState<boolean>(FEATURES.DAILY_MOOD_CHECK_IN_ENABLED);
  return <>
    {FEATURES.DAILY_MOOD_CHECK_IN_ENABLED && <DailyMoodArrival profileId={profileId} createdAt={createdAt} name={name}
      onBlockingChange={setMoodBlocking} />}
    {FEATURES.CALENDAR_GATED_ACCESS_ENABLED && <CoachScheduleReview profileId={profileId} name={name}
      result={recommendation} blocked={blocked || moodBlocking} />}
  </>;
}

type Focus = NonNullable<FunctionReturnType<typeof api.domains.coaching.interface.getConversationFocus>>;

function FocusedReading({ profileId, sessionId, focus, onClose, onPassage }: {
  profileId: Id<'learningProfiles'>;
  sessionId: Id<'coachSessions'>;
  focus: Extract<Focus, { kind: 'reading' }>;
  onClose: () => void;
  onPassage: (text: string) => void;
}) {
  const colors = useColors();
  const doc = useQuery(api.domains.reading.interface.get, { id: focus.readingId, learningProfileId: profileId });
  const setFocus = useMutation(api.domains.coaching.interface.setConversationFocus);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState<string>();
  const lock = useRef(false);
  async function attachPassage({ text, context }: ReadingLabPassage) {
    if (lock.current) return;
    const limit = CONVERSATION_FOCUS_LIMITS;
    if (text.trim().split(/\s+/).length > limit.maxSelectedPassageWords || text.length > limit.maxSelectedPassageChars) {
      setError(`Choose a passage of up to ${limit.maxSelectedPassageWords} words.`);
      return;
    }
    lock.current = true;
    setSaving(true);
    setError('');
    try {
      await setFocus({ coachSessionId: sessionId, focus: {
        kind: 'reading', source: 'reading_selection', readingId: focus.readingId, selectedText: text, contextSentence: context,
      } });
      setAccepted(text);
    } catch {
      setError('Couldn’t add this passage. Select it again to retry.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return <Sheet open={accepted === undefined} title={focus.title} variant="adaptive" maxWidth={768}
    dismissible={!saving} onClose={() => { if (!lock.current) onClose(); }}
    onClosed={() => { if (accepted) { onClose(); onPassage(accepted); } }}>
    {doc === undefined ? <ActivityIndicator color={colors.accent} />
      : !doc || doc.isDeleted ? <Label variant="muted">This Reading is unavailable.</Label>
        : <ReadingText paragraphs={readingFromDoc(doc).paragraphs} variant="article" translated={false}
          learningProfileId={profileId} startIndex={0} onSelect={() => setError('')} onDiscuss={selection => void attachPassage(selection)} />}
    {saving && <Label accessibilityLiveRegion="polite">Adding the passage…</Label>}
    {error && <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label>}
  </Sheet>;
}

function ConversationFocus({ coachSessionId, focus, allowed, busy, onChange, onOpenReading }: {
  coachSessionId: Id<'coachSessions'>;
  focus: Focus;
  allowed: boolean;
  busy: boolean;
  onChange?: () => void;
  onOpenReading?: () => void;
}) {
  const colors = useColors();
  const open = useAction(api.domains.coaching.actions_interface.openFocusedGeneral);
  const remove = useMutation(api.domains.coaching.interface.removeConversationFocus);
  const dismiss = useMutation(api.domains.coaching.interface.dismissFocusedOpening);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(false);
  const requestedOpening = useRef(false);

  useEffect(() => {
    if (!allowed || !focus.available || focus.openingStatus !== 'pending') return;
    const request = () => { void open({ coachSessionId }).catch(() => setError(true)); };
    if (!requestedOpening.current) {
      requestedOpening.current = true;
      request();
    }
    const retry = setInterval(request, CONVERSATION_FOCUS_LIMITS.openingClaimLeaseMs + 1_000);
    return () => clearInterval(retry);
  }, [allowed, coachSessionId, focus.available, focus.openingStatus, open]);

  async function apply(action: 'open' | 'remove' | 'dismiss') {
    if (working) return;
    setWorking(true);
    setError(false);
    try { await (action === 'open' ? open : action === 'remove' ? remove : dismiss)({ coachSessionId }); }
    catch { setError(true); }
    finally { setWorking(false); }
  }
  const openingFailed = focus.openingStatus === 'failed';
  const title = focus.available ? focus.kind === 'reading' ? focus.title
    : focus.terms.map(term => term.term).join(' · ') || focus.labels.join(' · ') : 'This material is unavailable.';
  return (
    <View style={{ gap: 4 }}>
      {focus.available && focus.openingStatus === 'pending' && !error && <Label variant="caption" accessibilityLiveRegion="polite">L2 is preparing an opening…</Label>}
      {(openingFailed || error) && <View style={styles.actions}>
        <Label variant="caption" style={styles.fill} color={colors.danger}>{openingFailed ? 'L2 couldn’t begin this conversation.' : 'Couldn’t update the Conversation Focus.'}</Label>
        {(openingFailed || focus.openingStatus === 'pending') && <>
          <Button label="Retry" variant="ghost" disabled={working || busy || !allowed} onPress={() => void apply('open')} />
          <Button label="I’ll start" variant="ghost" disabled={working || busy || !allowed} onPress={() => void apply('dismiss')} />
        </>}
      </View>}
      <View style={styles.focusRow}>
        {onOpenReading ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${title}`}
          disabled={working || busy || !allowed} onPress={onOpenReading} style={[styles.focusRow, styles.fill]}>
          <BookOpen size={16} color={colors.accent} />
          <Label variant="caption" color={colors.accent} style={styles.fill} numberOfLines={1}>{title}</Label>
        </Pressable> : <>
          <Bookmark size={16} color={colors.muted} />
          <Label variant="caption" style={styles.fill} numberOfLines={1}>{title}</Label>
        </>}
        {onChange && <IconButton icon={Pencil} label="Change Conversation Focus" size={16} disabled={working || busy} onPress={onChange} />}
        <IconButton icon={X} label="Remove Conversation Focus" size={16} disabled={working || busy} onPress={() => void apply('remove')} />
      </View>
    </View>
  );
}

const welcomeExit = FadeOut.duration(motionTiming('fast').duration);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { width: '100%', maxWidth: 672, alignSelf: 'center', paddingHorizontal: 16 },
  desktopHomeColumn: { flexGrow: 1, maxWidth: desktopHomeLayout.contentWidth + 32 },
  overlayHeader: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 },
  setupCompact: { paddingTop: 144 },
  setupWide: { paddingTop: 160 },
  homeContent: { flexGrow: 1 },
  homeComposer: { paddingTop: 6, paddingBottom: Platform.OS === 'web' ? 18 : 2 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
  threadContent: { flexGrow: 1 },
  thread: { gap: 18, paddingTop: 16, paddingBottom: 24 },
  threadEnd: { flexGrow: 1, justifyContent: 'flex-end' },
  readingScroll: { marginBottom: -56 },
  readingThreadWide: { maxWidth: 768, paddingHorizontal: 24 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dockContent: { gap: 4, paddingTop: 4, paddingBottom: 2 },
  suggestions: { flexGrow: 0 },
  guidedExitError: { position: 'absolute', zIndex: 7, bottom: 90, paddingVertical: 8 },
  focusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
