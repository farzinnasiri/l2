import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReturnType } from 'convex/server';
import { Check, ChevronDown, Circle, CircleCheckBig, CircleDot, Flag, MapPin, Timer } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { goToTab } from '@/shell/navigation';
import { radius, space } from '@/theme/tokens';
import { formatLockInDate, LOCK_IN_EXTENSION_DAYS } from '@backend/domains/learning_plan/challenges/lock_in';
import { DAILY_MOODS, type DailyMood } from '@backend/domains/learner_state/mood';
import { createWideEvent } from '@shared/observability/wide-events';
import { useLearningDate } from './use-learning-clock';

const challengesApi = api.domains.learning_plan.challenges_interface;
export type LockIn = NonNullable<FunctionReturnType<typeof challengesApi.getLockIn>>;

export function useLockIn(learningProfileId: Id<'learningProfiles'> | undefined) {
  const date = useLearningDate();
  return useQuery(challengesApi.getLockIn, learningProfileId ? { learningProfileId, ...date } : 'skip');
}

/** "Day 3 of 7", for the Today pill and the card. */
export function lockInDayLabel(lockIn: Pick<LockIn, 'day' | 'days'>) {
  return `Day ${lockIn.day} of ${lockIn.days}`;
}

const moodLabels: Record<DailyMood, string> = {
  very_low: 'Rough', low: 'Low', okay: 'Okay', good: 'Good', very_good: 'Great',
};

/**
 * The active lock-in, at the top of Plan: what it's for, when it ends, where
 * the learner is on the path, and what today asks. A finished attempt stays
 * here for a week with its result. `compact` (phones) folds the path, the
 * real-world goal and the controls behind Details so today's plan stays in view;
 * anything that needs an answer today stays open.
 */
export function LockInCard({ learningProfileId, lockIn, onChooseChallenge, compact = false }: {
  learningProfileId: Id<'learningProfiles'>; lockIn: LockIn; onChooseChallenge?: () => void; compact?: boolean;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const date = useLearningDate();
  const start = useMutation(challengesApi.start);
  const extend = useMutation(challengesApi.extend);
  const stop = useMutation(challengesApi.stop);
  const keepGoing = useMutation(challengesApi.keepGoingToday);
  const setFinaleDone = useMutation(challengesApi.setFinaleDone);
  const respond = useMutation(api.domains.learner_state.mood_interface.respond);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState('');
  const [confirmStop, setConfirmStop] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const lock = useRef(false);
  const active = lockIn.status === 'active';
  const current = lockIn.steps.find(step => step.current);
  // A finished challenge has nothing else to show; fold only a running one.
  const folded = compact && active && !expanded && !confirmStop;
  const args = { learningProfileId, ...date };

  async function act(action: string, run: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(action);
    setError('');
    try {
      await run();
    } catch (cause) {
      play('notification.error');
      setError(cause instanceof ConvexError && typeof cause.data === 'string' ? cause.data : 'That didn’t work. Try again.');
    } finally {
      lock.current = false;
      setBusy(undefined);
    }
  }

  function chooseMood(mood: DailyMood) {
    void act('mood', async () => {
      await respond({ ...args, response: mood });
      createWideEvent('daily_mood_check_in').set('learning_profile.id', learningProfileId)
        .set('daily_mood.action', 'selected').set('daily_mood.value', mood).success().emit();
    });
  }

  // The finale is real-world use, which can happen any day, so it isn't gated on the steps.
  function toggleFinale() {
    const done = !lockIn.finale?.done;
    return act('finale', async () => {
      await setFinaleDone({ ...args, challengeKey: lockIn.challengeKey, done });
      if (done) play('notification.success');
    });
  }

  const status = lockIn.status === 'completed' ? 'Completed'
    : lockIn.status === 'expired' ? 'Time ran out'
      : lockIn.status === 'stopped' ? 'Stopped' : lockInDayLabel(lockIn);
  // Phones keep the kicker on one line; the day count is already in it.
  const deadline = active ? compact ? `ends ${formatLockInDate(lockIn.endsOn)}`
    : `${lockIn.daysLeft === 1 ? 'Last day' : `${lockIn.daysLeft} days left`} · ends ${formatLockInDate(lockIn.endsOn)}`
    : `Ended ${formatLockInDate(lockIn.endsOn)}`;

  return <Card variant="elevated" style={styles.card}>
    <View style={styles.row}>
      <Label variant="caption" color={active ? colors.accent : lockIn.status === 'completed' ? colors.success : colors.muted}
        style={styles.kicker}>{active ? 'Challenge' : 'Challenge result'} · {status}</Label>
      <Label variant="caption" style={styles.deadline}>{deadline}</Label>
    </View>
    <View style={styles.copy}>
      <Label variant="heading">{lockIn.title}</Label>
      {!folded && <Label variant="muted">{lockIn.outcome}</Label>}
    </View>

    {folded ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: false }}
      accessibilityLabel={`Step ${lockIn.metCount + 1} of ${lockIn.steps.length}${current ? `: ${current.title}` : ''}. Show details`}
      onPress={() => setExpanded(true)} style={styles.summaryRow}>
      <View style={styles.track}>
        {lockIn.steps.map(step => <View key={step.stepKey} style={[styles.segment,
          { backgroundColor: step.met ? colors.success : step.current ? colors.accent : colors.border }]} />)}
      </View>
      <View style={styles.row}>
        <Label numberOfLines={1} style={[styles.stepTitle, styles.strong]}>{current ? current.title : `${lockIn.metCount} of ${lockIn.steps.length} steps met`}</Label>
        <Label variant="caption" color={colors.accent} style={styles.strong}>Details</Label>
        <ChevronDown size={16} color={colors.accent} aria-hidden />
      </View>
    </Pressable> : <View accessibilityRole="list" accessibilityLabel={`${lockIn.metCount} of ${lockIn.steps.length} steps met`} style={styles.steps}>
      {lockIn.steps.map(step => {
        const Marker = step.met ? Check : step.finalTest ? Flag : step.current ? CircleDot : Circle;
        const ink = step.met ? colors.success : step.current ? colors.accent : colors.muted;
        return <View key={step.stepKey} accessibilityLabel={`${step.title}${step.finalTest && step.kind !== 'exam' ? ', final test' : ''}. ${
          step.met ? 'Met' : step.current ? 'Current step' : 'Not yet'}`} style={styles.step}>
          <Marker size={15} color={ink} />
          <Label numberOfLines={1} color={step.current ? colors.text : step.met ? colors.muted : colors.muted}
            style={[styles.stepTitle, step.current && styles.strong]}>
            {step.finalTest && step.kind !== 'exam' ? `Final test: ${step.title}` : step.title}
          </Label>
        </View>;
      })}
    </View>}

    {!folded && lockIn.finale && (active || lockIn.status === 'completed') && <View style={[styles.panel, styles.finale, { borderColor: colors.border }]}>
      <View style={styles.row}>
        {lockIn.finale.done ? <CircleCheckBig size={16} color={colors.success} /> : <MapPin size={16} color={colors.accent} />}
        <Label variant="caption" style={[styles.kicker, styles.fill]} color={lockIn.finale.done ? colors.success : colors.accent}>
          {lockIn.finale.done ? 'Done for real' : `For real · by ${formatLockInDate(lockIn.endsOn)}`}
        </Label>
      </View>
      {lockIn.finale.done ? <View style={styles.doneRow}>
        <Label style={[styles.strong, styles.fill]}>{lockIn.finale.title}</Label>
        <Button label={busy === 'finale' ? 'Saving…' : 'Undo'} variant="ghost" style={styles.undo} disabled={!!busy}
          onPress={() => void toggleFinale()} />
      </View> : <>
        <Label style={styles.strong}>{lockIn.finale.title}</Label>
        <Label variant="caption">{lockIn.finale.detail}</Label>
        <Button label={busy === 'finale' ? 'Saving…' : 'I did it'} variant="secondary" style={styles.finaleButton}
          disabled={!!busy} onPress={() => void toggleFinale()} />
      </>}
    </View>}

    {active && lockIn.needsMood && <View style={[styles.panel, { backgroundColor: colors.accentSurface }]}>
      <Label style={styles.strong}>How’s today?</Label>
      <Label variant="caption">On a low day the block skips Learn. The deadline stays.</Label>
      <View style={styles.moods}>
        {DAILY_MOODS.map(mood => <Pressable key={mood} accessibilityRole="button" disabled={!!busy} onPress={() => chooseMood(mood)}
          style={({ pressed }) => [styles.mood, { borderColor: colors.border, backgroundColor: pressed ? colors.accentSoft : colors.card }]}>
          <Label variant="caption" color={colors.text} style={styles.strong}>{moodLabels[mood]}</Label>
        </Pressable>)}
      </View>
    </View>}

    {/* Today's plan beside this card already lists the block and its minutes; this panel only says what it can't. */}
    {active && (lockIn.today.canKeepGoing || current?.kind === 'exam' || current?.finalTest) && <View style={[styles.panel, { backgroundColor: lockIn.today.canKeepGoing ? colors.successSoft : colors.accentSurface }]}>
      <View style={styles.row}>
        <Timer size={16} color={lockIn.today.canKeepGoing ? colors.onSuccessSoft : colors.accent} />
        <Label style={[styles.strong, styles.fill]} color={lockIn.today.canKeepGoing ? colors.onSuccessSoft : colors.text}>
          {lockIn.today.parts === 0 ? 'Getting today’s block ready…'
            : lockIn.today.canKeepGoing ? 'Today’s block is done'
              : `About ${lockIn.today.minutesLeft} min left today`}
        </Label>
        {lockIn.today.parts > 0 && <Label variant="caption">{lockIn.today.partsDone} of {lockIn.today.parts}</Label>}
      </View>
      {!!current && !lockIn.today.canKeepGoing && <Label variant="caption">
        {current.kind === 'exam' ? 'Today is the exam: talk to L2 in chat, and it decides if you pass.'
          : current.finalTest ? 'Today is the final test: one roleplay, no English.' : `Working on: ${current.title}`}
      </Label>}
      {lockIn.today.canKeepGoing && <>
        <Label variant="caption" color={colors.onSuccessSoft}>
          {current?.kind === 'exam' ? 'Ready? Take the exam with L2 now, or tomorrow.' : 'Want more? Do the block again.'}
        </Label>
        <Button label={busy === 'keep' ? 'Adding…' : current?.kind === 'exam' ? 'Take the exam' : 'Keep going'} variant="secondary" disabled={!!busy}
          onPress={() => void act('keep', () => keepGoing(args))} />
      </>}
    </View>}

    {lockIn.status === 'completed' && <Label>
      {lockIn.steps.at(-1)?.kind === 'exam' ? 'L2 examined you and you passed' : 'You passed the final test'}{lockIn.finale?.done ? ' and did it for real' : ''}. {lockIn.metCount} of {lockIn.steps.length} steps met.
    </Label>}
    {lockIn.status === 'expired' && <Label>{lockIn.metCount} of {lockIn.steps.length} steps met before the deadline.</Label>}

    {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}

    {folded ? null : active ? confirmStop ? <View style={[styles.panel, { backgroundColor: colors.mutedSurface }]}>
      <Label style={styles.strong}>Stop this challenge?</Label>
      <Label variant="caption">Your phrases stay in your Library. Today goes back to your usual plan.</Label>
      <View style={styles.actions}>
        <Button label={busy === 'stop' ? 'Stopping…' : 'Stop challenge'} variant="secondary" disabled={!!busy}
          onPress={() => void act('stop', () => stop({ ...args, challengeKey: lockIn.challengeKey }))} />
        <Button label="Keep going" variant="ghost" disabled={!!busy} onPress={() => setConfirmStop(false)} />
      </View>
    </View> : <View style={styles.actions}>
      {lockIn.canExtend && lockIn.daysLeft <= 2 && <Button label={busy === 'extend' ? 'Extending…' : `Add ${LOCK_IN_EXTENSION_DAYS} days`}
        variant="secondary" disabled={!!busy} onPress={() => void act('extend', () => extend({ ...args, challengeKey: lockIn.challengeKey }))} />}
      {onChooseChallenge && <Button label="Other challenges" variant="ghost" disabled={!!busy} onPress={onChooseChallenge} />}
      <Button label="Stop" variant="ghost" disabled={!!busy} onPress={() => setConfirmStop(true)} />
      {compact && <Button label="Less" variant="ghost" onPress={() => setExpanded(false)} />}
    </View> : <View style={styles.actions}>
      {lockIn.status !== 'completed' && <Button label={busy === 'start' ? 'Starting…' : 'Try again'} disabled={!!busy}
        onPress={() => void act('start', () => start({ ...args, challengeKey: lockIn.challengeKey }))} />}
      <Button label="Choose a challenge" variant={lockIn.status === 'completed' ? 'primary' : 'ghost'} disabled={!!busy}
        onPress={() => onChooseChallenge ? onChooseChallenge() : goToTab('/plan')} />
    </View>}
  </Card>;
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  fill: { flex: 1, minWidth: 0 },
  kicker: { fontFamily: 'Inter-SemiBold', textTransform: 'uppercase', letterSpacing: .6, fontSize: 11 },
  deadline: { marginLeft: 'auto', fontFamily: 'Inter-SemiBold' },
  copy: { gap: 4 },
  strong: { fontFamily: 'Inter-SemiBold' },
  steps: { gap: 6 },
  summaryRow: { gap: space.sm },
  track: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 22 },
  stepTitle: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20 },
  panel: { gap: 6, padding: space.md, borderRadius: radius.md },
  moods: { flexDirection: 'row', gap: 6, marginTop: 4 },
  mood: { flex: 1, minHeight: 36, paddingHorizontal: 4, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignItems: 'center' },
  finale: { borderWidth: StyleSheet.hairlineWidth },
  finaleButton: { alignSelf: 'flex-start', marginTop: 2 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  undo: { minHeight: 32, paddingHorizontal: space.sm, paddingVertical: 4 },
});
