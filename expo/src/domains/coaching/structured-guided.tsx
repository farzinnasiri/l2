import { useAction, useMutation, useQuery } from 'convex/react';
import { BookOpenText, MessageCircle, RotateCcw, Swords } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, Waiting } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { haptic } from '@/platform/haptics';
import { useL2 } from '@/shell/l2-provider';
import type { PracticeHintDepth, PracticeSupport } from '@shared/coaching/practice';
import { guidedPractisedPoints } from '@shared/guided-learning/practised';
import type { GuidedLearningAssistance, GuidedLearningRequirement } from '@shared/guided-learning/topic';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { PracticeDock } from './practice/dock';
import { PracticeHeader } from './practice/header';
import { PRACTICE_SUPPORT, helpStyles, usePracticeHelp } from './practice/help';
import { PracticeWorkingOn } from './practice/points';
import { usePracticeService } from './practice/service';
import { FinishWarning, PracticeTurns, WhyButton, practiceStyles, practiceThreadPlacement } from './practice/thread';
import { GuidedResult } from './structured-results';
import { startAllowed, turnAllowed, type Availability, type CoachRecord, type SessionPreset, type TextMode } from './structured-model';
import { useStructuredOperation, useStructuredReview, useStructuredTurn } from './structured-session-state';
import { ReviewStatus, StructuredError, StructuredPage, StructuredThread, ThreadRow, useSessionAside, type SessionComposerTools } from './structured-ui';
import type { CoachMessage } from './use-coach-conversation';

type GuidedSessionProps = {
  underOverlayHeader?: boolean;
  id: Id<'guidedLearningSessions'>;
  session: CoachRecord;
  availability: Availability | undefined;
  onHome: () => void;
  onHistory?: () => void;
  onRestart: (mode: TextMode, preset?: SessionPreset) => void;
};

/** Learn with L2 moves through four steps before its review. */
const STEPS = { check: 'Warm-up', show: 'Learn it', try: 'Practise', use: 'Use it' } as const;

/** How help taken for a reply is recorded with it, so L2 knows what the learner built alone. */
const ASSISTANCE: Partial<Record<PracticeSupport, GuidedLearningAssistance>> = {
  words: { kind: 'hint', depth: 'partial', source: 'production_dock' },
  structure: { kind: 'template', depth: 'partial', source: 'production_dock' },
  sentence: { kind: 'generated_answer', depth: 'full', source: 'production_dock' },
  correction: { kind: 'correction', depth: 'full', source: 'production_dock' },
};

export function GuidedSession({ id, session, availability, underOverlayHeader, onHome, onHistory, onRestart }: GuidedSessionProps) {
  const data = useQuery(api.domains.guided_learning.interface.get, { sessionId: id });
  const messages = useQuery(api.domains.guided_learning.interface.listMessages, { sessionId: id });
  const send = useAction(api.domains.guided_learning.actions_interface.sendTurn);
  const generate = useAction(api.domains.guided_learning.actions_interface.generateReview);
  const finish = useMutation(api.domains.guided_learning.interface.finish);
  const pause = useMutation(api.domains.guided_learning.interface.pause);
  const resume = useMutation(api.domains.guided_learning.interface.resume);
  const startOver = useMutation(api.domains.guided_learning.interface.startOver);
  const practice = usePracticeService(session.id);
  const operation = useStructuredOperation();
  const { profile } = useL2();
  const play = useInteractionSound();
  const aside = useSessionAside();
  const tools = useRef<SessionComposerTools>(null);
  const [dictating, setDictating] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [translation, setTranslation] = useState<{ id: string; request: number }>();
  // Help taken for the reply being written, plus a translation of L2's message. Both go with the reply.
  const support = useRef(new Set<PracticeSupport>());
  const translated = useRef(false);
  const rows = (messages ?? []).map((message, index, saved) => {
    const previous = saved[index - 1];
    const clientTurnId = message.role === 'assistant' && previous?.role === 'user'
      && previous.sequence + 1 === message.sequence ? previous.clientTurnId : message.clientTurnId;
    return { _id: message._id, role: message.role, content: message.content, clientTurnId, createdAt: message.createdAt } as unknown as CoachMessage;
  });
  const active = data?.status === 'active';
  const canContinue = turnAllowed('guided_learning', availability, session);
  const allowed = Boolean(active && messages && canContinue && !operation.busy);
  const latestReply = messages?.findLast(message => message.role === 'assistant' && message.content.trim());
  const turn = useStructuredTurn({
    count: data?.turnCount ?? 0, allowed,
    persistedIds: rows.filter(message => message.role === 'assistant').map(message => message.clientTurnId),
    send: async ({ content, clientTurnId, expectedTurnCount, sceneSupport }) => {
      const assistance = [...new Set(sceneSupport ?? [])].flatMap(used => ASSISTANCE[used] ? [ASSISTANCE[used]] : []);
      if (translated.current) assistance.push({ kind: 'translation', depth: 'full', source: 'teacher' });
      await send({ sessionId: id, content, clientTurnId, expectedTurnCount, inputMode: 'text', assistance });
      translated.current = false;
      play('notification.info');
    },
  });
  const task = messages?.findLast(message => message.role === 'assistant' && message.nextTask)?.nextTask;
  const requirements = data?.request.topic?.requirements ?? [];
  const pattern = requirements.filter(requirement => task?.requirementIds.includes(requirement.id));
  // L2 corrected or helped with the last answer, so there is something to ask "Why?" about.
  const explainable = Boolean(latestReply && (latestReply.evidence === 'struggling' || latestReply.evidence === 'supported'
    || latestReply.assessments?.some(item => item.result === 'struggling' || item.result === 'supported')));
  const help = usePracticeHelp<'pattern'>({
    scope: JSON.stringify([id, latestReply?._id]), surface: 'guided_learning',
    draft: turn.draft, disabled: !allowed || turn.sending || dictating, tools,
    onSupport: used => support.current.add(used),
    hintDepth: data?.practicePreferences?.hint, alwaysTranslate: data?.practicePreferences?.alwaysTranslate,
    onTranslate: latestReply ? () => { help.close(); translate(latestReply._id); } : undefined,
    say: practice.say,
    why: explainable && latestReply ? { load: () => practice.why(latestReply._id) } : undefined,
    menu: pattern.length ? [{ id: 'pattern', title: 'The pattern' }] : [],
    extra: () => ({ title: 'The pattern', body: <PatternPanel requirements={pattern} /> }),
  });
  const completed = data && ['reviewing', 'completed', 'ended_incomplete'].includes(data.status);
  const result = useStructuredReview({
    needed: Boolean(completed && !data?.review), status: data?.reviewStatus,
    generate: () => generate({ sessionId: id }),
  });
  const failedTurnId = turn.pending?.failed ? turn.pending.clientTurnId : null;
  useEffect(() => {
    if (failedTurnId) play('notification.error');
  }, [failedTurnId, play]);
  const hasDraft = Boolean(turn.draft.trim());
  useEffect(() => { if (!hasDraft) support.current.clear(); }, [hasDraft]);

  function translate(messageId: string) {
    translated.current = true;
    setTranslation(previous => ({ id: messageId, request: (previous?.request ?? 0) + 1 }));
  }

  if (data === undefined || messages === undefined) return <Waiting label="Opening your learning session…" />;
  if (!data) return <StructuredPage>
    <Label variant="muted">This learning session is unavailable.</Label>
    <Button label="Back to Chat" variant="ghost" onPress={onHome} />
  </StructuredPage>;
  const { status, request, review } = data;
  const preset: SessionPreset = {
    kind: 'guided_learning', target: request.target, difficulty: request.difficulty,
    selection: request.topic && request.mode ? {
      mode: request.mode, topicId: request.topic.id, practiceSlotId: request.practiceSlotId ?? null,
      familyId: request.topic.familyId ?? undefined,
      targetId: request.topic.kind === 'communication_target' ? request.topic.id.split('.').at(-2) : undefined,
    } : undefined,
  };
  const restart = () => onRestart('guided_learning', preset);
  if (status === 'starting') return <Waiting label={`Preparing ${request.target.label}…`} />;
  if (status === 'failed') return <StructuredPage>
    <Label variant="heading">This learning session needs another try</Label>
    <Button label="Set up again" disabled={!startAllowed('guided_learning', availability)} onPress={restart} />
    <Button label="Back to Chat" variant="ghost" onPress={onHome} />
  </StructuredPage>;

  const points = guidedPractisedPoints(requirements, messages, review?.coverage);
  const answered = (data.substantiveAttemptCount ?? 0) > 0;
  const finishLesson = () => void operation.run(async () => {
    await finish({ sessionId: id });
    setLeaving(false);
    play('hero.complete');
  }, 'Couldn’t finish this session. Please try again.');
  const finishBlocked = operation.busy || turn.sending || dictating;
  const finishAction = active && !finishBlocked ? () => { help.close(); if (answered) finishLesson(); else setLeaving(true); } : undefined;
  const leave = () => void operation.run(async () => {
    if (active) await pause({ sessionId: id });
    play('navigation.backward');
    onHome();
  }, 'Couldn’t pause this session.');
  const step = data.phase === 'takeaway' ? undefined : STEPS[data.phase];
  const stepIndex = step ? Object.keys(STEPS).indexOf(data.phase) + 1 : 0;
  const detail = completed ? 'Lesson review' : status === 'paused' ? 'Paused' : step ? `Step ${stepIndex} of 4 · ${step}` : 'Wrapping up';
  const placement = practiceThreadPlacement(rows, turn, latestReply?._id, `${status}:${review ? 'review' : ''}`);
  const focusWriter = () => requestAnimationFrame(() => tools.current?.focus());
  const canStart = startAllowed('guided_learning', availability);
  const nextActions = <>
    <Button label="Use it in a roleplay" icon={Swords} style={practiceStyles.next} disabled={!startAllowed('roleplay', availability)}
      onPress={() => onRestart('roleplay', {
        kind: 'roleplay',
        situation: `Create a realistic situation where the participant needs to ${request.target.outcome.toLowerCase()}`,
        learningFocus: request.target, editableSkill: true,
        difficulty: 'adaptive', pressure: 'realistic', castMode: 'one',
      })} />
    <View style={practiceStyles.nextRow}>
      <Button label="Practise again" icon={RotateCcw} style={practiceStyles.nextSecondary} variant="secondary" disabled={!canStart} onPress={restart} />
      <Button label="Back to chat" icon={MessageCircle} style={practiceStyles.nextSecondary} variant="secondary" onPress={onHome} />
    </View>
    <StructuredError message={operation.error} />
  </>;

  return <StructuredThread underOverlayHeader={underOverlayHeader} draft={turn.draft} setDraft={turn.setDraft}
    disabled={!allowed || turn.sending} waiting={turn.sending}
    onSend={active ? () => {
      haptic('soft');
      help.close();
      setLeaving(false);
      turn.send([...support.current]);
    } : undefined}
    onBeforeDraftEdit={() => {
      const prior = new Set(support.current);
      return () => { support.current = prior; };
    }}
    placeholder={profile ? `Reply in ${LANGUAGES[profile.learningLanguage].label}` : 'Your reply'}
    turn={placement.turn} latestReply={placement.latestReply} reviewRow={review ? id : undefined}
    header={<PracticeHeader title={request.target.label} detail={detail} onHome={onHome} onHistory={onHistory}
      finish={active ? { label: 'Finish lesson', disabled: !finishAction, busy: operation.busy,
        emphasized: data.phase === 'use', onPress: () => finishAction?.() } : undefined} />}
    aside={aside && active ? <PracticeWorkingOn points={points} /> : undefined}
    onDictatingChange={setDictating} tools={tools}
    assistance={{
      surface: 'guided_learning', practice: true, context: latestReply?.content, contextKey: `${id}:${latestReply?._id ?? ''}`,
      targetLabel: request.target.label, externalPanel: help.panel, externalPanelOpen: help.open || leaving,
      onOpenTool: () => { help.close(); setLeaving(false); },
      onAssistanceUsed: used => support.current.add(PRACTICE_SUPPORT[used]),
    }}
    controls={<>
      {!canContinue && (active || status === 'paused') && <Label variant="muted">You can’t continue this right now.</Label>}
      {leaving && <FinishWarning busy={operation.busy} onFinish={finishLesson} onKeepGoing={() => setLeaving(false)}
        message="Finish now? You haven’t answered a task yet, so there won’t be much to review." />}
      {status === 'paused' && <Button label={operation.busy ? 'Working…' : 'Continue lesson'} disabled={!canContinue || operation.busy}
        onPress={() => void operation.run(() => resume({ sessionId: id }), 'Couldn’t resume this session.')} />}
      <StructuredError message={operation.error} />
    </>}
    dockActions={active ? <PracticeDock preferences={data.practicePreferences} rows={['hint', 'translation']}
      onSave={practice.savePreferences} preview={hint => guidedHintPreview(hint, pattern[0])}
      disabled={!allowed || turn.sending || dictating}
      hintOpen={help.open && help.activeTool !== 'pattern'}
      onHint={() => { if (help.open && help.activeTool !== 'pattern') help.close(); else { setLeaving(false); help.openHint(); } }}
      onOptions={() => { help.close(); setLeaving(false); return tools.current?.isFocused() ?? false; }}
      onReturn={focusWriter}
      reference={pattern.length ? { label: 'Pattern', icon: BookOpenText, accessibilityLabel: 'Show the pattern',
        open: help.activeTool === 'pattern', onPress: () => { setLeaving(false); help.toggle('pattern'); } } : undefined}
      finishLabel="Finish lesson" onFinish={finishAction} onHome={leave} onHistory={onHistory}
      extraAction={{ label: 'Start over', icon: RotateCcw, disabled: !canStart, onPress: () => void operation.run(async () => {
        await startOver({ sessionId: id });
        void generate({ sessionId: id }).catch(() => {});
        restart();
      }, 'Couldn’t start over. Try again.') }} /> : undefined}>
    {help.privateSheet}
    <PracticeTurns messages={rows} rowIds={placement.rowIds} turn={turn} latestReplyId={latestReply?._id}
      onEdit={() => { for (const used of turn.pending?.sceneSupport ?? []) support.current.add(used); turn.edit(); }}
      language={profile?.learningLanguage}
      translation={{ always: !!data.practicePreferences?.alwaysTranslate, request: translation?.id === latestReply?._id ? translation?.request ?? 0 : 0 }}
      replyAction={active && explainable && <WhyButton disabled={!allowed || dictating || turn.sending}
        onPress={() => { setLeaving(false); help.show('why'); }} />} />
    {completed && (review
      ? <ThreadRow id={id}><GuidedResult review={review} sessionId={id} practised={points} profileId={session.learningProfileId} actions={nextActions} /></ThreadRow>
      : <ReviewStatus {...result} />)}
  </StructuredThread>;
}

/** What the first hint looks like at each depth, for the preview in How L2 helps. */
function guidedHintPreview(hint: PracticeHintDepth, requirement?: GuidedLearningRequirement) {
  const example = requirement?.examples[0]?.target;
  return hint === 'clue' ? 'A nudge toward the answer, in English.'
    : hint === 'start' ? (example ? `${example.split(' ').slice(0, 2).join(' ')}…` : 'I’ll start the sentence for you.')
      : example ?? 'I’ll show a whole sentence you can adapt.';
}

/** The point the current task practises, to look back at while answering. */
function PatternPanel({ requirements }: { requirements: GuidedLearningRequirement[] }) {
  // Requirements often share an outcome; show each outcome once with its examples together.
  const groups = new Map<string, GuidedLearningRequirement['examples']>();
  for (const requirement of requirements) {
    groups.set(requirement.outcome, [...(groups.get(requirement.outcome) ?? []), ...requirement.examples.slice(0, 2)]);
  }
  return <View style={helpStyles.groups}>
    {[...groups].map(([outcome, examples]) => <View key={outcome} style={helpStyles.copy}>
      <Label style={helpStyles.strong}>{outcome}</Label>
      {examples.slice(0, 3).map((example, index) => <View key={`${index}-${example.target}`}>
        <Label>{example.target}</Label>
        <Label variant="muted">{example.english}</Label>
      </View>)}
    </View>)}
    {Platform.OS === 'web' && <Label variant="caption">Use it in your own answer. Press Escape to go back to writing.</Label>}
  </View>;
}
