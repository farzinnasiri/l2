import { useAction, useMutation, useQuery } from 'convex/react';
import { useIsFocused, useLocalSearchParams, useNavigation, usePathname, usePreventRemove, useRouter, type ErrorBoundaryProps } from 'expo-router';
import { Bookmark, BookOpen, Camera, Images, Pencil, X } from 'lucide-react-native';
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import {
  ActivityIndicator, AppState, BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle,
} from 'react-native';
import { KeyboardAvoidingView } from '@/platform/keyboard/keyboard';
import { haptic } from '@/platform/haptics';
import { CoachFace } from './coach-face';
import Animated, { Easing, FadeIn, FadeOut, FadeOutDown, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { Button, IconButton, Label, Waiting, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { FOCUS_QUICK_ACTION_MESSAGES, GENERAL_CONVERSATION_QUICK_ACTIONS, GENERAL_CONVERSATION_QUICK_ACTION_MESSAGES, READING_QUICK_ACTIONS } from '@/domains/coaching/quick-actions';
import { Sheet, type SheetAnchor } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { motionTiming } from '@/theme/motion';
import { createWideEvent } from '@shared/observability/wide-events';
import { ConversationFocusPicker } from './conversation-focus-picker';
import { CoachComposer, type ComposerHandle, type ComposerTemplate } from './coach-composer';
import { CoachHistory } from './coach-history';
import { registerHistoryWorkspace } from './history-handoff';
import { LanguageGlyphs } from '@/components/language-glyphs';
import { CoachHome, CoachHomeBackdrop, Suggestion as CardSuggestion, useCoachHomeData } from './coach-home';
import { ChipRail, GlassChip } from './chip-rail';
import { useFaceFlight } from './face-flight';
import { desktopHomeLayout } from './home-layout';
import { CoachHomeHeader } from './coach-home-header';
import { CoachTurns, LatestCoachTurn, useCoachTranscript } from './coach-transcript';
import { conversationLayout, conversationMask } from './conversation-layout';
import { ReadingLabSetup, ReadingLabArticle, ReadingLabDiscussion, ReadingLabHeader, useReadingLabFinish, type ReadingLabPassage } from './reading-lab';
import { StructuredActivityEntry } from './structured-entry';
import { structuredEnabled, structuredError, structuredMode, type SessionPreset, type StructuredMode } from './structured-model';
import { StructuredSession } from './structured-sessions';
import { StructuredSetup } from './structured-setup';
import { SpeakingSetup } from './structured-speaking';
import { SpeakingSession } from './structured-speaking-transcript';
import { StructuredError, StructuredPage, useSessionAside } from './structured-ui';
import { MAX_MESSAGE_LENGTH, newClientTurnId, useCoachConversation, type TurnInput } from './use-coach-conversation';
import { bringIntoTalkItems, CoachAttachmentPreview, MAX_COACH_ATTACHMENTS, takeImagesHandedToChat, useCoachAttachments, type ImageDraft } from './coach-attachments';
import { ProductionAssistance } from './production-assistance';
import { usePersistentComposer } from './persistent-composer';
import { ReadingText } from '@/domains/reading/reading-text';
import { readingFromDoc } from '@/domains/reading/projections';
import { CONVERSATION_FOCUS_LIMITS } from '@shared/coaching/policy';
import { startHomeCompanionFlight } from '@/shell/home-companion-flight';
import { appDestination } from '@/shell/return-destination';
import { goBack, goToTab } from '@/shell/navigation';
import { authoredOutcomeByKey } from '@shared/challenges/packs';
import type { AuthoredChallenge, RoleplayChallengeStep } from '@shared/challenges/model';
import { runWithOneTransientRetry } from '@/domains/coaching/transient-action-retry';
import { roleplayChannelLabel, type CardLaunchIntent } from './chat-card-renderer';

type Profile = NonNullable<ReturnType<typeof useL2>['profile']>;
const CLEARED_HOME_PARAMS = Object.fromEntries(['coachSessionId', 'sessionId', 'readingLab', 'readingFocus', 'mode', 'activity',
  'chatDraft', 'chatSend', 'compose', 'fromHome'].map(key => [key, undefined]));
const generateRoleplay = api.domains.roleplay.actions_interface.generateScenario;
type RoleplaySetupRequest = Omit<FunctionArgs<typeof generateRoleplay>, 'coachSessionId' | 'clientRequestId'>;
type CardSessionLaunch = {
  messageId?: Id<'chatMessages'>;
  clientRequestId?: string;
} & (
  | { kind: 'roleplay'; title: string; parentId?: Id<'coachSessions'>; request: RoleplaySetupRequest }
  | { kind: 'news'; region: string; topic?: string }
);

function challengeExerciseRef(challenge: AuthoredChallenge, step: RoleplayChallengeStep): RoleplaySetupRequest['exerciseRef'] {
  const { outcomeKey, criterionKey, variantKey, rubricVersion } = step;
  return { challengeKey: challenge.challengeKey, edition: challenge.edition, outcomeKey, criterionKey, variantKey, rubricVersion };
}

function latestTurnCardDecided(messages: readonly { role: string; ui?: { kind: string; phase?: string } | null }[]) {
  const turnStart = messages.findLastIndex((message) => message.role === 'user');
  return messages.slice(turnStart + 1).some((message) => message.ui?.kind === 'card_v2'
    && (message.ui.phase === 'applied' || message.ui.phase === 'withdrawn'));
}

const SEND_ERRORS = {
  upload: 'Couldn’t upload these images.',
  allowance: 'Your time with L2 is used up for today.',
  session_allowance: 'You’ve reached the limit for this conversation. Start a new conversation to keep going.',
  unavailable: 'This conversation isn’t available right now.',
  conflict: 'The conversation changed on another device. Review the latest replies before trying again.',
  send: 'Couldn’t confirm that your message was sent.',
};

export function CoachingWorkspace() {
  const { learningProfileId, loading, profile, user } = useL2();
  if (loading) return <Waiting label="Getting Home ready…" />;
  if (!learningProfileId || !profile) return <Waiting label="Opening your Learning Profile…" />;
  return <ProfileWorkspace key={learningProfileId} profile={profile} name={user?.displayName} />;
}

export function CoachingError({ error, retry }: ErrorBoundaryProps) {
  const colors = useColors();
  return (
    <View style={[styles.empty, { backgroundColor: colors.background }]}>
      <Label variant="heading">Couldn’t open the conversation</Label>
      <Label variant="caption" style={{ textAlign: 'center' }}>{error.message}</Label>
      <Button label="Try again" onPress={() => void retry()} />
      <Button label="Back to Home" variant="ghost" onPress={() => { goToTab('/home'); void retry(); }} />
    </View>
  );
}

function ProfileWorkspace({ profile, name }: { profile: Profile; name?: string }) {
  const router = useRouter();
  const navigation = useNavigation();
  const path = usePathname();
  const focused = useIsFocused();
  const colors = useColors();
  const params = useLocalSearchParams<{ coachSessionId?: string; sessionId?: string; readingLab?: string; readingFocus?: string; mode?: string; activity?: string;
    fromHome?: string; chatDraft?: string; chatSend?: string; compose?: string }>();
  const { readingLab, mode: requestedMode, activity: requestedActivity, fromHome } = params;
  const requestedSessionId = parseSessionId(params.coachSessionId) ?? parseSessionId(params.sessionId);
  const setupMode = structuredMode(requestedMode);
  const activityId = typeof requestedActivity === 'string' && /^[a-z0-9]{20,64}$/.test(requestedActivity)
    ? requestedActivity as Id<'masteryMissions'> : null;
  const [setupPreset, setSetupPreset] = useState<SessionPreset>();
  const [cardSetup, setCardSetup] = useState<CardSessionLaunch | null>(null);
  const launchedCards = useRef(new Map<Id<'chatMessages'>, Id<'coachSessions'>>());
  const learningProfileId = profile.learningProfileId;
  const cardSessionSetup = cardSetup;
  const [localSession, setLocalSession] = useState<Id<'coachSessions'> | null>(null);
  const coachSessionId = setupMode || activityId || readingLab === '1' && !requestedSessionId ? null
    : localSession ?? parseSessionId(requestedSessionId);
  const { width } = useWindowDimensions();
  const [typedDraft, setDraft] = useState<string | null>(null);
  const composerRef = useRef<ComposerHandle>(null);
  const restoreComposerFocus = useRef(false);
  const [template, setTemplate] = useState<ComposerTemplate | null>(null);
  const [dictating, setDictating] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolsAnchor, setToolsAnchor] = useState<SheetAnchor>();
  const afterTools = useRef<'library' | 'camera' | 'focus' | null>(null);
  const focusPickerTrigger = useRef<HTMLElement | null>(null);
  const [focusReadingOpen, setFocusReadingOpen] = useState(false);
  const [focusPickerOpen, setFocusPickerOpen] = useState(false);
  const play = useInteractionSound();
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyTrigger = useRef<ComponentRef<typeof View>>(null);
  const [readingDiscussion, setReadingDiscussion] = useState<{ id: Id<'readingLabPieces'>; open: boolean; passage?: ReadingLabPassage } | null>(null);
  const [now, setNow] = useState(Date.now);
  const checkIn = useQuery(api.domains.coaching.check_ins_interface.getToday, coachSessionId ? 'skip' : { learningProfileId });
  const conversation = useCoachConversation({
    learningProfileId, coachSessionId, selectSession: adoptSession,
    continueSession: checkIn ? { coachSessionId: checkIn.coachSessionId, turnCount: 0 } : null,
  });
  const draft = typedDraft ?? conversation.recoveredDraft ?? '';
  useEffect(() => {
    if (!focused || !localSession) return;
    if (localSession === requestedSessionId) setLocalSession(null);
    else router.setParams({ coachSessionId: localSession });
  }, [focused, localSession, requestedSessionId, router]);
  const { session, messages, pending, busy, turns } = conversation;
  const availability = useQuery(api.domains.coach_access.availability_interface.getStatus, { learningProfileId });
  const generalTurn = useQuery(api.domains.coach_access.availability_interface.getGeneralTurn,
    coachSessionId && !setupMode && !activityId ? { learningProfileId, coachSessionId } : 'skip');
  const speakingAvailability = useQuery(api.domains.speaking.interface.availability,
    structuredEnabled('speaking', profile) ? { learningProfileId } : 'skip');
  const article = useQuery(api.domains.reading.lab_interface.getForConversation,
    session?.generalConversationId && (readingLab === '1' || session.readingLabSessionId || session.mode === 'reading_lab')
      ? { generalConversationId: session.generalConversationId } : 'skip');
  const focus = useQuery(api.domains.coaching.interface.getConversationFocus,
    session?.mode === 'general' && session.origin === 'chat' && !session.readingLabSessionId
      ? { coachSessionId: session.id } : 'skip');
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
  const isHome = !coachSessionId && !isReadingLab && !pending && !setupMode && !activityId && !cardSessionSetup;
  const chatStartShown = isHome && Platform.OS !== 'web' && path === '/chat';
  const faceFlight = useFaceFlight();
  const isSupported = session && session.origin === 'chat' && (session.mode === 'general' || session.mode === 'reading_lab');
  const activeFocus = focus?.status === 'active' ? focus : null;
  const effectiveLanguage = activeFocus?.language ?? profile.learningLanguage;
  const openingPending = activeFocus?.openingStatus === 'pending';
  const blocked = !isReadingLab && (activeFocus?.available
    ? availability?.capabilities.conversation_focus.allowed === false
    : (coachSessionId ? generalTurn : availability?.capabilities.general_conversation)?.allowed === false);
  const canSend = !busy && !pending && !blocked && !openingPending && !readingSetup && !(activeFocus && !activeFocus.available) && (!coachSessionId || Boolean(isSupported && turns !== undefined));
  const loadedArticle = article?.status === 'ready' ? article : null;
  const readingFinish = useReadingLabFinish(loadedArticle, () => scroller.current?.scrollToEnd({ animated: true }));
  const readingFocused = Boolean(loadedArticle && params.readingFocus === '1');
  const readingOrientationPending = Boolean(loadedArticle?.orientation && !loadedArticle.startedReadingAt);
  const currentDiscussion = readingDiscussion?.id === loadedArticle?._id ? readingDiscussion : null;
  const readingDiscussionOpen = currentDiscussion?.open ?? Boolean(pending);
  const readingPassage = currentDiscussion?.passage;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const { follow, away, unread, scrollProps } = useCoachTranscript(scroller, messages, !loadedArticle || !!loadedArticle.consumedAt, coachSessionId);
  const fullCoachAccess = availability?.capabilities.conversation_focus.allowed === true;
  const showFocusPicker = fullCoachAccess
    && !isReadingLab && !mode && !activityId;
  const latest = messages.at(-1);
  const productionEnabled = !blocked && !activeFocus
    && !isHome && !mode && !activityId && !cardSessionSetup && !readingSetup
    && (isReadingLab ? Boolean(loadedArticle && readingDiscussionOpen) : Boolean(isSupported || pending));
  useEffect(() => { if (!productionEnabled) setTemplate(null); }, [productionEnabled]);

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
      if (path === '/chat') goBack('/home');
      else showInPlace({});
      return;
    }
    if (path === '/home' && isHome && id) {
      router.push({ pathname: '/chat', params: { coachSessionId: id, fromHome: '1' } });
      return;
    }
    showInPlace({ coachSessionId: id, fromHome });
  }

  function showInPlace(next: Record<string, string | undefined>) {
    if (path === '/chat') router.replace({ pathname: '/chat', params: next });
    else router.setParams({ ...CLEARED_HOME_PARAMS, ...next });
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
    router.push(destination);
  }

  function closeCardSetup() {
    if (cardSetup) setCardSetup(null);
    else selectSession('');
  }

  function launchCard({ messageId, receipt, challenge }: CardLaunchIntent) {
    if (!navigation.isFocused()) return;
    if (challenge) {
      goToTab('/plan');
      return;
    }
    const launch = receipt.launch;
    const reading = launch?.kind === 'news' || launch?.kind === 'reading_lab' || receipt.route === '/home?mode=reading_lab';
    const resumeId = launchedCards.current.get(messageId)
      ?? (receipt.coachSessionId !== coachSessionId ? receipt.coachSessionId : undefined);
    if (resumeId) { openCardSession(resumeId, reading); return; }
    const [route, query] = (receipt.route ?? '').split('?', 2);
    const launchParams = new URLSearchParams(query);
    const activity = launchParams.get('activity') ?? undefined;

    if (launch?.kind === 'roleplay' && 'channel' in launch && !activity) {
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
  const handleAndroidBack = focused && (Boolean(cardSetup) || Boolean(coachSessionId || readingLab === '1' || setupMode || activityId)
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

  function send(input: TurnInput, fromComposer = false, handedImages: ImageDraft[] = []) {
    const images = handedImages.length ? handedImages : fromComposer && hasAttachments ? attachments.images : [];
    const attach = images.length > 0;
    if (!canSend || dictating || attachments.busy || (!input.content.trim() && !attach)) return;
    const restoreFocus = fromComposer && isHome && width >= 640 && composerRef.current?.isFocused();
    if (isReadingLab && readingPassage) input = { ...input, readingLabSelection: readingPassage };
    if (handedImages.length) attachments.adopt(handedImages);
    const started = conversation.submit(attach ? { ...input, clientTurnId: attachments.turnId() } : input, undefined, attach
      ? { previews: images, prepare: () => attachments.upload(images), onSent: () => attachments.clear(true) } : undefined);
    if (!started) return;
    if (chatStartShown) faceFlight.launch();
    if (isHome) startHomeCompanionFlight();
    restoreComposerFocus.current = !!restoreFocus;
    play('interaction.confirm');
    follow();
    if (loadedArticle) setReadingDiscussion({ id: loadedArticle._id, open: true, passage: readingPassage });
    if (fromComposer) {
      setDraft(current => (current ?? draft) === input.content ? '' : current);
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

  function draftInChat(prompt: string) {
    setTemplate(null);
    setDraft(current => draft.trim() ? current ?? draft : prompt.slice(0, MAX_MESSAGE_LENGTH));
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  const consumeChatDraft = useEffectEvent((prompt: string) => {
    draftInChat(prompt);
    router.setParams({ chatDraft: undefined });
  });
  // A message written in the quick composer arrives with chatSend: send it once the conversation can take it.
  const consumeChatSend = useEffectEvent((content: string) => {
    router.setParams({ chatDraft: undefined, chatSend: undefined });
    send({ content: content.slice(0, MAX_MESSAGE_LENGTH) }, false, canAttach ? takeImagesHandedToChat() : []);
  });
  useEffect(() => {
    if (!focused || cardSessionSetup) return;
    const content = typeof params.chatDraft === 'string' ? params.chatDraft.trim() : '';
    if (params.chatSend === '1') { if (canSend) consumeChatSend(content); }
    else if (content) consumeChatDraft(content);
  }, [canSend, cardSessionSetup, focused, params.chatDraft, params.chatSend]);
  const consumeCompose = useEffectEvent(() => {
    router.setParams({ compose: undefined });
    requestAnimationFrame(() => composerRef.current?.focus());
  });
  useEffect(() => {
    if (focused && params.compose === '1' && canSend) consumeCompose();
  }, [canSend, focused, params.compose]);

  const newConversation = !isHome && !mode && !isReadingLab && !cardSessionSetup && fullCoachAccess;

  const exitToHome = cardSessionSetup ? closeCardSetup
    : savedMode === 'guided_learning' ? () => void handleExitGuidedLearning(() => selectSession('')) : () => selectSession('');
  const historyHandoff = useRef({ open: selectSession, removed: (id: Id<'coachSessions'>) => { if (id === coachSessionId) selectSession(''); } });
  useLayoutEffect(() => {
    historyHandoff.current = { open: selectSession, removed: id => { if (id === coachSessionId) selectSession(''); } };
  });
  useEffect(() => {
    if (!focused) return;
    return registerHistoryWorkspace({ open: id => historyHandoff.current.open(id), removed: id => historyHandoff.current.removed(id) });
  }, [focused]);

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
    speak={!mode && !activityId && !isReadingLab && structuredEnabled('speaking', profile)
      ? () => openMode('speaking') : undefined}
    disabled={!canSend || attachments.busy} attach={canAttach || showFocusPicker ? anchor => { rememberFocusPickerTrigger(); setToolsAnchor(anchor); setToolsOpen(true); } : undefined}
    attachMenu={{
      items: bringIntoTalkItems({ images: canAttach, focus: showFocusPicker, full: attachments.images.length >= MAX_COACH_ATTACHMENTS || attachments.busy }),
      onSelect: id => {
        if (id === 'focus') { rememberFocusPickerTrigger(); setFocusPickerOpen(true); }
        else void attachments.pick(id === 'camera' ? 'camera' : 'library');
      },
    }}
    onDropImages={canAttach ? files => void attachments.addDroppedImages(files) : undefined}
    hasAttachments={hasAttachments} attachments={canAttach && !pending?.previews?.length ? <CoachAttachmentPreview attachments={attachments} /> : undefined} />;
  const suggestions = latest?.role === 'assistant' && !latestTurnCardDecided(messages) ? latest.suggestions ?? [] : [];
  const focusActions = activeFocus?.kind === 'terms' ? (activeFocus.terms.length === 1
    ? [{ id: 'term_nuance', label: 'Explain the nuance' }, { id: 'term_use', label: 'Use it naturally' }] as const
    : [{ id: 'terms_connect', label: 'Connect these terms' }, { id: 'terms_use', label: 'Use these terms' }] as const) : READING_QUICK_ACTIONS;
  const conversationReady = !setupMode && !activityId && !cardSessionSetup && !savedMode && session !== null && (!session || Boolean(isSupported))
    && !loadingSavedReading && !readingSetup;
  const showConversationDock = !readingFocused && conversationReady && (!isHome || compactHome);
  const showPersistentWriter = Platform.OS === 'web' && !compactConversation
    && (isHome || showConversationDock && !readingOrientationPending);
  const { writer, portal } = usePersistentComposer(showPersistentWriter, isHome, composer);
  const turnRows = <CoachTurns messages={messages} pending={pending} language={effectiveLanguage}
    onCardLaunch={launchCard} onCardPrompt={draftInChat}
    readingLabSessionId={loadedArticle?._id} readingLabParagraphs={loadedArticle?.paragraphs}
    waitingLabel={attachments.busy ? 'Uploading images' : undefined} hideAvatar={isReadingLab || !activeFocus}
    error={pending?.failure ? <>
      <Label color={colors.danger}>{pending.failure === 'upload' ? attachments.error || SEND_ERRORS.upload : SEND_ERRORS[pending.failure]}</Label>
      <View style={styles.actions}>
        <Button label="Retry" variant="secondary" disabled={busy || blocked || pending.failure === 'session_allowance'
          || (pending.failure === 'conflict' && (!session || session.turnCount === pending.expectedTurnCount))} onPress={retry} />
        <Button label="Edit message" variant="ghost" onPress={editPending} />
      </View>
    </> : undefined} />;

  // Wide scenes put the picture beside the chat, over the margins the glyphs sit in.
  const roomForAside = useSessionAside();
  const sessionFillsWidth = savedMode === 'scene_description' && roomForAside;
  const webConversation = Platform.OS === 'web' && !isHome && conversationReady && !isReadingLab;
  const webSetup = Platform.OS === 'web' && Boolean(cardSessionSetup || readingSetup || setupMode && setupMode !== 'speaking');
  const setupClearance = webSetup && (compactConversation ? styles.setupCompact : styles.setupWide);
  // On the phone a practice draws its own header (Back, title, Finish); a call keeps the app's header for its way back.
  const practiceOwnsHeader = Platform.OS !== 'web' && Boolean(session) && !setupMode && !activityId && (Boolean(loadedArticle) || savedMode === 'scene_description'
    || savedMode === 'guided_learning' || savedMode === 'roleplay' && roleplay != null && roleplay.channel !== 'call');
  const overlayHeader = webConversation || webSetup || Platform.OS === 'web' && (savedMode === 'guided_learning' || savedMode === 'roleplay' || savedMode === 'scene_description');

  return (
    <KeyboardAvoidingView style={[styles.fill, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined} automaticOffset>
      <View ref={faceFlight.root} style={styles.fill}>
      {isHome ? <CoachHomeBackdrop language={profile.learningLanguage} /> : !sessionFillsWidth && <LanguageGlyphs />}
      {!readingFocused && !practiceOwnsHeader && <View style={overlayHeader && styles.overlayHeader}><CoachHomeHeader onBack={path === '/chat' ? () => goBack('/home') : undefined} data={data} historyTrigger={historyTrigger}
        faceRef={faceFlight.header} faceHidden={chatStartShown || faceFlight.flying}
        newConversation={newConversation}
        onUtilityOpen={() => setHistoryOpen(false)}
        historyDisabled={Boolean(coachSessionId && (session === undefined || isSupported && turns === undefined))}
        onHistory={() => { if (!busy && !attachments.busy) setHistoryOpen(true); }}
        onExit={isHome || path === '/chat' ? undefined : exitToHome}
        onHome={isHome ? undefined : newConversation ? () => void openNewConversation() : exitToHome} /></View>}
      {guidedExitError && <Label color={colors.danger} accessibilityLiveRegion="polite" style={[styles.column, styles.guidedExitError, { backgroundColor: colors.background }]}>Couldn’t pause this lesson. Try again.</Label>}
      {newConversationError && <Label color={colors.danger} accessibilityLiveRegion="polite" style={styles.column}>Couldn’t start a new conversation. Try again.</Label>}
      {cardSessionSetup ? (
        <View style={[styles.fill, setupClearance]}>
          <CardSessionSetup launch={cardSessionSetup} learningProfileId={learningProfileId}
            allowed={availability?.capabilities[cardSessionSetup.kind === 'news' ? 'reading_lab_start' : 'roleplay_start'].allowed}
            onClose={closeCardSetup}
            onOpen={id => {
              if (cardSessionSetup.messageId) launchedCards.current.set(cardSessionSetup.messageId, id);
              if (navigation.isFocused()) openCardSession(id, cardSessionSetup.kind === 'news');
            }} />
        </View>
      ) : chatStartShown ? (
        <ChatStart starters={data?.conversationStarters ?? []} disabled={!canSend} heroRef={faceFlight.hero}
          hidden={Boolean(draft.trim()) || attachments.busy || dictating} onPick={draftInChat} />
      ) : isHome ? (
        <>
        <Animated.View key="welcome" style={styles.fill} exiting={welcomeExit}>
            <ScrollView style={styles.fill} contentContainerStyle={styles.homeContent} keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic">
              <View style={[styles.column, compactHome ? styles.homeContent : styles.desktopHomeColumn]}>
                <CoachHome profile={profile} name={name} now={now} data={data} availability={availability} compact={compactHome}
                  disabled={!canSend} composer={compactHome ? null : writer} onPrompt={send}
                  showStarters={!draft.trim() && !attachments.busy && !dictating}
                  onFacePress={() => composerRef.current?.focus()}
                  checkIn={checkIn ?? null} onOpenCheckIn={selectSession} />
                {blocked && <Label variant="muted">Your time with L2 is used up for today. Your Readings and Library stay open.</Label>}
              </View>
            </ScrollView>
        </Animated.View>
        </>
      ) : activityId ? (
        <StructuredActivityEntry key={activityId} id={activityId} profile={profile} availability={availability}
          speakingAvailability={speakingAvailability} onExit={() => selectSession('')} onOpen={selectSession} onOpenReading={id => {
            showInPlace({ coachSessionId: id, readingLab: '1', fromHome });
          }} />
      ) : setupMode ? (
        !structuredEnabled(setupMode, profile) ? <View style={styles.empty}><Label variant="muted">This Coach mode is unavailable.</Label></View>
          : setupMode === 'speaking' ? <SpeakingSetup profile={profile} availability={speakingAvailability} onExit={() => selectSession('')} />
            : <View key={setupMode} style={[styles.fill, setupClearance]}>
              <StructuredSetup mode={setupMode} profile={profile} availability={availability} preset={setupPreset} onOpen={selectSession} />
            </View>
      ) : savedMode && session ? (
        savedMode === 'speaking' && session.speakingSessionId ? <SpeakingSession key={session.id} id={session.speakingSessionId} onExit={() => selectSession('')} />
          : <StructuredSession key={session.id} session={session} onHistory={() => setHistoryOpen(true)} availability={availability} underOverlayHeader={overlayHeader} onOpen={selectSession} onRestart={openMode} onHome={() => selectSession('')} />
      ) : session === null || (session && !isSupported) ? (
        <View style={styles.empty}>
          <Label variant="muted">{session ? 'This session type is still moving to the new L2 app.' : 'This session is unavailable for the current Learning Profile.'}</Label>
          <Button label="Back to Home" onPress={() => selectSession('')} />
        </View>
      ) : loadingSavedReading ? (
        <Waiting label="Opening your reading…" />
      ) : readingSetup ? (
        <View style={[styles.fill, setupClearance]}>
          <ReadingLabSetup learningProfileId={learningProfileId} session={session} article={article} interestAreas={profile.interestAreas}
              allowed={availability?.capabilities.reading_lab_start.allowed === true}
              onSession={id => router.setParams({ coachSessionId: id, readingLab: '1' })} />
        </View>
      ) : (
        <View key="conversation" style={styles.fill}>
          {loadedArticle && !readingFocused && <View style={styles.column}>
            <ReadingLabHeader article={loadedArticle} finishing={readingFinish} onHome={() => selectSession('')} onHistory={() => setHistoryOpen(true)} />
          </View>}
          {loadedArticle && readingFinish.sheet}
          <ScrollView ref={scroller} style={[styles.fill, webConversation && conversationMask, loadedArticle && !readingFocused && styles.readingScroll]} {...scrollProps} keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            contentContainerStyle={[!loadedArticle && styles.threadContent,
              webConversation && (compactConversation ? conversationLayout.phoneHeaderClearance : conversationLayout.desktopHeaderClearance)]}>
            <View style={[styles.column, styles.thread, !loadedArticle && styles.threadEnd, loadedArticle && !compactConversation && styles.readingThreadWide,
              webConversation && conversationLayout.transcript, webConversation && !compactConversation && conversationLayout.desktopTranscript]}>
              {loadedArticle && <ReadingLabArticle article={loadedArticle} finishing={readingFinish} orientationInDock onExit={() => selectSession('')}
                onFocusChange={next => router.setParams({ readingFocus: next ? '1' : undefined })} onDiscuss={passage => {
                if (readingFocused) router.setParams({ readingFocus: undefined });
                if (!readingDiscussionOpen) play('overlay.expand');
                setReadingDiscussion({ id: loadedArticle._id, open: true, passage });
              }} />}
              {coachSessionId && turns === undefined && !pending && !messages.length ? <ActivityIndicator color={colors.accent} /> : null}
              {turns && !messages.length && !pending && !loadedArticle && !activeFocus
                ? <Label variant="muted">Say hello or tell L2 what you’d like to work on.</Label> : null}
              {!loadedArticle && turnRows}
            </View>
          </ScrollView>
          {away && !loadedArticle && <LatestCoachTurn unread={unread} onPress={() => follow(true)} />}
        </View>
      )}
      {showConversationDock && <View key="conversation-composer"
        style={[styles.column, compactHome ? styles.homeComposer : styles.dockContent,
          (webConversation || loadedArticle) && conversationLayout.dock, (webConversation || loadedArticle) && !compactConversation && conversationLayout.desktopDock]}>
        {!isHome && <>
          {activeFocus && coachSessionId && <ConversationFocus key={`${coachSessionId}:${activeFocus.attachedAt}`} coachSessionId={coachSessionId} focus={activeFocus}
            allowed={fullCoachAccess && focused} busy={busy}
            onOpenReading={activeFocus.kind === 'reading' && activeFocus.available ? () => setFocusReadingOpen(true) : undefined}
            onChange={showFocusPicker ? () => { rememberFocusPickerTrigger(); setFocusPickerOpen(true); } : undefined} />}
          {canSend && !dictating && !draft.trim() && !hasAttachments && !template &&
            !isReadingLab && (activeFocus || suggestions.length > 0) && (
            <SuggestionRail>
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
            </SuggestionRail>
          )}
          {blocked && <Label variant="muted">{activeFocus?.available ? 'This Conversation Focus isn’t available right now.'
            : generalTurn?.code === 'COACH_SESSION_BUDGET_EXHAUSTED' ? SEND_ERRORS.session_allowance : SEND_ERRORS.allowance}</Label>}
        </>}
        <View accessibilityRole={productionEnabled ? "group" : undefined}
          accessibilityLabel={productionEnabled ? "Production help" : undefined}
          style={Platform.OS === 'web' && (productionEnabled || loadedArticle) ? [conversationLayout.productionSurface, {
          backgroundColor: colors.background, borderColor: colors.accent + '33',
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
        </View>
      </View>}
      {portal}
      {faceFlight.overlay}
      <Sheet open={toolsOpen} title="Bring into this talk" variant="adaptive" anchor={toolsAnchor} anchorWidth={340} onClose={() => setToolsOpen(false)}
        onClosed={() => {
          const next = afterTools.current;
          afterTools.current = null;
          if (next === 'focus') setFocusPickerOpen(true);
          else if (next) void attachments.pick(next);
        }}>
        {canAttach && <ToolRow Icon={Images} title="Add images" detail="JPEG, PNG or WebP. Up to 4."
          disabled={attachments.images.length >= 4 || attachments.busy}
          onPress={() => {
            if (Platform.OS === 'web') void attachments.pick();
            else afterTools.current = 'library';
            setToolsOpen(false);
          }} />}
        {canAttach && Platform.OS !== 'web' && <ToolRow Icon={Camera} title="Take a photo" detail="A menu, a sign, a label. L2 helps you read it."
          disabled={attachments.images.length >= 4 || attachments.busy}
          onPress={() => { afterTools.current = 'camera'; setToolsOpen(false); }} />}
        {showFocusPicker && <ToolRow Icon={Bookmark} title="Choose a Conversation Focus" detail="Bring in some of your words or a reading."
          onPress={() => {
            afterTools.current = 'focus';
            setToolsOpen(false);
          }} />}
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
        onRemoved={id => { if (id === coachSessionId) selectSession(''); }}
        trigger={Platform.OS === 'web' && !compactConversation ? historyTrigger : undefined} />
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
        const sessionSeparateFromSourceChat = parent.current ??= await create({ learningProfileId });
        if (!mounted.current) return;
        const generalConversationId = sessionSeparateFromSourceChat.generalConversationId;
        if (!generalConversationId) throw new Error('Reading Lab requires a conversation');
        const result = await runWithOneTransientRetry(() => news({
          generalConversationId, clientRequestId, topicSource: 'news', newsRegion: launch.region, topic: launch.topic,
          format: 'article', length: 'short', difficulty: 'adaptive',
        }));
        if (result?.status === 'failed') requestId.current = undefined;
        if (!result || result.status === 'failed') throw new Error('Reading Lab is unavailable');
        if (!mounted.current) return;
        if (result.status === 'ready') onOpen(result.coachSessionId ?? sessionSeparateFromSourceChat.id);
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
    {!!error && <StructuredError message={error} />}
    {allowed === false && <Label variant="muted">
      This activity is unavailable right now.
    </Label>}
    <View style={styles.actions}>
      <Button label={busy ? 'Preparing…' : error ? 'Retry' : launch.kind === 'news' ? 'Create reading' : 'Start roleplay'}
        disabled={busy || !allowed} onPress={() => void open()} />
      <Button label="Back" variant="ghost" onPress={onClose} />
    </View>
  </StructuredPage>;
}

function parseSessionId(value: string | null | undefined): Id<'coachSessions'> | null {
  return value && /^[a-z0-9]{20,64}$/.test(value) ? value as Id<'coachSessions'> : null;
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
    {!!error && <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label>}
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

function ToolRow({ Icon, title, detail, disabled, onPress }: {
  Icon: typeof Images; title: string; detail: string; disabled?: boolean; onPress: () => void;
}) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityHint={detail} disabled={disabled} onPress={onPress}
    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.toolRow, {
      backgroundColor: pressed || hovered ? colors.mutedSurface : 'transparent', opacity: disabled ? 0.45 : 1,
    }]}>
    <View style={[styles.toolIcon, { backgroundColor: colors.accentSoft }]}><Icon size={18} color={colors.accent} /></View>
    <View style={styles.toolCopy}>
      <Label style={styles.toolTitle}>{title}</Label>
      <Label variant="caption">{detail}</Label>
    </View>
  </Pressable>;
}

/** Taps that send a whole message: glass chips on a phone, the card-style pills on the web. */
function Suggestion({ label, onPress }: { label: string; onPress: () => void }) {
  if (Platform.OS === 'web') return <CardSuggestion label={label} onPress={onPress} />;
  return <GlassChip label={label} onPress={onPress} />;
}

function SuggestionRail({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'web') return <ChipRail>{children}</ChipRail>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
    style={styles.suggestions} contentContainerStyle={styles.actions}>{children}</ScrollView>;
}

const styles = StyleSheet.create({
  toolRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, cursor: 'pointer' } as ViewStyle,
  toolIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  toolCopy: { flex: 1, minWidth: 0, gap: 2 },
  toolTitle: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  fill: { flex: 1 },
  column: { width: '100%', maxWidth: 672, alignSelf: 'center', paddingHorizontal: 16 },
  desktopHomeColumn: { flexGrow: 1, maxWidth: desktopHomeLayout.contentWidth + 32 },
  overlayHeader: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 },
  setupCompact: { paddingTop: 84 },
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

const heroGlide = LinearTransition.duration(260).easing(Easing.bezier(0.77, 0, 0.175, 1));
const starterIn = FadeIn.duration(200);
const starterAway = FadeOut.duration(140);
const starterIntoComposer = FadeOutDown.duration(240).easing(Easing.bezier(0.77, 0, 0.175, 1));

/**
 * A new conversation on iPhone: L2, one line, and the day's starters above the composer. A starter goes into the
 * composer to be sent or changed; it drops toward it while the others fade, and L2 glides into the space they leave.
 */
function ChatStart({ starters, disabled, hidden, heroRef, onPick }: {
  starters: { message: string }[]; disabled: boolean; hidden: boolean;
  heroRef: RefObject<ComponentRef<typeof View> | null>; onPick: (content: string) => void;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState<string | null>(null);
  // Tapping anywhere that isn't a starter puts the keyboard away, as in Messages.
  return <Pressable accessible={false} onPress={Keyboard.dismiss} style={chatStart.wrap}>
    <Animated.View layout={reduced ? undefined : heroGlide} style={chatStart.hello}>
      <View ref={heroRef}><CoachFace size={72} expression="happy" /></View>
      <Label variant="heading" style={chatStart.title}>What’s on your mind?</Label>
      <Label variant="muted" style={chatStart.center}>Write or talk. L2 answers in the language you’re learning.</Label>
    </Animated.View>
    <View style={chatStart.starters}>
      {!hidden && starters.slice(0, 3).map(starter => <Animated.View key={starter.message} entering={reduced ? undefined : starterIn}
        exiting={reduced ? starterAway : starter.message === picked ? starterIntoComposer : starterAway}>
        <Pressable accessibilityRole="button" accessibilityHint="Puts it in the message box" disabled={disabled}
          onPress={() => {
            haptic('light');
            setPicked(starter.message);
            requestAnimationFrame(() => onPick(starter.message));
          }}
          style={({ pressed }) => [chatStart.starter, { borderColor: colors.border, backgroundColor: pressed ? colors.mutedSurface : colors.card }]}>
          <Label numberOfLines={2} style={chatStart.starterLabel}>{starter.message}</Label>
        </Pressable>
      </Animated.View>)}
    </View>
  </Pressable>;
}

const chatStart = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 20, paddingBottom: 12, gap: 28 },
  hello: { alignItems: 'center', gap: 10, marginBottom: 'auto', marginTop: 'auto' },
  title: { fontFamily: 'Inter-Bold', fontSize: 22, lineHeight: 28, letterSpacing: -0.45, textAlign: 'center' },
  center: { textAlign: 'center', maxWidth: 300 },
  starters: { gap: 8 },
  starter: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center' },
  starterLabel: { fontFamily: 'Inter-Medium', fontSize: 15, lineHeight: 20 },
});
