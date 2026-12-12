import { useAction, useMutation, useQuery } from 'convex/react';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Sheet } from '@/components/sheet';
import { Button, Label, Waiting } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { uiLayout } from '@/theme/layout';
import type { GuidedLearningAssistance } from '@shared/guided-learning/topic';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { CoachTurns, LatestCoachTurn, coachLayout, useCoachTranscript } from './coach-transcript';
import { conversationLayout } from './conversation-layout';
import { GuidedResult } from './structured-results';
import { startAllowed, turnAllowed, type Availability, type CoachRecord, type SessionPreset, type TextMode } from './structured-model';
import { useStructuredOperation, useStructuredReview, useStructuredTurn } from './structured-session-state';
import { SessionComposer, SessionHeader, SessionReview, StructuredError, StructuredPage, styles as sessionStyles, useReviewStage } from './structured-ui';
import type { CoachMessage, PendingTurn } from './use-coach-conversation';

type GuidedSessionProps = {
  underOverlayHeader?: boolean;
  id: Id<'guidedLearningSessions'>;
  session: CoachRecord;
  availability: Availability | undefined;
  onHome: () => void;
  onRestart: (mode: TextMode, preset?: SessionPreset) => void;
};

const phaseNames = {
  check: 'Finding your starting point', show: 'Making the pattern clear', try: 'Practicing with support',
  use: 'Using it in fresh situations', takeaway: 'Learning review',
} as const;

export function GuidedSession({ id, session, availability, underOverlayHeader, onHome, onRestart }: GuidedSessionProps) {
  const data = useQuery(api.domains.guided_learning.interface.get, { sessionId: id });
  const messages = useQuery(api.domains.guided_learning.interface.listMessages, { sessionId: id });
  const send = useAction(api.domains.guided_learning.actions_interface.sendTurn);
  const generate = useAction(api.domains.guided_learning.actions_interface.generateReview);
  const finish = useMutation(api.domains.guided_learning.interface.finish);
  const pause = useMutation(api.domains.guided_learning.interface.pause);
  const resume = useMutation(api.domains.guided_learning.interface.resume);
  const startOver = useMutation(api.domains.guided_learning.interface.startOver);
  const operation = useStructuredOperation();
  const [endOpen, setEndOpen] = useState(false);
  const { profile, learningProfileId } = useL2();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const web = Platform.OS === 'web';
  const play = useInteractionSound();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [dictating, setDictating] = useState(false);
  const assistance = useRef<GuidedLearningAssistance[]>([]);
  const submittedAssistance = useRef<{ turnId: string; items: GuidedLearningAssistance[] } | null>(null);
  function recordAssistance(kind: GuidedLearningAssistance['kind']) {
    if (assistance.current.some(item => item.kind === kind)) return;
    assistance.current = [...assistance.current, {
      kind,
      depth: kind === 'template' || kind === 'hint' ? 'partial' : 'full',
      source: kind === 'translation' ? 'teacher' : 'production_dock',
    }];
  }
  const rows = useMemo(() => {
    const saved = messages ?? [];
    return saved.map((message, index) => {
      const previous = saved[index - 1];
      const clientTurnId = message.role === 'assistant' && previous?.role === 'user'
        && previous.sequence + 1 === message.sequence ? previous.clientTurnId : message.clientTurnId;
      return { _id: message._id, role: message.role, content: message.content, clientTurnId } as unknown as CoachMessage;
    });
  }, [messages]);
  const { follow, away, unread, scrollProps } = useCoachTranscript(scroller, rows, Boolean(data), id);
  const active = data?.status === 'active';
  const canContinue = turnAllowed('guided_learning', availability, session);
  const allowed = Boolean(active && messages && canContinue && !operation.busy);
  const latestReply = messages?.findLast(message => message.role === 'assistant');
  const turn = useStructuredTurn({
    count: data?.turnCount ?? 0, allowed,
    persistedIds: rows.filter(message => message.role === 'assistant').map(message => message.clientTurnId),
    send: async ({ content, clientTurnId, expectedTurnCount }) => {
      if (submittedAssistance.current?.turnId !== clientTurnId) {
        submittedAssistance.current = { turnId: clientTurnId, items: assistance.current };
      }
      await send({ sessionId: id, content, clientTurnId, expectedTurnCount, inputMode: 'text',
        assistance: submittedAssistance.current.items });
      assistance.current = [];
      play('notification.info');
    },
  });
  const pending: PendingTurn | null = turn.pending ? {
    ...turn.pending,
    coachSessionId: session.id,
    failure: turn.pending.failed ? 'send' : undefined,
  } : null;
  const failedTurnId = pending?.failure ? pending.clientTurnId : null;
  useEffect(() => {
    if (failedTurnId) play('notification.error');
  }, [failedTurnId, play]);
  const completed = data && ['reviewing', 'completed', 'ended_incomplete'].includes(data.status);
  const result = useStructuredReview({
    needed: Boolean(completed && !data?.review), status: data?.reviewStatus,
    generate: () => generate({ sessionId: id }),
  });

  const reviewStage = useReviewStage(Boolean(completed), data !== undefined);

  if (data === undefined || messages === undefined) return <Waiting label="Opening your learning session…" />;
  if (!data) return <StructuredPage><Label variant="muted">This learning session is unavailable.</Label></StructuredPage>;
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
  const onStartOver = () => void operation.run(async () => {
    await startOver({ sessionId: id });
    void generate({ sessionId: id }).catch(() => {});
    restart();
  }, 'Couldn’t start over. Try again.');

  if (status === 'starting') return <Waiting label={`Preparing ${request.target.label}…`} />;
  if (status === 'failed') return <StructuredPage>
    <Label variant="heading">This learning session needs another try</Label>
    <Button label="Set up again" disabled={!startAllowed('guided_learning', availability)} onPress={restart} />
  </StructuredPage>;

  const production = Boolean(learningProfileId);
  const sendDisabled = !allowed || Boolean(pending);
  const runAndClose = (work: () => Promise<unknown>, fallback: string) => {
    void operation.run(async () => { await work(); setEndOpen(false); }, fallback);
  };

  return <View style={[styles.fill, underOverlayHeader && (wide ? sessionStyles.threadHeadWide : sessionStyles.threadHeadCompact)]}>
    <Sheet open={endOpen} title="Finish this learning session?" onClose={() => { if (!operation.busy) setEndOpen(false); }}
      variant="dialog" maxWidth={448} bodyStyle={styles.finishDialog}
      heading={<Label variant="heading" style={styles.finishDialogTitle}>Finish this learning session?</Label>}>
      <Label variant="muted" style={styles.finishDescription}>Finish now to close the session and review what you practiced, or leave for now and resume this same session later.</Label>
      <StructuredError message={operation.error} />
      <View style={[styles.actions, styles.finishDialogActions, !wide && styles.finishDialogActionsCompact]}>
        <Button variant="ghost" label="Start over" style={styles.finishDialogButton} disabled={operation.busy || !startAllowed('guided_learning', availability)} onPress={onStartOver} />
        <Button variant="ghost" label="Leave for now" style={styles.finishDialogButton} disabled={operation.busy} onPress={() =>
          runAndClose(async () => {
            await pause({ sessionId: id });
            play('navigation.backward');
            onHome();
          }, 'Couldn’t pause this session.')} />
        <Button label="Finish & review" style={styles.finishDialogButton} disabled={operation.busy || turn.sending} onPress={() =>
          runAndClose(() => finish({ sessionId: id }), 'Couldn’t finish this session. Please try again.')} />
      </View>
    </Sheet>
    <View style={styles.fill}>
      <SessionHeader title={request.target.label} detail={phaseNames[data.phase]}
        finish={active ? { label: 'Finish learning session', disabled: operation.busy || turn.sending || dictating,
          onPress: () => setEndOpen(true) } : undefined} />
      <ScrollView ref={scroller} {...scrollProps} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        style={[styles.fill, web && styles.bannerFade]}
        contentContainerStyle={[styles.scroll, styles.belowBanner]}>
        <View style={[styles.column, styles.thread, web && conversationLayout.transcript, wide && conversationLayout.desktopTranscript]}>
          <CoachTurns messages={rows} pending={pending} hideAvatar={production}
            onTranslate={active ? () => recordAssistance('translation') : undefined} error={pending?.failure ? <>
            <StructuredError message={turn.error} />
            <View style={styles.actions}>
              <Button label="Retry" variant="secondary" disabled={!turn.retry} onPress={() => {
                play('interaction.confirm');
                turn.retry?.();
              }} />
              <Button label="Edit reply" variant="ghost" onPress={turn.edit} />
            </View>
          </> : undefined} />
          {completed && <SessionReview stage={reviewStage} {...result}>
            {review && <GuidedResult review={review} sessionId={id} />}
          </SessionReview>}
        </View>
      </ScrollView>
      {away && <LatestCoachTurn unread={unread} onPress={() => follow(true)} />}
    </View>
    <Animated.View layout={web ? coachLayout : undefined} style={sessionStyles.reviewDock}>
      {!canContinue && (active || status === 'paused') && <Label variant="muted">You can’t continue this right now.</Label>}
      {!endOpen && <StructuredError message={operation.error} />}
      {active && <SessionComposer draft={turn.draft} setDraft={turn.setDraft} disabled={sendDisabled} waiting={turn.sending}
        assistance={{ surface: 'guided_learning', context: latestReply?.content, targetLabel: request.target.label,
          onAssistanceUsed: kind => { if (kind !== 'self_corrected') recordAssistance(kind); } }}
        onDictatingChange={setDictating} onHintRevealed={() => recordAssistance('hint')}
        placeholder={profile ? `Reply in ${LANGUAGES[profile.learningLanguage].label}…` : 'Your reply…'}
        onSend={() => { follow(); play('interaction.confirm'); turn.send(); }} />}
      {status === 'paused' && <View style={styles.finishActions}>
        <Button label={operation.busy ? 'Working…' : 'Continue session'} disabled={!canContinue || operation.busy} onPress={() =>
          void operation.run(() => resume({ sessionId: id }), 'Couldn’t resume this session.')} />
      </View>}
      {completed && <View style={styles.actions}>
        <Label variant="caption">You reached this session’s takeaway.</Label>
        <Button label="Use it in roleplay" variant="ghost" disabled={!startAllowed('roleplay', availability)}
          onPress={() => onRestart('roleplay', {
            kind: 'roleplay',
            situation: `Create a realistic situation where the participant needs to ${request.target.outcome.toLowerCase()}`,
            learningFocus: request.target, editableSkill: true,
            difficulty: 'adaptive', pressure: 'realistic', castMode: 'one',
          })} />
        <Button label="Leave" variant="ghost" onPress={onHome} />
      </View>}
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  column: { width: '100%', maxWidth: uiLayout.collectionWidth, alignSelf: 'center', paddingHorizontal: 16 },
  thread: { gap: 24, paddingBottom: 32 },
  belowBanner: { paddingTop: 20 },
  bannerFade: { maskImage: 'linear-gradient(to bottom, transparent 0, black 28px)' } as ViewStyle,
  finishDialog: { paddingHorizontal: 24, paddingTop: 0, paddingBottom: 24, gap: 16 },
  finishDialogTitle: { marginLeft: 8, paddingTop: 14, fontSize: 18, lineHeight: 22 },
  finishDescription: { lineHeight: 20 },
  finishDialogActions: { justifyContent: 'flex-end' },
  finishDialogActionsCompact: { flexDirection: 'column-reverse', alignItems: 'stretch' },
  finishDialogButton: { borderRadius: 8, minHeight: 36, paddingVertical: 6 },
  finishActions: { alignItems: 'flex-end' },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
});
