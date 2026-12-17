import { useAction, useMutation, useQuery } from 'convex/react';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';
import { BrainCircuit, Image as ImageIcon, ImagePlus, MessageCircle, RotateCcw, ScrollText } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { api } from '@backend/_generated/api';
import { createWideEvent } from '@shared/observability/wide-events';
import type { Id } from '@backend/_generated/dataModel';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { Button, Card, Label, useColors, Waiting } from '@/components/ui';
import { roleplayProductionAssistanceContext } from '@/domains/roleplay/production-assistance-context';
import { calculateRoleplayPaceTargetMs, roleplayPaceBand } from '@shared/roleplay/pace';
import { customLearningTarget } from '@/domains/guided-learning/learning-target-catalog';
import { canFinishSceneDescription, canReviewSceneDescription, sceneDescriptionEarnsCredit } from '@shared/scene-description/policy';
import type { SceneSupport } from '@shared/scene-description/teaching';
import type { PracticeHintDepth, PracticeSupport } from '@shared/coaching/practice';
import { startAllowed, turnAllowed, type Availability, type CoachRecord, type SessionPreset, type TextMode } from './structured-model';
import { useStructuredOperation, useStructuredReview, useStructuredTurn } from './structured-session-state';
import { ReviewStatus, RoleplayGoals, StructuredError, StructuredMessage, StructuredPage, StructuredThread, ThreadRow, roleplayContact, roleplayRepair, styles } from './structured-ui';
import { RoleplayCallView } from './roleplay-call-view';
import { RoleplayTextMessages } from './roleplay-text-view';
import type { RoleplayChannelProps, RoleplayTurnEvidence, SessionComposerTools } from './structured-ui';
import { RoleplayIncompleteResult, RoleplayResult, SceneResult } from './structured-results';
import { GuidedSession } from './structured-guided';
import { runWithOneTransientRetry } from '@/domains/coaching/transient-action-retry';
import { newClientTurnId } from './use-coach-conversation';
import { TurnBubble } from './coach-message';
import { useStructuredRoleplayPace } from './structured-roleplay-pace';
import { useRoleplayHelp } from './structured-roleplay-help';
import { haptic } from '@/platform/haptics';
import { sceneHintPreview, useOpenedScene } from './scene-practice';
import { PracticeDock } from './practice/dock';
import { PRACTICE_SUPPORT, usePracticeHelp } from './practice/help';
import { usePracticeService } from './practice/service';
import { PracticeHeader } from './practice/header';
import { FinishWarning, PracticeTurns, TurnFailure, WhyButton, practiceStyles, practiceThreadPlacement } from './practice/thread';
import { SCENE_REPLY_TARGETS, SceneCreation } from './scene-creation';
import { PracticePointRow } from './practice/points';
import { useSceneControls } from './structured-scene-controls';
import { useSceneHelp } from './structured-scene-help';
import { SceneNotes } from './structured-scene-notes';

type SessionProps = {
  underOverlayHeader?: boolean;
  onHistory?: () => void;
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
    {turn.sending ? <TurnBubble hideAvatar thinking /> : <TurnFailure turn={turn} />}
  </>;
}

function TurnAccess({ allowed }: { allowed: boolean }) {
  return !allowed ? <Label variant="muted">You can’t continue this right now.</Label> : null;
}

type RoleplayTool = 'brief' | 'situation' | 'private' | 'repair';

function RoleplaySession({ id, session, availability, underOverlayHeader, onRestart, onOpen, onHome, onHistory }: SessionProps & { id: Id<'roleplaySessions'> }) {
  const data = useQuery(api.domains.roleplay.interface.get, { roleplaySessionId: id });
  const messages = useQuery(api.domains.roleplay.interface.listMessages, { roleplaySessionId: id });
  const start = useMutation(api.domains.roleplay.interface.start);
  const generateScenario = useAction(api.domains.roleplay.actions_interface.generateScenario);
  const retryRequestId = useRef<string | null>(null);
  const finish = useMutation(api.domains.roleplay.interface.finish);
  const send = useAction(api.domains.roleplay.actions_interface.sendRoleplayTurn);
  const generate = useAction(api.domains.roleplay.actions_interface.generateReview);
  const practice = usePracticeService(session.id);
  const operation = useStructuredOperation();
  const play = useInteractionSound();
  const { profile } = useL2();
  const colors = useColors();
  const tools = useRef<SessionComposerTools>(null);
  const [dictating, setDictating] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [translation, setTranslation] = useState<{ id: string; request: number }>();
  const translatedPrompts = useRef(new Set<string>());
  const replayed = useRef(false);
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
  // Help taken for the reply being written. It goes with the reply as support, so the review knows what was built alone.
  const support = useRef(new Set<PracticeSupport>());
  type TurnTiming = RoleplayTurnEvidence & { clientTurnId: string; responseMs?: number; activeResponseMs?: number; systemWaitMs?: number; usedTranslation?: boolean };
  const turnTiming = useRef<TurnTiming>(null);
  const [submittedTiming, setSubmittedTiming] = useState<TurnTiming>();
  const alwaysTranslate = !!data?.practicePreferences?.alwaysTranslate;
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
  const roleplayHelp = useRoleplayHelp({ id, draft: turn.draft, prompt: prompt?._id, turnCount: data?.turnCount ?? 0,
    disabled: reviewing ? availability?.capabilities.roleplay_coach_help.allowed !== true : !allowed || Boolean(turn.pending),
    reviewing,
    canRead: availability?.capabilities.roleplay_situation_read.allowed === true });
  const contact = data ? roleplayContact(data) : { name: 'Roleplay', role: undefined };
  const language = profile?.learningLanguage ?? 'it';
  const help = usePracticeHelp<RoleplayTool>({
    scope: JSON.stringify([id, prompt?._id]), surface: 'roleplay',
    draft: turn.draft, disabled: !allowed || Boolean(turn.pending) || dictating, tools,
    onSupport: used => support.current.add(used),
    hintDepth: data?.practicePreferences?.hint, alwaysTranslate,
    onTranslate: prompt ? () => { help.close(); translatePrompt(prompt._id, true); } : undefined,
    translateLabel: `Translate ${contact.name}’s message`,
    say: practice.say,
    menu: [
      { id: 'brief', title: 'The brief' },
      ...(roleplayHelp.openSituation ? [{ id: 'situation' as const, title: 'Read the situation' }] : []),
      { id: 'private', title: 'Ask L2 privately' },
      { id: 'repair', title: `Say “${roleplayRepair[language].text}”` },
    ],
    onMenu: id => {
      if (id === 'situation') { roleplayHelp.openSituation?.(); return true; }
      if (id === 'private') { roleplayHelp.openCoach(); return true; }
      if (id === 'repair') { help.close(); sendReply(roleplayRepair[language].text, true); return true; }
    },
    extra: () => data ? { title: 'The brief', body: <RoleplayBrief session={data} /> } : null,
  });
  const pace = useStructuredRoleplayPace(active && paceTarget ? prompt?._id : undefined, turn.sending || roleplayHelp.busy || help.busy);
  useEffect(() => { capturePace.current = pace.capture; }, [pace.capture]);
  const result = useStructuredReview({
    needed: data?.status === 'completed' && hasReplies && !data.review, status: data?.reviewStatus,
    generate: () => generate({ roleplaySessionId: id }),
  });
  const hasDraft = Boolean(turn.draft.trim());
  useEffect(() => { if (!hasDraft) support.current.clear(); }, [hasDraft]);

  function translatePrompt(messageId: string, request = false) {
    translatedPrompts.current.add(messageId);
    if (request) setTranslation(previous => ({ id: messageId, request: (previous?.request ?? 0) + 1 }));
  }

  function sendReply(content: string, usedSuggestion: boolean) {
    if (!allowed || turn.pending || !content.trim() || content.trim().length > 2000) return false;
    const transcribed = dictatedDraft.current !== null && !usedSuggestion;
    turnEvidence.current = {
      actualInput: transcribed ? 'transcribed' : 'typed',
      supportFlags: {
        transcriptVisible: true, usedSuggestion: usedSuggestion || support.current.size > 0,
        editedTranscript: transcribed && dictatedDraft.current?.trim() !== content.trim(),
        usedTranslation: alwaysTranslate || Boolean(prompt && translatedPrompts.current.has(prompt._id)),
        ...(replayed.current ? { replayed: true } : {}),
      },
    };
    dictatedDraft.current = null;
    replayed.current = false;
    play('interaction.confirm');
    if (usedSuggestion) {
      const draft = turn.draft;
      turn.sendContent(content);
      turn.setDraft(draft);
    } else turn.send();
    return true;
  }

  if (data === undefined || messages === undefined) return <Waiting label="Opening your roleplay…" />;
  if (!data) return <StructuredPage>
    <Label variant="muted">This roleplay is unavailable.</Label>
    <Button label="Back to Chat" variant="ghost" onPress={onHome} />
  </StructuredPage>;
  const { status, scenario, review, request } = data;
  const setupPreset = {
    kind: 'roleplay' as const, situation: request.situation, learningFocus: request.learningFocus,
    pressure: request.pressure, difficulty: request.difficulty ?? 'adaptive', castMode: request.castMode,
    channel: data.channel, exerciseRef: data.exerciseRef,
  };
  if (status === 'failed' || status === 'draft') return <StructuredPage>
    <Label variant="heading">{status === 'failed' ? 'The scenario needs another try' : 'The scenario is still being prepared'}</Label>
    <Button label="Set up another roleplay" disabled={!startAllowed('roleplay', availability)} onPress={() => onRestart('roleplay', setupPreset)} />
    <Button label="Back to Chat" variant="ghost" onPress={onHome} />
  </StructuredPage>;

  function begin() {
    void operation.run(() => start({ roleplaySessionId: id }), 'Couldn’t begin the roleplay. Try again.');
  }

  async function end() {
    let ended = false;
    await operation.run(async () => {
      await finish({ roleplaySessionId: id });
      ended = true;
      setLeaving(false);
      play('notification.success');
    }, 'Couldn’t finish the roleplay.');
    return ended;
  }

  const retryAction = <Button label={operation.busy ? 'Starting retry…' : 'Try this again'} icon={RotateCcw} style={practiceStyles.next}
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
  const reviewActionsRow = <>
    {retryAction}
    <View style={practiceStyles.nextRow}>
      {review && <Button label="Learn this" icon={BrainCircuit} variant="secondary" style={practiceStyles.nextSecondary}
        disabled={!startAllowed('guided_learning', availability)} onPress={() =>
          onRestart('guided_learning', { kind: 'guided_learning', target: customLearningTarget(review.priority ?? review.weakPoints?.[0] ?? review.retryDrill ?? 'repair a difficult moment'), difficulty: 'adaptive' })} />}
      <Button label="Back to chat" icon={MessageCircle} style={practiceStyles.nextSecondary} variant="secondary" onPress={onHome} />
    </View>
  </>;
  const reviewContent = !hasReplies ? <RoleplayIncompleteResult actions={reviewActionsRow} />
    : review ? <RoleplayResult review={review} messages={messages} profileId={session.learningProfileId} actions={reviewActionsRow} />
      : <ReviewStatus {...result} />;
  const turnStatus = <TurnStatus turn={turn} audioOnly={data.channel === 'call'}
    userSaved={messages.some(message => message.role === 'user' && message.clientTurnId === turn.pending?.clientTurnId)} />;

  if (data.channel === 'call') {
    const channelProps: RoleplayChannelProps = {
      session: data, messages, language, canContinue, underOverlayHeader,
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
      </>,
    };
    return <RoleplayCallView {...channelProps}
      recovery={active && turn.pending?.failed ? { error: turn.error, retry: turn.retry, dismiss: turn.edit } : undefined}
      review={<StructuredThread underOverlayHeader={underOverlayHeader} disabled draft="" setDraft={turn.setDraft} initiallyFollow={false}>
        <StructuredError message={operation.error} />
        {reviewContent}
      </StructuredThread>} />;
  }

  const texting = data.channel === 'text_messages';
  if (status === 'ready' && !texting) return <StructuredPage>
    {Platform.OS !== 'web' && <PracticeHeader title={scenario?.title || 'Roleplay'} detail="Ready when you are" onHome={onHome} onHistory={onHistory} />}
    <Card><RoleplayBrief session={data} heading /></Card>
    <TurnAccess allowed={canContinue} />
    <StructuredError message={operation.error} />
    <Button label={operation.busy ? 'Starting…' : 'Begin roleplay'} disabled={!canContinue || operation.busy} onPress={begin} />
  </StructuredPage>;

  const running = active || status === 'ready';
  const finishBlocked = operation.busy || turn.sending || roleplayHelp.busy || dictating;
  const finishAction = active && !finishBlocked ? () => { help.close(); if (hasReplies) void end(); else setLeaving(true); } : undefined;
  const replies = data.turnCount;
  const detail = status === 'completed' ? 'Roleplay review' : status === 'ready' ? contact.role ?? 'Ready when you are'
    : replies ? `${replies} of about ${data.maxTurns} replies` : contact.role ?? `About ${data.maxTurns} replies`;
  const focusWriter = () => requestAnimationFrame(() => tools.current?.focus());

  return <StructuredThread underOverlayHeader={underOverlayHeader} draft={turn.draft} setDraft={value => {
    if (!value.trim()) dictatedDraft.current = null;
    turn.setDraft(value);
  }}
    header={<PracticeHeader title={texting ? contact.name : scenario?.title || 'Roleplay'} detail={detail} onHome={onHome} onHistory={onHistory}
      accessory={active && canContinue && prompt && !!paceTarget && <RoleplayPace key={prompt._id} target={paceTarget}
        elapsed={turn.sending && submittedTiming?.clientTurnId === turn.pending?.clientTurnId
          ? submittedTiming?.activeResponseMs ?? pace.elapsed : pace.elapsed} submitted={turn.sending} />}
      finish={active ? { label: 'Finish roleplay', disabled: !finishAction, busy: operation.busy,
        emphasized: data.maxTurns != null && replies >= data.maxTurns, onPress: () => finishAction?.() } : undefined} />}
    onDictatingChange={setDictating} tools={tools}
    placeholder={`Reply to ${contact.name}`}
    panel={active || reviewing ? roleplayHelp.panel : undefined}
    reviewDock={reviewing ? roleplayHelp.controls : undefined}
    assistance={{ surface: 'roleplay', practice: true, targetLabel: scenario?.objective,
      context: roleplayProductionAssistanceContext({ scenario, messages, currentSceneIndex: data.currentSceneIndex }),
      contextKey: `${id}:${prompt?._id ?? ''}`,
      externalPanel: help.panel, externalPanelOpen: help.open || leaving,
      onOpenTool: () => { help.close(); setLeaving(false); },
      onAssistanceUsed: used => support.current.add(PRACTICE_SUPPORT[used]) }}
    disabled={!allowed || Boolean(turn.pending) || turn.draft.trim().length > 2000} waiting={turn.sending}
    onDictatedDraft={value => { dictatedDraft.current = value; }}
    onBeforeDraftEdit={() => {
      const prior = new Set(support.current);
      return () => { support.current = prior; };
    }}
    onSend={active ? () => { help.close(); setLeaving(false); sendReply(turn.draft, false); } : undefined}
    controls={running ? <>
      <TurnAccess allowed={canContinue} />
      {status === 'ready' && <Button label={operation.busy ? 'Opening…' : 'Open conversation'} disabled={!canContinue || operation.busy} onPress={begin} />}
      {leaving && <FinishWarning busy={operation.busy} onFinish={() => void end()} onKeepGoing={() => setLeaving(false)}
        message="Finish now? You haven’t replied yet, so there’s nothing to review." />}
      <StructuredError message={operation.error} />
      {turn.draft.trim().length > 2000 && <Label variant="muted">Keep your reply under 2,000 characters.</Label>}
      {active && data.maxTurns != null && data.turnCount >= data.maxTurns &&
        <View style={[paceStyles.landing, { backgroundColor: colors.accentSoft }]}>
          <Label variant="caption" color={colors.accent}>Time to land the conversation.</Label>
        </View>}
    </> : undefined}
    dockActions={active ? <PracticeDock preferences={data.practicePreferences} rows={['hint', 'translation']}
      onSave={practice.savePreferences} preview={hint => roleplayHintPreview(hint, contact.name)}
      disabled={!allowed || Boolean(turn.pending) || dictating}
      hintOpen={help.open && help.activeTool !== 'brief'}
      onHint={() => { if (help.open && help.activeTool !== 'brief') help.close(); else { setLeaving(false); roleplayHelp.closePanel(); help.openHint(); } }}
      onOptions={() => { help.close(); setLeaving(false); return tools.current?.isFocused() ?? false; }}
      onReturn={focusWriter}
      reference={{ label: 'Brief', icon: ScrollText, accessibilityLabel: 'Show the brief', open: help.activeTool === 'brief',
        onPress: () => { setLeaving(false); help.toggle('brief'); } }}
      finishLabel="Finish roleplay" onFinish={finishAction} onHome={onHome} onHistory={onHistory} /> : undefined}>
    {help.privateSheet}
    {texting && status !== 'completed' ? <RoleplayTextMessages session={data} messages={messages} language={language}
      alwaysTranslate={alwaysTranslate} translateRequest={translation} onTranslate={translatePrompt}
      onReplay={() => { replayed.current = true; }} />
      : messages.map(message => <StructuredMessage key={message.role === 'user' ? message.clientTurnId ?? message._id : message._id}
        mine={message.role === 'user'} scene={message.role === 'scene'} speaker={message.speakerName}
        content={message.content} translation={message.translation}
        translationRequest={message.role === 'npc' ? { always: alwaysTranslate, request: translation?.id === message._id ? translation.request : 0 } : undefined}
        onExplain={reviewing && message.role === 'npc' ? () => roleplayHelp.explainReply(message.content) : undefined}
        onTranslate={message.role === 'npc' ? () => translatePrompt(message._id) : undefined} />)}
    {turnStatus}
    {status === 'completed' && <StructuredError message={operation.error} />}
    {status === 'completed' && reviewContent}
  </StructuredThread>;
}

/** The roleplay's situation, your role and goals: shown before it starts, and to look back at during it. */
function RoleplayBrief({ session, heading }: { session: RoleplayChannelProps['session']; heading?: boolean }) {
  const { scenario } = session;
  const role = scenario?.participantRole || scenario?.learnerRole;
  return <View style={styles.section}>
    {heading ? <Label variant="heading">{scenario?.title ?? 'Roleplay'}</Label> : <Label style={briefStyles.strong}>{scenario?.title ?? 'Roleplay'}</Label>}
    <Label variant="muted">{scenario?.setting}</Label>
    {/* Some scenarios write the role as a sentence ("You are Luca, …"); don't say "You are" twice. */}
    {!!role && <Label>{/^you\b/i.test(role) ? role : `You are · ${role}`}</Label>}
    {!!scenario?.participantContext && <Label>{scenario.participantContext}</Label>}
    <RoleplayGoals session={session} />
    {scenario?.characters.map(person => <Label key={person.id} variant="muted">{person.name} · {person.role}</Label>)}
  </View>;
}

/** What the first hint looks like at each depth, for the preview in How L2 helps. */
function roleplayHintPreview(hint: PracticeHintDepth, name: string) {
  return hint === 'clue' ? `A nudge about what ${name} needs from you.`
    : hint === 'start' ? 'I’ll start your reply for you.' : 'I’ll show a whole reply you can adapt.';
}

const briefStyles = StyleSheet.create({ strong: { fontFamily: 'Inter-SemiBold' } });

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
        strokeDasharray={circumference} strokeDashoffset={circumference * (1 - Math.min(1, ratio))} transform="rotate(-90 13 13)" />
    </Svg>
  </View>;
}

const paceStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  landing: { alignItems: 'center', padding: 8, borderRadius: 12 },
});

function SceneSession({ id, session, availability, underOverlayHeader, onOpen, onRestart, onHome, onHistory }: SessionProps & { id: Id<'sceneDescriptionSessions'> }) {
  const data = useQuery(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id });
  const messages = useQuery(api.domains.coaching.interface.listTurns, { coachSessionId: session.id });
  const send = useAction(api.domains.coaching.actions_interface.sendTurn);
  const generate = useAction(api.domains.scene_description.actions_interface.generateReview);
  const finish = useMutation(api.domains.scene_description.interface.finish);
  const repeat = useMutation(api.domains.scene_description.interface.retry);
  const updatePreferences = useMutation(api.domains.scene_description.practice_interface.updatePreferences);
  const operation = useStructuredOperation();
  const [translation, setTranslation] = useState<{ id: string; request: number }>();
  const photoDraft = useRef<{ focused: boolean; selection: { start: number; end: number } } | null>(null);
  const native = Platform.OS !== 'web';
  useOpenedScene(id, (data?.status === 'ready' || data?.status === 'failed') && !!data.generation && data.openedAt === undefined);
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
    hintDepth: data?.practicePreferences?.hint, alwaysTranslate: data?.practicePreferences?.alwaysTranslate,
    onTranslate: latestReply ? () => {
      help.close();
      setTranslation(previous => ({ id: latestReply._id, request: (previous?.request ?? 0) + 1 }));
    } : undefined,
    disabled: !allowed || turn.sending || dictating,
    onSupport: used => support.current.add(used),
  });
  const focusWriter = () => requestAnimationFrame(() => tools.current?.focus());
  const scene = useSceneControls(data, {
    draft: turn.draft, disabled: !allowed || dictating || turn.sending,
    onOpenPhoto: () => {
      help.close();
      setLeaving(false);
      if (!scene.beside && tools.current) {
        photoDraft.current = { focused: tools.current.isFocused(), selection: tools.current.selection() };
        Keyboard.dismiss();
      }
    },
    onClosePhoto: () => {
      if (photoDraft.current?.focused) focusWriter();
      photoDraft.current = null;
    },
    onWords: help.openWords,
    onInsert: text => {
      if (!allowed || !tools.current?.insert(text, scene.beside ? undefined : photoDraft.current?.selection)) return false;
      support.current.add('words');
      photoDraft.current = null;
      focusWriter();
      return true;
    },
  });
  const authored = data?.authoredTurnCount ?? data?.turnCount ?? 0;
  const reviewable = canReviewSceneDescription(authored);
  const result = useStructuredReview({
    needed: data?.status === 'completed' && !data.review && reviewable, status: data?.reviewStatus,
    generate: () => generate({ sceneDescriptionSessionId: id }),
  });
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
  const sceneName = data.plan?.title ?? request.title ?? 'Scene Description';
  if (status !== 'ready' && status !== 'completed') return <>
    {native && <PracticeHeader title={sceneName} detail={status === 'failed' ? 'Couldn’t create the picture' : 'Creating your picture'} onHome={onHome} onHistory={onHistory} />}
    <SceneCreation scene={data} onHome={onHome} onEdit={() => onRestart('scene_description', {
      ...preset, focus: request.focus, learningActivityId: data.masteryMissionId,
    })} />
  </>;
  const points = teaching?.points ?? [];
  const toPractise = points.filter(point => point.status !== 'independent');
  const counts = sceneDescriptionEarnsCredit({ authoredTurnCount: authored, attemptCount: data.attemptCount });
  const canStart = startAllowed('scene_description', availability);

  const finishScene = () => void operation.run(async () => {
    await finish({ sceneDescriptionSessionId: id });
    setLeaving(false);
    play('hero.complete');
  }, 'Couldn’t finish this scene.');

  function openReplyHelp(open: () => void) {
    setLeaving(false);
    if (!scene.beside) scene.closePhoto();
    open();
  }

  const finishBlocked = operation.busy || turn.sending || dictating;
  const finishAction = active && canFinishSceneDescription(authored) && !finishBlocked
    ? () => { help.close(); if (counts) finishScene(); else setLeaving(true); } : undefined;
  const nearlyDone = closingState === 'winding_down';
  const headerFinish = active ? {
    label: 'Finish scene', disabled: !finishAction, busy: operation.busy, emphasized: nearlyDone,
    onPress: () => finishAction?.(),
  } : undefined;
  const replyTarget = SCENE_REPLY_TARGETS[request.length ?? 'standard'];
  const detail = !active ? 'Scene review' : nearlyDone ? 'Nearly done'
    : !authored ? `About ${replyTarget} replies`
      : authored < replyTarget ? `${authored} of about ${replyTarget} replies` : `${authored} replies`;
  const pending = turn.pending;
  const placement = practiceThreadPlacement(messages, turn, latestReply?._id, `${status}:${review ? 'review' : ''}`);
  const editPending = () => {
    for (const used of pending?.sceneSupport ?? []) support.current.add(used);
    turn.edit();
  };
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
    onSend={active ? () => {
      haptic('soft');
      help.close();
      setLeaving(false);
      turn.send([...support.current]);
    } : undefined}
    onBeforeDraftEdit={() => {
      const prior = new Set(support.current);
      return () => {
        support.current = prior;
        createWideEvent('scene_description_interaction').set('event.source', 'client')
          .set('scene.id', id).set('scene.action', 'draft_edit_undone').success().emit();
      };
    }}
    composerOverlay={scene.photoPanel}
    placeholder={profile ? `Reply in ${LANGUAGES[profile.learningLanguage].label}` : 'Your reply'}
    turn={placement.turn} latestReply={placement.latestReply} reviewRow={review ? id : undefined}
    header={<PracticeHeader title={sceneName} detail={detail} onHome={onHome} onHistory={onHistory} finish={headerFinish}
      accessory={native ? scene.lens : <>{scene.lens}{scene.layoutToggle}</>}
      onOpen={scene.lens ? undefined : scene.open} openLabel="Open full scene" />}
    aside={scene.aside(<SceneNotes points={active ? points : []} structures={data.lesson?.structures ?? []} onOpenStructure={active && allowed ? index => openReplyHelp(() => help.openStructure(index)) : undefined} />)}
    reference={scene.reference} onReferencePassed={scene.onReferencePassed}
    onDictatingChange={setDictating} tools={tools}
    assistance={{
      surface: 'scene_description', context: latestReply?.content, contextKey: `${id}:${latestReply?._id ?? ''}`,
      externalPanel: help.panel, externalPanelOpen: help.open || !!scene.photoPanel || leaving,
      onOpenTool: () => { help.close(); setLeaving(false); },
      onAssistanceUsed: used => support.current.add(PRACTICE_SUPPORT[used]),
    }}
    controls={active ? <>
      <TurnAccess allowed={canContinue} />
      {leaving && <FinishWarning busy={operation.busy} onFinish={finishScene} onKeepGoing={() => setLeaving(false)}
        message={reviewable ? 'Finish now? You’ll get a review, but this scene is too short to count toward today’s plan.'
          : 'Finish now? There isn’t enough for a review yet.'} />}
      <StructuredError message={operation.error} />
    </> : undefined}
    dockActions={active ? <PracticeDock preferences={data.practicePreferences} rows={['hint', 'feedback', 'translation']}
      onSave={preferences => updatePreferences({ id, preferences })} preview={hint => sceneHintPreview(data, hint)}
      disabled={!allowed || turn.sending || dictating}
      hintOpen={help.open} onHint={() => { if (help.open) help.close(); else openReplyHelp(help.openHint); }}
      onOptions={() => { help.close(); setLeaving(false); return tools.current?.isFocused() ?? false; }}
      onReturn={focusWriter} reference={{ label: 'Photo', icon: ImageIcon, accessibilityLabel: 'Explore photo', open: scene.photoOpen,
        onPress: () => scene.photoOpen ? scene.closePhoto() : scene.openPhoto() }}
      finishLabel="Finish scene" onFinish={finishAction} onHome={onHome} onHistory={onHistory} /> : undefined}>
    {scene.viewer}
    {help.privateSheet}
    <PracticeTurns messages={messages} rowIds={placement.rowIds} turn={turn} onEdit={editPending} latestReplyId={latestReply?._id}
      language={profile?.learningLanguage} translation={{
        always: !!data.practicePreferences?.alwaysTranslate, request: translation?.id === latestReply?._id ? translation?.request ?? 0 : 0,
      }} replyAction={active && help.canExplain && <WhyButton disabled={!allowed || dictating || turn.sending}
        onPress={() => openReplyHelp(help.openWhy)} />} />
    {status === 'completed' && (reviewable ? review
      ? <ThreadRow id={id}><SceneResult review={review} counted={data.credited !== false} profileId={session.learningProfileId} actions={nextActions} /></ThreadRow>
      : <ReviewStatus {...result} />
      : <Card variant="raised" style={reviewActions.ended}>
      <Label variant="heading">Scene ended</Label>
      {data.practicePreferences?.feedback === 'review' && points.length
        ? points.map(point => <PracticePointRow key={point.label} point={point} />)
        : <Label variant="muted">There wasn’t enough to review this time. The picture is still here if you want another go.</Label>}
      {nextActions}
    </Card>)}
  </StructuredThread>;
}

const reviewActions = StyleSheet.create({
  reply: { gap: 5 },
  why: { minHeight: 36, paddingHorizontal: 8, paddingVertical: 4 },
  speaker: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  short: { minHeight: 32, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8 },
  leaving: { marginBottom: 8, gap: 8 },
  leavingAction: { minHeight: 36, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 18 },
  ended: { gap: 12 },
  scene: { minHeight: 36, paddingVertical: 5, borderRadius: 12 },
  sceneRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sceneSecondary: { flexGrow: 1, flexBasis: 220, minHeight: 36, paddingVertical: 5, paddingHorizontal: 6, borderRadius: 12 },
});
