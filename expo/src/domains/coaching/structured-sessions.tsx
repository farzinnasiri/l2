import { useAction, useMutation, useQuery } from 'convex/react';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BrainCircuit, ImagePlus, MessageCircle, RotateCcw } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Sheet } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { Button, Card, Label, useColors, Waiting } from '@/components/ui';
import { roleplayProductionAssistanceContext } from '@/domains/roleplay/production-assistance-context';
import { calculateRoleplayPaceTargetMs, roleplayPaceBand } from '@shared/roleplay/pace';
import { customLearningTarget } from '@/domains/guided-learning/learning-target-catalog';
import { canFinishSceneDescription, canReviewSceneDescription, sceneDescriptionEarnsCredit } from '@shared/scene-description/policy';
import { sceneTeachingFocus, type SceneSupport } from '@shared/scene-description/teaching';
import type { AssistanceUsed } from './production-assistance';
import { startAllowed, turnAllowed, type Availability, type CoachRecord, type SessionPreset, type TextMode } from './structured-model';
import { useStructuredOperation, useStructuredReview, useStructuredTurn } from './structured-session-state';
import { ReviewStatus, SessionHeader, SessionReview, useReviewStage, StructuredError, StructuredMessage, StructuredPage, StructuredThread, styles } from './structured-ui';
import { RoleplayCallView } from './roleplay-call-view';
import { RoleplayTextView } from './roleplay-text-view';
import type { RoleplayChannelProps, RoleplayTurnEvidence, SessionComposerTools } from './structured-ui';
import { RoleplayIncompleteResult, RoleplayResult, SceneResult } from './structured-results';
import { GuidedSession } from './structured-guided';
import { runWithOneTransientRetry } from '@/domains/coaching/transient-action-retry';
import { newClientTurnId } from './use-coach-conversation';
import { MessageBubble, TurnBubble } from './coach-message';
import { useStructuredRoleplayPace } from './structured-roleplay-pace';
import { useRoleplayHelp } from './structured-roleplay-help';
import { useSceneControls } from './structured-scene-controls';
import { useSceneHelp } from './structured-scene-help';
import { SceneNotes } from './structured-scene-notes';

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
        <Button label="Edit reply" variant="ghost" onPress={turn.edit} />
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
      turn.sendContent(content);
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

const SCENE_SUPPORT: Record<AssistanceUsed, SceneSupport> = {
  template: 'structure', generated_answer: 'sentence', correction: 'correction', self_corrected: 'self_corrected',
};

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
  const [leaving, setLeaving] = useState(false);
  const play = useInteractionSound();
  const { profile } = useL2();
  const tools = useRef<SessionComposerTools>(null);
  // Help taken for the reply being written. It goes with the reply, so L2 knows what the learner built alone.
  const support = useRef(new Set<SceneSupport>());
  const active = data?.status === 'ready';
  const canContinue = turnAllowed('scene_description', availability, session);
  const allowed = Boolean(active && messages && canContinue && !operation.busy);
  const turn = useStructuredTurn({
    count: session.turnCount, allowed,
    persistedIds: messages?.filter(message => message.role === 'assistant').map(message => message.clientTurnId) ?? [],
    send: ({ content, clientTurnId, expectedTurnCount, sceneSupport }) => send({
      coachSessionId: session.id, content, clientTurnId, expectedTurnCount, sceneSupport,
    }),
  });
  const latestReply = messages?.findLast(message => message.role === 'assistant' && message.content.trim());
  const help = useSceneHelp({
    scene: data, replyId: latestReply?._id, draft: turn.draft, tools,
    disabled: !allowed || turn.sending || dictating,
    onSupport: used => support.current.add(used),
  });
  const authored = data?.authoredTurnCount ?? data?.turnCount ?? 0;
  const reviewable = canReviewSceneDescription(authored);
  const result = useStructuredReview({
    needed: data?.status === 'completed' && !data.review && reviewable, status: data?.reviewStatus,
    generate: () => generate({ sceneDescriptionSessionId: id }),
  });
  const reviewStage = useReviewStage(data?.status === 'completed', data !== undefined);
  const hasDraft = Boolean(turn.draft.trim());
  useEffect(() => { if (!hasDraft) support.current.clear(); }, [hasDraft]);
  if (data === undefined || messages === undefined) return <Waiting label="Opening your scene…" />;
  if (!data) return <StructuredPage>
    <Label variant="muted">This scene is unavailable.</Label>
    <Button label="Back to Chat" variant="ghost" onPress={onHome} />
  </StructuredPage>;
  const { status, review, request, closingState, teaching } = data;
  const preset = {
    kind: 'scene_description' as const, topic: request.topic ?? '', difficulty: request.difficulty, complexity: request.complexity, length: request.length,
  };
  if (status === 'failed') return <StructuredPage>
    <Label variant="heading">Couldn’t create your scene</Label>
    <Label variant="muted">Your setup choices are still here. Try creating the scene again.</Label>
    <Button label="Try again" disabled={!startAllowed('scene_description', availability)} onPress={() => {
      play('interaction.confirm');
      onRestart('scene_description', { ...preset, focus: request.focus });
    }} />
    <Button label="Back to Chat" variant="ghost" onPress={onHome} />
  </StructuredPage>;
  if (status !== 'ready' && status !== 'completed') return <Waiting label="Creating your scene…" />;
  const focus = sceneTeachingFocus(teaching);
  const points = teaching?.points ?? [];
  const toPractise = points.filter(point => point.status !== 'independent');
  const counts = sceneDescriptionEarnsCredit({ authoredTurnCount: authored, attemptCount: data.attemptCount });
  const canStart = startAllowed('scene_description', availability);

  const finishScene = () => void operation.run(async () => {
    await finish({ sceneDescriptionSessionId: id });
    setLeaving(false);
    play('hero.complete');
  }, 'Couldn’t finish this scene.');

  const nextActions = <>
    <Button label="Try this scene again" icon={RotateCcw} style={reviewActions.scene} disabled={operation.busy || !canStart}
      onPress={() => void operation.run(async () => {
        const next = await repeat({ sceneDescriptionSessionId: id });
        if (!next.coachSession) throw new Error('A new session was not created.');
        onOpen(next.coachSession.id);
      }, 'Couldn’t restart this scene.')} />
    <View style={reviewActions.sceneRow}>
      <Button label={toPractise.length ? 'Practise this in a new scene' : 'New scene'} icon={ImagePlus} style={reviewActions.sceneSecondary} variant="secondary"
        disabled={!canStart} onPress={() => onRestart('scene_description', toPractise.length
          ? { ...preset, topic: '', focus: toPractise.slice(0, 2).map(point => point.label).join(', ') } : undefined)} />
      <Button label="Back to chat" icon={MessageCircle} style={reviewActions.sceneSecondary} variant="secondary" onPress={onHome} />
    </View>
    <StructuredError message={operation.error} />
  </>;

  return <StructuredThread underOverlayHeader={underOverlayHeader} draft={turn.draft} setDraft={turn.setDraft} disabled={!allowed || turn.sending} waiting={turn.sending}
    onSend={active ? () => { setLeaving(false); turn.send([...support.current]); } : undefined}
    placeholder={profile ? `Say it in ${LANGUAGES[profile.learningLanguage].label}, or ask L2 anything…` : 'Say what you notice…'}
    header={<SessionHeader title={scene.title} leading={scene.lens} onOpen={scene.open} openLabel="Open full scene"
      detail={!active ? 'Scene review' : closingState === 'winding_down' ? 'Nearly done' : focus ? `Working on ${focus.label}` : 'Describe what you see'}
      finish={active ? {
        label: 'Finish scene', busy: operation.busy,
        disabled: !canFinishSceneDescription(authored) || operation.busy || turn.sending || dictating,
        onPress: () => counts ? finishScene() : setLeaving(current => !current),
      } : undefined}>{scene.layoutToggle}</SessionHeader>}
    aside={scene.aside(<SceneNotes points={active ? points : []} structures={data.lesson?.structures ?? []} onOpenStructure={active && allowed ? help.openStructure : undefined} />)}
    reference={scene.reference} onReferencePassed={scene.onReferencePassed}
    onDictatingChange={setDictating} tools={tools}
    assistance={{
      surface: 'scene_description', context: latestReply?.content, externalPanel: help.panel, externalPanelOpen: help.open, onOpenTool: help.close,
      onAssistanceUsed: used => support.current.add(SCENE_SUPPORT[used]),
    }}
    controls={active ? <>
      <TurnAccess allowed={canContinue} />
      {leaving && <Card variant="quiet" style={reviewActions.leaving}>
        <Label>{reviewable ? 'Finish now? You’ll get a review, but this scene is too short to count toward today’s plan.'
          : 'Finish now? There isn’t enough for a review yet.'}</Label>
        <View style={styles.actions}>
          <Button label="Finish" variant="secondary" style={reviewActions.leavingAction} disabled={operation.busy} onPress={finishScene} />
          <Button label="Keep going" variant="ghost" style={reviewActions.leavingAction} onPress={() => setLeaving(false)} />
        </View>
      </Card>}
      <StructuredError message={operation.error} />
    </> : undefined}
    dockActions={active ? help.actions : undefined}>
    {scene.viewer}
    {messages.map(message => <MessageBubble key={message._id} message={message} />)}
    <TurnStatus turn={{ ...turn, edit: () => {
      for (const used of turn.pending?.sceneSupport ?? []) support.current.add(used);
      turn.edit();
    } }} userSaved={messages.some(message => message.role === 'user' && message.clientTurnId === turn.pending?.clientTurnId)} />
    {status === 'completed' && (reviewable ? <SessionReview stage={reviewStage} {...result}>
      {review && <SceneResult review={review} counted={data.credited !== false} profileId={session.learningProfileId} actions={nextActions} />}
    </SessionReview> : <Card variant="raised" style={reviewActions.ended}>
      <Label variant="heading">Scene ended</Label>
      <Label variant="muted">There wasn’t enough to review this time. The picture is still here if you want another go.</Label>
      {nextActions}
    </Card>)}
  </StructuredThread>;
}

const reviewActions = StyleSheet.create({
  short: { minHeight: 32, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8 },
  leaving: { marginBottom: 8, gap: 8 },
  leavingAction: { minHeight: 36, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 18 },
  ended: { gap: 12 },
  scene: { minHeight: 36, paddingVertical: 5, borderRadius: 12 },
  sceneRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sceneSecondary: { flexGrow: 1, flexBasis: 220, minHeight: 36, paddingVertical: 5, paddingHorizontal: 6, borderRadius: 12 },
});
