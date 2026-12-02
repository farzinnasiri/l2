import { useAction, useMutation, usePaginatedQuery, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useIsFocused } from 'expo-router/react-navigation';
import { ArrowLeft, CheckCircle2, ChevronDown, Layers3, RotateCcw, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, BackHandler, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { KeyboardAvoidingView } from '@/platform/keyboard/keyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, Label, useColors } from '@/components/ui';
import { CoachComposer, type ComposerHandle } from '@/domains/coaching/coach-composer';
import { TurnBubble } from '@/domains/coaching/coach-message';
import { uiLayout } from '@/theme/layout';
import { motionTiming } from '@/theme/motion';
import type { LanguageCode } from '@l2/domains/learning-profile/languages';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { newClientTurnId } from '@/domains/coaching/use-coach-conversation';
import { PlanSummary, formatGoalDate, type PlanningFollowUp } from './plan-summary';
import { PlanningGoals } from './planning-goals';

const planning = api.domains.learning_plan.planning_interface;
const maxMessage = 4_000;
type SavedSnapshot = FunctionReturnType<typeof planning.get>;
type Request = {
  requestId: string;
  content: string;
  firstRevision: number;
  selectedAmbitions?: string[];
  reportedGoalId?: string;
  reportedCommitmentId?: string;
};

export function PlanningConversation({ learningProfileId, language, languageCode, initialFollowUp, snapshot, onClose, embedded = false }: {
  learningProfileId: Id<'learningProfiles'>;
  language: string;
  languageCode: LanguageCode;
  initialFollowUp?: PlanningFollowUp;
  snapshot: SavedSnapshot;
  onClose: () => void;
  embedded?: boolean;
}) {
  const p = useColors();
  const play = useInteractionSound();
  const { top } = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= 640;
  const web = Platform.OS === 'web';
  const isFocused = useIsFocused();
  const { agreement, attempts, agreedPlanConversationId } = snapshot;
  const agreed = agreement?.agreed;
  const revision = agreement?.revision ?? 0;
  const [editing, setEditing] = useState<false | 'history'>(false);
  // Need help keeps the current plan beside the prefilled request, as on Next.
  const [revising, setRevising] = useState(initialFollowUp?.intent === 'help');
  const [scope, setScope] = useState<PlanningFollowUp | null | undefined>(undefined);
  const [input, setInput] = useState<string>();
  const [planSaved, setPlanSaved] = useState(false);
  const [savedCheckIn, setSavedCheckIn] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [committedRevision, setCommittedRevision] = useState(0);
  const [pending, setPending] = useState<Request | null>(null);
  const activeRequest = useRef<Request | null>(null);
  const running = useRef(false);
  const [restartDraft, setRestartDraft] = useState(false);
  const [hasNewReply, setHasNewReply] = useState(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const composer = useRef<ComposerHandle>(null);
  const followsLatest = useRef(true);
  const scrollMetrics = useRef({ y: 0, height: 0 });
  const earlier = useRef<{ y: number; height: number } | null>(null);
  const lastSeenTurn = useRef<string | undefined>(undefined);
  const [sentRequestId, setSentRequestId] = useState<string>();

  const candidate = scope === undefined ? initialFollowUp : scope;
  const goal = agreed?.goals.find(item => item.id === candidate?.goalId);
  const commitment = agreed?.commitments?.find(item => item.id === candidate?.commitmentId && item.goalId === goal?.id);
  const context = candidate && goal && (!candidate.commitmentId || commitment) ? candidate : null;
  const subject = commitment?.title ?? goal?.title;
  const prefill = context?.intent === 'adjust' ? `I didn’t get to this step: ${subject} Help me choose a better date or a smaller step.`
    : context?.intent === 'help' ? `I need help with this step: ${subject}` : '';
  // Help is a prefilled conversation; check-in, report and adjust focus one step.
  const focused = context && context.intent !== 'help' ? context : null;
  const draft = input ?? prefill;
  const disabled = busy || voiceBusy || committedRevision > revision;
  // A stored agreement with an empty conversation can be left by an older
  // restart. Only a truly new planner, or Start over, reopens the goal picker.
  const choosing = !focused && (restartDraft || !agreement);
  const history = usePaginatedQuery(planning.conversation,
    { learningProfileId, conversationId: agreement?.conversationId }, { initialNumItems: 20 });
  const versions = useQuery(planning.planHistory, editing === 'history' ? { learningProfileId } : 'skip');
  const sendTurn = useAction(api.domains.learning_plan.plan_with_l2_actions_interface.sendDraftTurn);
  const agree = useMutation(planning.agree);
  const changeDate = useMutation(planning.changeDate);
  const restart = useMutation(planning.restart);
  const pendingSaved = pending && history.results.some(turn => turn.requestId === pending.requestId);

  const dismissPlanning = useEffectEvent(() => {
    if (editing === 'history') {
      setEditing(false);
      scrollLatest();
    } else if (!busy && !voiceBusy) onClose();
    return true;
  });
  useEffect(() => {
    if (!isFocused) return;
    if (Platform.OS === 'android') {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => dismissPlanning());
      return () => subscription.remove();
    }
    if (Platform.OS !== 'web') return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && dismissPlanning()) event.preventDefault();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [isFocused]);

  const newestTurn = history.results[0]?.requestId;

  useEffect(() => {
    if (!newestTurn || newestTurn === lastSeenTurn.current) return;
    const first = !lastSeenTurn.current;
    lastSeenTurn.current = newestTurn;
    if ((!first || newestTurn === sentRequestId) && !followsLatest.current) setHasNewReply(true);
  }, [newestTurn, sentRequestId]);

  useEffect(() => {
    if (pendingSaved) setPending(null);
  }, [pendingSaved]);

  function scrollLatest() {
    followsLatest.current = true;
    setHasNewReply(false);
    requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: false }));
  }

  function onScroll({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    scrollMetrics.current = { y: contentOffset.y, height: contentSize.height };
    followsLatest.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 96;
    if (followsLatest.current) setHasNewReply(false);
  }

  function contentChanged(_width: number, height: number) {
    const anchor = earlier.current;
    if (anchor && history.status !== 'LoadingMore') {
      earlier.current = null;
      scroller.current?.scrollTo({ y: Math.max(0, anchor.y + height - anchor.height), animated: false });
    } else if (!anchor && followsLatest.current && !choosing && !editing) {
      scroller.current?.scrollToEnd({ animated: false });
    }
  }

  function followUp(next: PlanningFollowUp | null) {
    setScope(next);
    setInput(undefined);
    setError('');
    setSavedCheckIn('');
    setEditing(false);
    if (next?.intent === 'help') setRevising(true);
    if (next) scrollLatest();
  }

  async function mutate(work: () => Promise<unknown>, fallback: string, kind?: 'date') {
    if (running.current || disabled) return false;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
      setCommittedRevision(revision + 1);
      return true;
    } catch (cause) {
      setError(planningError(cause, fallback, kind));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function send(answer = draft, selectedAmbitions?: string[]) {
    const content = answer.trim();
    if (!content || running.current || disabled) return;
    if (content.length > maxMessage) {
      setError('Please shorten the extra context so your goals and message fit together.');
      return;
    }
    const reportedGoalId = context?.intent === 'report' ? context.goalId : undefined;
    const reportedCommitmentId = context?.intent === 'report' ? context.commitmentId : undefined;
    const previous = activeRequest.current;
    const request = previous && previous.content === content && previous.reportedGoalId === reportedGoalId &&
      previous.reportedCommitmentId === reportedCommitmentId &&
      JSON.stringify(previous.selectedAmbitions) === JSON.stringify(selectedAmbitions)
      ? previous : { requestId: newClientTurnId(), firstRevision: revision, content, selectedAmbitions, reportedGoalId, reportedCommitmentId };
    activeRequest.current = request;

    running.current = true;
    setBusy(true);
    setError('');
    setSavedCheckIn('');
    setPlanSaved(false);
    setPending(request);
    setSentRequestId(request.requestId);
    setInput('');
    scrollLatest();
    try {
      let expectedRevision = revision;
      if (restartDraft) {
        await restart({ learningProfileId, expectedRevision });
        expectedRevision += 1;
        request.firstRevision = expectedRevision;
        setRestartDraft(false);
      }
      const { firstRevision, ...turn } = request;
      await sendTurn({ learningProfileId, expectedRevision, ...turn });
      // A retry can return a previously persisted turn ahead of the client’s
      // first response. Its existing revision is enough to unblock the UI.
      setCommittedRevision(Math.min(expectedRevision, firstRevision) + 1);
      setScope(null);
      if (reportedCommitmentId && subject) setSavedCheckIn(subject);
      activeRequest.current = null;
    } catch (cause) {
      setPending(null);
      if (!selectedAmbitions?.length) setInput(current => current || answer);
      setError(planningError(cause, 'L2 could not save that reply. Your message is here to try again.', 'send'));
      scrollLatest();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const savedPlans = versions?.length ? versions : agreed && agreement ? [{
    _id: 'current', activatedAt: agreement.updatedAt, plan: agreed,
  }] : [];
  const showCurrent = agreed && !focused && !agreement?.proposal && !pending && !choosing &&
    ((agreement?.conversationId ?? null) === (agreedPlanConversationId ?? null) || revising);
  const suggestions = !choosing && !busy && !pending && !agreement?.proposal ? agreement?.reply.suggestions ?? [] : [];
  const exchanges = [
    ...(restartDraft ? [] : [...history.results].reverse().map(turn => ({
      id: turn.requestId, content: turn.content, ambitions: turn.selectedAmbitions, reply: turn.reply.content,
    }))),
    ...(pending && !pendingSaved ? [{ id: pending.requestId, content: pending.content, ambitions: pending.selectedAmbitions, reply: null }] : []),
  ];
  const latest = exchanges.at(-1)?.id;
  const status = <>
    {planSaved && <View accessibilityLiveRegion="polite" style={[styles.saved, { backgroundColor: p.accentSurface }]}>
      <CheckCircle2 size={16} color={p.accent} />
      <Label style={styles.strong}>Your goals are saved.</Label>
    </View>}
    {savedCheckIn && !focused ? <View accessibilityLiveRegion="polite" style={[styles.saved, { backgroundColor: p.accentSurface }]}>
      <CheckCircle2 size={16} color={p.accent} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Label style={styles.strong}>Check-in saved</Label>
        <Label variant="caption">{savedCheckIn}</Label>
      </View>
    </View> : null}
    {error ? <Label color={p.danger} accessibilityLiveRegion="assertive">{error}</Label> : null}
  </>;
  const showFooter = !choosing && editing !== 'history';
  const showComposer = showFooter && focused?.intent !== 'check_in';
  useEffect(() => {
    if (!web || !isFocused || !showComposer) return;
    const frame = requestAnimationFrame(() => composer.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isFocused, showComposer, web]);

  function startOver() {
    if (!agreement || disabled) return;
    activeRequest.current = null;
    setPending(null);
    setRestartDraft(true);
    setPlanSaved(false);
    setRevising(false);
    followUp(null);
    scroller.current?.scrollTo({ y: 0, animated: false });
  }

  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={top}
    style={[styles.frame, !embedded && { backgroundColor: p.background }, embedded && web && { paddingTop: wide ? 80 : 96 }]}>
    <View style={[styles.header, wide && styles.headerWide]}>
      {editing === 'history' ? <>
        <Label variant="heading" style={styles.headerTitle}>Saved plans</Label>
        <PlanningAction icon={ArrowLeft} label="Back to conversation" onPress={() => { setEditing(false); scrollLatest(); }} />
      </> : <>
        {!embedded ? <Label variant="heading" style={styles.headerTitle}>Planning with L2</Label> : <View style={styles.headerTitle} />}
        <PlanningAction icon={Layers3} label="Saved plans" disabled={busy || voiceBusy} onPress={() => setEditing('history')} />
        {agreement && !choosing && <PlanningAction icon={RotateCcw} label="Start a new planning conversation" iconOnly disabled={disabled} onPress={startOver} />}
        <PlanningAction icon={X} label="Close planning" iconOnly disabled={busy || voiceBusy} onPress={onClose} />
      </>}
    </View>
    {editing === 'history' ? <ScrollView key="history" contentContainerStyle={styles.scrollContent}>
      {versions === undefined && savedPlans.length === 0 ? <Label variant="muted" style={styles.empty}>Loading saved plans…</Label> :
        savedPlans.length === 0 ? <View style={styles.empty}>
          <Label>No saved plans yet</Label>
          <Label variant="muted">Plans you save with L2 will appear here.</Label>
        </View> : savedPlans.map((item, index) => <View key={item._id} style={[styles.version, { borderColor: p.border }]}>
          <View style={styles.versionHeader}>
            <Label style={{ flex: 1 }}>{item.plan.title}</Label>
            <Label variant="caption">{index === 0 ? 'Current' : new Date(item.activatedAt).toLocaleDateString()}</Label>
          </View>
          <Label variant="caption">{item.plan.goals.filter(goal => goal.priority === 'focus' || goal.priority === 'maintain')
            .map(goal => `${goal.title} (${formatGoalDate(goal.targetDate)})`).join(' · ')}</Label>
        </View>)}
    </ScrollView> : <ScrollView key="conversation" ref={scroller} style={styles.frame}
      contentContainerStyle={[styles.scrollContent, web && showComposer && styles.composerClearance]}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" onScroll={onScroll} scrollEventThrottle={32}
      onContentSizeChange={contentChanged} accessibilityLabel="Planning conversation">
      {candidate && !context && <Card>
        <Label color={p.danger}>That step is no longer on your current plan.</Label>
        <Button label="Dismiss" variant="ghost" onPress={() => followUp(null)} />
      </Card>}
      {choosing && <View style={pending ? styles.hidden : undefined}>
        <PlanningGoals language={language} busy={disabled} onContinue={goals => void send(
          `I’d like to work on:\n${goals.map(goal => `• ${goal}`).join('\n')}`, goals,
        )} />
      </View>}
      {!choosing && history.status === 'LoadingFirstPage' && <Label variant="muted">Loading planning conversation…</Label>}
      {!choosing && (history.status === 'CanLoadMore' || history.status === 'LoadingMore') &&
        <Button label="Earlier messages" variant="ghost" disabled={history.status === 'LoadingMore'} onPress={() => {
        earlier.current = scrollMetrics.current;
        history.loadMore(20);
      }} />}
      {(choosing ? exchanges.filter(exchange => exchange.id === pending?.requestId) : exchanges).map(exchange =>
        <Animated.View key={exchange.id} entering={exchange.id === sentRequestId && exchange.reply === null ? conversationFade : undefined} style={styles.exchange}>
          <LearnerMessage content={exchange.content} ambitions={exchange.ambitions} />
          <Animated.View key={exchange.reply === null ? 'thinking' : 'reply'}
            entering={exchange.id === sentRequestId && exchange.reply !== null ? conversationFade : undefined}
            accessibilityLiveRegion={exchange.id === latest && exchange.id === sentRequestId ? 'polite' : undefined}>
            <TurnBubble compact content={exchange.reply ?? undefined} thinking={exchange.reply === null} waitingLabel="L2 is thinking" />
          </Animated.View>
        </Animated.View>)}
      {!choosing && suggestions.length > 0 && <View style={styles.suggestions}>
        {suggestions.map((suggestion, index) => <Button key={index} label={suggestion} variant="secondary"
          disabled={disabled} onPress={() => {
            if (draft.trim()) composer.current?.insertAfterCursor(suggestion);
            else void send(suggestion);
          }} />)}
        <Label variant="caption" style={{ alignSelf: 'center' }}>Or type your own answer.</Label>
      </View>}
      {agreement?.proposal && !pending && !choosing && <PlanSummary plan={agreement.proposal}
        busy={disabled}
        onDate={(goalId, targetDate) => mutate(() => changeDate({
          learningProfileId, expectedRevision: revision, goalId, targetDate,
        }), 'The date could not be saved. Please try again with the latest proposal.', 'date')}
        onAgree={() => void mutate(async () => {
          await agree({ learningProfileId, expectedRevision: revision });
        }, 'The plan could not be agreed. Review the latest proposal and try again.').then(saved => {
          if (!saved) return;
          play('notification.success');
          setPlanSaved(true);
          if (!web) AccessibilityInfo.announceForAccessibility('Your goals are saved.');
        })}
      />}
      {showCurrent && <PlanSummary plan={agreed} attempts={attempts} busy={disabled} onFollowUp={followUp} />}
      {!showFooter && status}
    </ScrollView>}
    {showFooter && <View style={[styles.footer, web && styles.footerWeb]}>
      {hasNewReply && <Button label="Latest reply" variant="secondary" onPress={scrollLatest} />}
      {status}
      {focused?.intent === 'check_in' && <Card variant="quiet">
        <Label variant="heading">Did you get a chance to try this step?</Label>
        <Label>{subject}</Label>
        <View style={styles.suggestions}>
          <Button label="Yes, I did" onPress={() => {
            followUp({ ...focused, intent: 'report' });
            requestAnimationFrame(() => composer.current?.replace(''));
          }} />
          <Button label="Not yet · Adjust plan" variant="secondary" onPress={() => followUp({ ...focused, intent: 'adjust' })} />
          <Button label="Cancel check-in" variant="ghost" onPress={() => followUp(null)} />
        </View>
      </Card>}
      {focused?.intent === 'report' && <View style={styles.versionHeader}>
        <Label variant="caption" style={{ flex: 1 }}>
          <Label variant="caption" color={p.text} style={styles.strong}>How did it go? </Label>{subject}
        </Label>
        <Button label="Cancel update" variant="ghost" disabled={disabled} onPress={() => followUp(null)} />
      </View>}
      {showComposer && <CoachComposer ref={composer} compactSurface value={draft} onChange={text => setInput(text.slice(0, maxMessage))}
        onSend={() => void send()} onDictatingChange={setVoiceBusy} disabled={disabled} language={languageCode}
        accessibilityLabel="Message L2 about your goals" placeholder={focused?.intent === 'report' ? 'Tell L2 what happened…'
          : agreed ? 'Talk to L2 about your goals…' : 'Tell me what you have in mind…'} />}
    </View>}
  </KeyboardAvoidingView>;
}

function PlanningAction({ icon: Icon, label, iconOnly, disabled, onPress }: {
  icon: typeof Layers3; label: string; iconOnly?: boolean; disabled?: boolean; onPress: () => void;
}) {
  const p = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={6} onPress={onPress}
    style={(state) => [styles.headerAction, iconOnly && styles.headerActionIcon, { opacity: disabled ? .5 : 1,
      backgroundColor: state.pressed || ('hovered' in state && state.hovered) ? p.mutedSurface : 'transparent' }]}>
    <Icon size={16} color={p.muted} />
    {!iconOnly && <Label variant="muted" style={styles.strong}>{label}</Label>}
  </Pressable>;
}

function LearnerMessage({ content, ambitions }: { content: string; ambitions?: string[] }) {
  const p = useColors();
  const [open, setOpen] = useState(false);
  if (!ambitions || ambitions.length <= 3) return <TurnBubble mine compact content={content} />;
  return <TurnBubble mine compact>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(value => !value)}
      style={styles.ambitions}>
      <Label color={p.onAccent} style={styles.ambitionText}>{ambitions.length} things I want to work on{' '}
        <Label variant="caption" color={p.onAccent}>{open ? 'Hide list' : 'Show list'}</Label></Label>
      <ChevronDown size={14} color={p.onAccent} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
    </Pressable>
    {open && <Animated.View entering={conversationFade}><Label color={p.onAccent} style={styles.ambitionText}>{content}</Label></Animated.View>}
  </TurnBubble>;
}

const conversationFade = FadeIn.duration(motionTiming('ui').duration).easing(motionTiming('ui').easing);

const styles = StyleSheet.create({
  frame: { flex: 1 },
  header: { alignSelf: 'center', width: '100%', maxWidth: uiLayout.collectionWidth, flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 4 },
  headerWide: { paddingHorizontal: 24 },
  headerTitle: { flex: 1, fontSize: 16, lineHeight: 22 },
  headerAction: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 8, paddingHorizontal: 8 },
  headerActionIcon: { width: 32, paddingHorizontal: 0 },
  scrollContent: { alignSelf: 'center', width: '100%', maxWidth: uiLayout.collectionWidth + 40, paddingHorizontal: 20, paddingVertical: 16, gap: 20 },
  composerClearance: { paddingBottom: 76 },
  footer: { alignSelf: 'center', width: '100%', maxWidth: 800, paddingHorizontal: uiLayout.mobileGutter,
    paddingTop: 6, paddingBottom: 12, gap: 6 },
  footerWeb: { paddingBottom: 26 },
  exchange: { gap: 10 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  version: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 12, gap: 4 },
  versionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  strong: { fontFamily: 'Inter-SemiBold' },
  hidden: { display: 'none' },
  saved: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12 },
  ambitions: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  ambitionText: { fontSize: 14, lineHeight: 20, flexShrink: 1 },
  empty: { paddingVertical: 32, alignItems: 'center', textAlign: 'center', gap: 4 },
});

// Copy matches the shipping planner so a failure reads the same on both apps.
function planningError(error: unknown, fallback: string, kind?: 'send' | 'date') {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('PLANNING_REVISION_CONFLICT')) {
    return `Your plan changed in another window. Review the latest version, then ${kind === 'send' ? 'send' : 'try'} again.`;
  }
  if (message.includes('PLANNING_TURN_IN_PROGRESS')) return 'L2 is still saving a reply. Wait for it to finish before trying again.';
  if (message.includes('AI_DAILY_LIMIT')) return 'Planning is unavailable for today. Your saved goals and plan are still here.';
  if (kind === 'date' && message.includes('after its goal date')) {
    return 'That date is earlier than a step on this goal. Choose a date on or after the last step, or ask L2 to adjust the steps.';
  }
  if (kind === 'date' && message.includes('calendar date')) return 'Choose a valid calendar date.';
  return fallback;
}
