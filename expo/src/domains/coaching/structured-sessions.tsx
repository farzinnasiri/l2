import { useAction, useMutation, useQuery } from 'convex/react';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { BrainCircuit, Eye, ImagePlus, MessageCircle, RotateCcw, Sparkles } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Sheet } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { Button, Card, Label, useColors, Waiting } from '@/components/ui';
import { SCENE_DESCRIPTION_QUICK_ACTION_MESSAGES, sceneDescriptionQuickActionState } from '@/domains/coaching/quick-actions';
import { roleplayProductionAssistanceContext } from '@/domains/roleplay/production-assistance-context';
import { calculateRoleplayPaceTargetMs, roleplayPaceBand } from '@shared/roleplay/pace';
import { customLearningTarget } from '@/domains/guided-learning/learning-target-catalog';
import { canFinishSceneDescription, SCENE_DESCRIPTION_MINIMUM_TURNS } from '@shared/scene-description/policy';
import { startAllowed, turnAllowed, type Availability, type CoachRecord, type SessionPreset, type TextMode } from './structured-model';
import { useStructuredOperation, useStructuredReview, useStructuredTurn } from './structured-session-state';
import { ReviewStatus, SessionHeader, SessionReview, useReviewStage, StructuredError, StructuredMessage, StructuredPage, StructuredThread, styles } from './structured-ui';
import { RoleplayCallView } from './roleplay-call-view';
import { RoleplayTextView } from './roleplay-text-view';
import type { RoleplayChannelProps, RoleplayTurnEvidence } from './structured-ui';
import { RoleplayIncompleteResult, RoleplayResult, SceneResult } from './structured-results';
import { GuidedSession } from './structured-guided';
import { runWithOneTransientRetry } from '@/domains/coaching/transient-action-retry';
import { newClientTurnId } from './use-coach-conversation';
import { GlassChip } from './chip-rail';
import { MessageBubble, TurnBubble } from './coach-message';
import { useStructuredRoleplayPace } from './structured-roleplay-pace';
import { useRoleplayHelp } from './structured-roleplay-help';
import { useSceneControls } from './structured-scene-controls';

type SessionProps = {
  underOverlayHeader?: boolean;
  session: CoachRecord;
  availability: Availability | undefined;
  onOpen: (id: Id<'coachSessions'>) => void;
  onRestart: (mode: TextMode, preset?: SessionPreset) => void;
  onHome: () => void;
};

export function StructuredSession(props: SessionProps) {
  const { session, onRestart } = props;
  if (session.mode === 'roleplay' && session.roleplaySessionId) return <RoleplaySession {...props} id={session.roleplaySessionId} />;
  if (session.mode === 'guided_learning' && session.guidedLearningSessionId) return <GuidedSession {...props} id={session.guidedLearningSessionId} />;
  if (session.mode === 'scene_description' && session.sceneDescriptionSessionId) return <SceneSession {...props} id={session.sceneDescriptionSessionId} />;
  return <StructuredPage>
    <Label variant="muted">This session is unavailable.</Label>
    {(session.mode === 'roleplay' || session.mode === 'guided_learning' || session.mode === 'scene_description') &&
      <Button label="Set up a new session" onPress={() => onRestart(session.mode as TextMode)} />}
  </StructuredPage>;
}

function TurnStatus({ turn, userSaved, audioOnly }: {
  turn: ReturnType<typeof useStructuredTurn>;
  userSaved?: boolean;
  audioOnly?: boolean;
}) {
  if (!turn.pending || (audioOnly && turn.sending)) return null;
  return <>
    {!userSaved && <StructuredMessage mine content={turn.pending.content} />}
    {turn.sending ? <TurnBubble hideAvatar thinking /> : <Card>
      <StructuredError message={turn.error} />
      <View style={styles.actions}>
        <Button label="Retry" variant="secondary" disabled={!turn.retry} onPress={() => turn.retry?.()} />
        <Button label={turn.pending.quickAction ? 'Dismiss' : 'Edit reply'} variant="ghost" onPress={turn.edit} />
      </View>
    </Card>}
  </>;
}

function TurnAccess({ allowed }: { allowed: boolean }) {
  return !allowed ? <Label variant="muted">You can’t continue this right now.</Label> : null;
}

function RoleplaySession({ id, session, availability, underOverlayHeader, onRestart, onOpen }: SessionProps & { id: Id<'roleplaySessions'> }) {
  const data = useQuery(api.domains.roleplay.interface.get, { roleplaySessionId: id });
  const messages = useQuery(api.domains.roleplay.interface.listMessages, { roleplaySessionId: id });
  const start = useMutation(api.domains.roleplay.interface.start);
  const generateScenario = useAction(api.domains.roleplay.actions_interface.generateScenario);
  const retryRequestId = useRef<string | null>(null);
  const finish = useMutation(api.domains.roleplay.interface.finish);
  const send = useAction(api.domains.roleplay.actions_interface.sendRoleplayTurn);
  const generate = useAction(api.domains.roleplay.actions_interface.generateReview);
  const operation = useStructuredOperation();
  const play = useInteractionSound();
  const { profile } = useL2();
  const colors = useColors();
  const [dictating, setDictating] = useState(false);
  const [showBrief, setShowBrief] = useState(false);
  const translatedPrompts = useRef(new Set<string>());
  const canContinue = turnAllowed('roleplay', availability, session);
  const active = data?.status === 'active';
  const allowed = Boolean(active && canContinue && messages && !operation.busy);
  const prompt = messages?.findLast(message => message.role === 'npc' && message.content.trim());
  const paceTarget = prompt?.paceTargetMs ?? (prompt && data?.scenario ? calculateRoleplayPaceTargetMs({
    baseSeconds: data.scenario.turnTimeLimitSeconds, promptText: prompt.content, pressure: data.request.pressure,
    difficulty: data.request.difficulty,
  }) : undefined);
  const capturePace = useRef<ReturnType<typeof useStructuredRoleplayPace>['capture']>(() => undefined);
  const turnEvidence = useRef<RoleplayTurnEvidence>({});
  const dictatedDraft = useRef<string | null>(null);
  const usedSuggestion = useRef(false);
  type TurnTiming = RoleplayTurnEvidence & { clientTurnId: string; responseMs?: number; activeResponseMs?: number; systemWaitMs?: number; usedTranslation?: boolean };
  const turnTiming = useRef<TurnTiming>(null);
  const [submittedTiming, setSubmittedTiming] = useState<TurnTiming>();
  const turn = useStructuredTurn({
    count: data?.turnCount ?? 0,
    allowed,
    persistedIds: messages?.filter(message => message.role === 'user').map(message => message.clientTurnId) ?? [],
    send: async ({ content, clientTurnId, expectedTurnCount }) => {
      if (turnTiming.current?.clientTurnId !== clientTurnId) {
        turnTiming.current = {
          clientTurnId, ...capturePace.current(), ...turnEvidence.current,
          usedTranslation: turnEvidence.current.supportFlags?.usedTranslation || Boolean(prompt && translatedPrompts.current.has(prompt._id)) || undefined,
        };
        setSubmittedTiming(turnTiming.current);
      }
      await send({ roleplaySessionId: id, content, expectedTurnCount, ...turnTiming.current });
      play('notification.info');
    },
  });
  const failedTurnId = turn.pending?.failed ? turn.pending.clientTurnId : null;
  useEffect(() => {
    if (failedTurnId) play('notification.error');
  }, [failedTurnId, play]);
  const hasReplies = messages?.some(message => message.role === 'user' && message.content.trim()) === true;
  const reviewing = data?.status === 'completed' && hasReplies && Boolean(data.review);
  const help = useRoleplayHelp({ id, draft: turn.draft, prompt: prompt?._id, turnCount: data?.turnCount ?? 0,
    disabled: reviewing ? availability?.capabilities.roleplay_coach_help.allowed !== true : !allowed || Boolean(turn.pending),
    reviewing,
    canRead: availability?.capabilities.roleplay_situation_read.allowed === true });
  const pace = useStructuredRoleplayPace(active && paceTarget ? prompt?._id : undefined, turn.sending || help.busy);
  useEffect(() => { capturePace.current = pace.capture; }, [pace.capture]);
  const result = useStructuredReview({
    needed: data?.status === 'completed' && hasReplies && !data.review, status: data?.reviewStatus,
    generate: () => generate({ roleplaySessionId: id }),
  });

  if (data === undefined || messages === undefined) return <Waiting label="Opening your roleplay…" />;
  if (!data) return <StructuredPage><Label variant="muted">This roleplay is unavailable.</Label></StructuredPage>;
  const { status, scenario, review, request } = data;
  const setupPreset = {
    kind: 'roleplay' as const, situation: request.situation, learningFocus: request.learningFocus,
    pressure: request.pressure, difficulty: request.difficulty ?? 'adaptive', castMode: request.castMode,
    channel: data.channel, exerciseRef: data.exerciseRef,
  };
  if (status === 'failed' || status === 'draft') return <StructuredPage>
    <Label variant="heading">{status === 'failed' ? 'The scenario needs another try' : 'The scenario is still being prepared'}</Label>
    <Button label="Set up another roleplay" disabled={!startAllowed('roleplay', availability)} onPress={() => onRestart('roleplay', setupPreset)} />
  </StructuredPage>;

  function begin() {
    void operation.run(() => start({ roleplaySessionId: id }), 'Couldn’t begin the roleplay. Try again.');
  }

  async function end() {
    let ended = false;
    await operation.run(async () => {
      await finish({ roleplaySessionId: id });
      ended = true;
      play('notification.success');
    }, 'Couldn’t finish the roleplay.');
    return ended;
  }

  const turnStatus = <TurnStatus turn={turn} audioOnly={data.channel === 'call'}
    userSaved={messages.some(message => message.role === 'user' && message.clientTurnId === turn.pending?.clientTurnId)} />;
  const retryAction = <Button label={operation.busy ? 'Starting retry…' : 'Try this again'} icon={RotateCcw} variant="secondary" style={reviewActions.short}
      disabled={operation.busy || !startAllowed('roleplay', availability)} onPress={() => void operation.run(async () => {
        const clientRequestId = retryRequestId.current ??= newClientTurnId();
        const next = await runWithOneTransientRetry(() => generateScenario({
          coachSessionId: session.id, clientRequestId, situation: request.situation, learningFocus: request.learningFocus,
          pressure: request.pressure, difficulty: request.difficulty, castMode: request.castMode,
          channel: data.channel, exerciseRef: data.exerciseRef, retryOfSessionId: data._id,
        }));
        if (!next?.coachSessionId || !['ready', 'active'].includes(next.status)) {
          if (next?.status === 'failed') retryRequestId.current = null;
          throw new Error('Couldn’t create the retry.');
        }
        if (next.status === 'ready' && data.channel !== 'call') await start({ roleplaySessionId: next._id });
        onOpen(next.coachSessionId);
      }, 'Couldn’t start the retry. Try again.')} />;
  const reviewContent = !hasReplies ? <RoleplayIncompleteResult actions={retryAction} />
    : review ? <RoleplayResult review={review} messages={messages} profileId={session.learningProfileId} actions={<>
    {retryAction}
    <Button label="Learn this" icon={BrainCircuit} variant="secondary" style={reviewActions.short}
      disabled={!startAllowed('guided_learning', availability)} onPress={() =>
        onRestart('guided_learning', { kind: 'guided_learning', target: customLearningTarget(review.priority ?? review.weakPoints?.[0] ?? review.retryDrill ?? 'repair a difficult moment'), difficulty: 'adaptive' })} />
  </>} /> : <ReviewStatus {...result} />;

  const channelProps: RoleplayChannelProps = {
    session: data, messages, language: profile?.learningLanguage ?? 'it', canContinue, underOverlayHeader,
    draft: turn.draft, setDraft: turn.setDraft,
    disabled: !allowed || Boolean(turn.pending), busy: operation.busy, sending: turn.sending,
    onStart: begin, onEnd: end,
    onSend: (content, evidence) => {
      if (!allowed || turn.pending || !content.trim() || content.trim().length > 2000) return false;
      turnEvidence.current = evidence;
      turn.quick({ content });
      if (evidence.supportFlags?.usedSuggestion) turn.setDraft(turn.draft);
      return true;
    },
    status: <>
      <TurnAccess allowed={canContinue || status === 'completed'} />
      <StructuredError message={operation.error} />
      {data.channel !== 'call' && turnStatus}
    </>,
  };
  if (data.channel === 'call') return <RoleplayCallView {...channelProps}
    recovery={active && turn.pending?.failed ? { error: turn.error, retry: turn.retry, dismiss: turn.edit } : undefined}
    review={
    <StructuredThread underOverlayHeader={underOverlayHeader} disabled draft="" setDraft={turn.setDraft} initiallyFollow={false}>
      <StructuredError message={operation.error} />
      {reviewContent}
    </StructuredThread>
  } />;
  if (data.channel === 'text_messages' && status !== 'completed') return <RoleplayTextView {...channelProps} />;

  const brief = <>
    <Label variant="heading">{scenario?.title ?? 'Roleplay'}</Label>
    <Label>{scenario?.objective}</Label>
    <Label variant="muted">{scenario?.setting}</Label>
    {!!(scenario?.participantRole || scenario?.learnerRole) && <Label>Your role · {scenario.participantRole || scenario.learnerRole}</Label>}
    {!!scenario?.participantContext && <Label>{scenario.participantContext}</Label>}
    {scenario?.characters.map(person => <Label key={person.id} variant="muted">{person.name} · {person.role}</Label>)}
  </>;
  if (status === 'ready') return <StructuredPage>
    <Card>{brief}</Card>
    <TurnAccess allowed={canContinue} />
    <StructuredError message={operation.error} />
    <Button label={operation.busy ? 'Starting…' : 'Begin roleplay'} disabled={!canContinue || operation.busy} onPress={begin} />
  </StructuredPage>;

  return <StructuredThread underOverlayHeader={underOverlayHeader} draft={turn.draft} setDraft={value => {
    if (!value.trim()) {
      dictatedDraft.current = null;
      usedSuggestion.current = false;
    }
    turn.setDraft(value);
  }}
    header={active && <SessionHeader title={scenario?.title || 'Roleplay'} detail={`Scene brief · ${data.turnCount} ${data.turnCount === 1 ? 'turn' : 'turns'}`}
      onOpen={scenario ? () => setShowBrief(true) : undefined} openLabel="Show scene brief"
      finish={{ label: 'Finish roleplay', disabled: operation.busy || turn.sending || help.busy || dictating, busy: operation.busy, onPress: () => void end() }}>
        {canContinue && prompt && !!paceTarget && <RoleplayPace key={prompt._id} target={paceTarget} elapsed={turn.sending && submittedTiming?.clientTurnId === turn.pending?.clientTurnId
          ? submittedTiming?.activeResponseMs ?? pace.elapsed : pace.elapsed} submitted={turn.sending} />}
    </SessionHeader>}
    onDictatingChange={setDictating}
    placeholder={profile ? `Reply in ${LANGUAGES[profile.learningLanguage].label}…` : undefined}
    panel={active || reviewing ? help.panel : undefined} reviewDock={reviewing ? help.controls : undefined}
    assistance={{ surface: 'roleplay', targetLabel: scenario?.objective, faceOverride: help.face,
      context: roleplayProductionAssistanceContext({ scenario, messages, currentSceneIndex: data.currentSceneIndex }),
      externalPanelOpen: help.panelOpen, onOpenTool: help.closePanel }}
    disabled={!allowed || Boolean(turn.pending) || turn.draft.trim().length > 2000} waiting={turn.sending}
    onDictatedDraft={value => { dictatedDraft.current = value; }}
    onSuggestionUsed={() => { usedSuggestion.current = true; }}
    onSend={active ? () => {
      const transcribed = dictatedDraft.current !== null;
      turnEvidence.current = {
        actualInput: transcribed ? 'transcribed' : 'typed',
        supportFlags: {
          transcriptVisible: true, usedSuggestion: usedSuggestion.current,
          editedTranscript: transcribed && dictatedDraft.current?.trim() !== turn.draft.trim(),
          usedTranslation: Boolean(prompt && translatedPrompts.current.has(prompt._id)),
        },
      };
      dictatedDraft.current = null;
      usedSuggestion.current = false;
      play('interaction.confirm');
      turn.send();
    } : undefined}
    controls={active ? <>
      <TurnAccess allowed={canContinue} />
      <StructuredError message={operation.error} />
      {turn.draft.trim().length > 2000 && <Label variant="muted">Keep your reply under 2,000 characters.</Label>}
      {data.maxTurns != null && data.turnCount >= data.maxTurns &&
        <View style={[paceStyles.landing, { backgroundColor: colors.accentSoft }]}>
          <Label variant="caption" color={colors.accent}>Time to land the conversation.</Label>
        </View>}
    </> : undefined}
    dockActions={active ? help.controls : undefined}>
    <Sheet open={showBrief} title="Scene brief" onClose={() => setShowBrief(false)} variant="adaptive">{brief}</Sheet>
    {messages.map(message => <StructuredMessage key={message.role === 'user' ? message.clientTurnId ?? message._id : message._id}
      mine={message.role === 'user'} scene={message.role === 'scene'} speaker={message.speakerName}
      content={message.content} translation={message.translation}
      onExplain={(active || reviewing) && message.role === 'npc' ? () => help.explainReply(message.content) : undefined}
      onTranslate={message.role === 'npc' ? () => { translatedPrompts.current.add(message._id); } : undefined} />)}
    {turnStatus}
    {status === 'completed' && <StructuredError message={operation.error} />}
    {status === 'completed' && reviewContent}
  </StructuredThread>;
}

function RoleplayPace({ target, elapsed, submitted }: { target: number; elapsed: number; submitted: boolean }) {
  const colors = useColors();
  const ratio = elapsed / target;
  const over = ratio > 1;
  const label = submitted && ratio <= 1.15 ? 'On pace' : over ? `+${Math.ceil((elapsed - target) / 1000)}s`
    : ratio >= 0.7 ? `${Math.ceil((target - elapsed) / 1000)}s` : 'Pace';
  const ink = submitted ? {
    fluid: colors.success, on_pace: colors.accent, deliberate: colors.warning, stalled: colors.danger,
  }[roleplayPaceBand(elapsed, target)] : over ? colors.warning : ratio >= 0.7 ? colors.accent : colors.muted;
  const circumference = 2 * Math.PI * 10;

  return <View accessible accessibilityLabel={`${label}. Conversation pace target ${Math.round(target / 1000)} seconds.`} style={paceStyles.row}>
    <Label variant="caption" color={ink}>{label}</Label>
    <Svg width={26} height={26} viewBox="0 0 26 26">
      <Circle cx={13} cy={13} r={10} fill="none" stroke={colors.border} strokeWidth={2.5} />
      <Circle cx={13} cy={13} r={10} fill="none" stroke={ink} strokeWidth={2.5} strokeLinecap="round"
        strokeDasharray={circumference} strokeDashoffset={circumference * (1 - Math.min(1, ratio))} rotation={-90} originX={13} originY={13} />
    </Svg>
  </View>;
}

const paceStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  landing: { alignItems: 'center', padding: 8, borderRadius: 12 },
});

function SceneSession({ id, session, availability, underOverlayHeader, onOpen, onRestart, onHome }: SessionProps & { id: Id<'sceneDescriptionSessions'> }) {
  const data = useQuery(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id });
  const messages = useQuery(api.domains.coaching.interface.listTurns, { coachSessionId: session.id });
  const send = useAction(api.domains.coaching.actions_interface.sendTurn);
  const generate = useAction(api.domains.scene_description.actions_interface.generateReview);
  const finish = useMutation(api.domains.scene_description.interface.finish);
  const repeat = useMutation(api.domains.scene_description.interface.retry);
  const operation = useStructuredOperation();
  const scene = useSceneControls(data);
  const [dictating, setDictating] = useState(false);
  const play = useInteractionSound();
  const { width } = useWindowDimensions();
  const compact = width < 640;
  const { profile } = useL2();
  const active = data?.status === 'ready';
  const canContinue = turnAllowed('scene_description', availability, session);
  const allowed = Boolean(active && messages && canContinue && !operation.busy);
  const turn = useStructuredTurn({
    count: session.turnCount, allowed,
    persistedIds: messages?.filter(message => message.role === 'assistant').map(message => message.clientTurnId) ?? [],
    send: ({ content, clientTurnId, expectedTurnCount, quickAction }) => send({
      coachSessionId: session.id, content, clientTurnId, expectedTurnCount, quickAction,
    }),
  });
  const result = useStructuredReview({
    needed: data?.status === 'completed' && !data.review, status: data?.reviewStatus,
    generate: () => generate({ sceneDescriptionSessionId: id }),
  });
  const reviewStage = useReviewStage(data?.status === 'completed', data !== undefined);
  if (data === undefined || messages === undefined) return <Waiting label="Opening your scene…" />;
  if (!data) return <StructuredPage>
    <Label variant="muted">This scene is unavailable.</Label>
    <Button label="Back to Chat" variant="ghost" onPress={onHome} />
  </StructuredPage>;
  const { status, review, request, closingState } = data;
  const turnCount = data.turnCount ?? 0;
  const canFinish = canFinishSceneDescription(turnCount);
  const retrySetup = () => onRestart('scene_description', {
    kind: 'scene_description', topic: request.topic ?? '', difficulty: request.difficulty, complexity: request.complexity,
  });
  if (status === 'failed') return <StructuredPage>
    <Label variant="heading">Couldn’t create your scene</Label>
    <Label variant="muted">Your setup choices are still here. Try creating the scene again.</Label>
    <Button label="Try again" disabled={!startAllowed('scene_description', availability)} onPress={() => { play('interaction.confirm'); retrySetup(); }} />
    <Button label="Back to Chat" variant="ghost" onPress={onHome} />
  </StructuredPage>;
  if (status !== 'ready' && status !== 'completed') return <Waiting label="Creating your scene…" />;
  const opening = data.plan?.openingQuestion;
  const openingIndex = opening ? messages.findLastIndex(message => message.role === 'assistant' && message.content === opening) : -1;
  const quickActions = sceneDescriptionQuickActionState(openingIndex < 0 ? 0
    : messages.slice(openingIndex + 1).filter(message => message.role === 'user').length);
  const latestReply = messages.findLast(message => message.role === 'assistant' && message.content.trim());

  return <StructuredThread underOverlayHeader={underOverlayHeader} draft={turn.draft} setDraft={turn.setDraft} disabled={!allowed || turn.sending} waiting={turn.sending} onSend={active ? turn.send : undefined}
    placeholder={profile ? `Say anything in ${LANGUAGES[profile.learningLanguage].label}…` : 'Say what you notice…'}
    header={<SessionHeader title={scene.title} leading={scene.lens} onOpen={scene.open} openLabel="Open full scene"
      detail={!active ? 'Scene review' : closingState === 'winding_down' ? 'One last detail'
        : canFinish ? `${turnCount} turns` : `${turnCount} / ${SCENE_DESCRIPTION_MINIMUM_TURNS} to finish`}
      finish={active ? {
        label: canFinish ? 'Finish scene' : `Finish scene after ${SCENE_DESCRIPTION_MINIMUM_TURNS} turns. ${turnCount} so far.`,
        busy: operation.busy, disabled: !canFinish || operation.busy || turn.sending || dictating,
        onPress: () => void operation.run(async () => {
          await finish({ sceneDescriptionSessionId: id });
          play('hero.complete');
        }, 'Couldn’t finish this scene.'),
      } : undefined} />}
    reference={scene.reference} onReferencePassed={scene.onReferencePassed}
    onDictatingChange={setDictating}
    assistance={{ surface: 'scene_description', context: latestReply?.content }}
    controls={active ? <>
      <TurnAccess allowed={canContinue} />
      <StructuredError message={operation.error} />
    </> : undefined}
    dockActions={active ? [quickActions.development, quickActions.vocabulary].map(({ id, label, compactLabel }) =>
      <GlassChip key={id} icon={id === quickActions.development.id ? Eye : Sparkles} label={compact ? compactLabel : label}
        accessibilityLabel={label} disabled={!allowed || turn.sending || dictating}
        onPress={() => turn.quick({ content: SCENE_DESCRIPTION_QUICK_ACTION_MESSAGES[id], quickAction: id })} />) : undefined}>
    {scene.viewer}
    {messages.map(message => <MessageBubble key={message._id} message={message} />)}
    <TurnStatus turn={turn} userSaved={messages.some(message => message.role === 'user' && message.clientTurnId === turn.pending?.clientTurnId)} />
    {status === 'completed' && <SessionReview stage={reviewStage} {...result}>
      {review && <SceneResult review={review} profileId={session.learningProfileId} actions={<>
        <Button label="Try this scene again" icon={RotateCcw} style={reviewActions.scene} disabled={operation.busy || !startAllowed('scene_description', availability)}
          onPress={() => void operation.run(async () => {
            const next = await repeat({ sceneDescriptionSessionId: id });
            if (!next.coachSession) throw new Error('A new session was not created.');
            onOpen(next.coachSession.id);
          }, 'Couldn’t restart this scene.')} />
        <View style={reviewActions.sceneRow}>
          <Button label="New scene" icon={ImagePlus} style={reviewActions.sceneSecondary} variant="secondary"
            disabled={!startAllowed('scene_description', availability)} onPress={() => onRestart('scene_description')} />
          <Button label="Back to chat" icon={MessageCircle} style={reviewActions.sceneSecondary} variant="secondary" onPress={onHome} />
        </View>
        <StructuredError message={operation.error} />
      </>} />}
    </SessionReview>}
  </StructuredThread>;
}

const reviewActions = StyleSheet.create({
  short: { minHeight: 32, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8 },
  scene: { minHeight: 36, paddingVertical: 5, borderRadius: 12 },
  sceneRow: { flexDirection: 'row', gap: 8 },
  sceneSecondary: { flex: 1, minHeight: 36, paddingVertical: 5, paddingHorizontal: 6, borderRadius: 12 },
});
