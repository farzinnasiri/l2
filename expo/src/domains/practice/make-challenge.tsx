import { useAction, useMutation } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReturnType } from 'convex/server';
import { CalendarDays, Clock3, Flag, MapPin, Sparkles } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Segmented } from '@/components/segmented';
import { Button, Card, Field, Label, useColors } from '@/components/ui';
import { localDateContext } from '@/platform/local-date';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { goToTab } from '@/shell/navigation';
import { formatLockInDate, lockInEndsOn } from '@backend/domains/learning_plan/challenges/lock_in';
import { madeChallengeDailyMinutes, type MadeChallengeDepth } from '@backend/domains/learning_plan/challenges/make_challenge';
import { isFinalStep } from '@backend/domains/learning_plan/challenges/model';

const builderApi = api.domains.learning_plan.challenge_builder_actions_interface;
const challengesApi = api.domains.learning_plan.challenges_interface;
type Draft = FunctionReturnType<typeof builderApi.make>;

const DAY_OPTIONS = [
  { value: '5', label: '5 days' },
  { value: '7', label: '7 days' },
  { value: '10', label: '10 days' },
  { value: '14', label: '14 days' },
] as const;
const DEPTH_OPTIONS = [
  { value: 'short', label: `${madeChallengeDailyMinutes('short')} min a day` },
  { value: 'full', label: `${madeChallengeDailyMinutes('full')} min a day` },
] as const;

/**
 * Make a Challenge with L2: say what you want to be able to do, pick how long
 * and how much a day, and L2 writes the lock-in. Nothing starts until you lock in.
 */
export function MakeChallenge({ learningProfileId, language, lockedIn }: {
  learningProfileId: Id<'learningProfiles'>;
  language: string;
  lockedIn: boolean;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const make = useAction(builderApi.make);
  const start = useMutation(challengesApi.start);
  const remove = useMutation(challengesApi.removeCustom);
  const [open, setOpen] = useState(false);
  const [goal, setGoal] = useState('');
  const [days, setDays] = useState<(typeof DAY_OPTIONS)[number]['value']>('7');
  const [depth, setDepth] = useState<MadeChallengeDepth>('full');
  const [draft, setDraft] = useState<Draft>();
  const [busy, setBusy] = useState<'write' | 'start' | 'discard'>();
  const [error, setError] = useState('');
  const pending = useRef(false);

  async function run(kind: 'write' | 'start' | 'discard', task: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(kind);
    setError('');
    try {
      await task();
    } catch (cause) {
      play('notification.error');
      setError(cause instanceof ConvexError && typeof cause.data === 'string' ? cause.data : 'That didn’t work. Try again.');
    } finally {
      pending.current = false;
      setBusy(undefined);
    }
  }

  const write = () => run('write', async () => {
    const made = await make({ learningProfileId, goal: goal.trim(), days: Number(days), depth });
    play('notification.success');
    setDraft(made);
  });
  const lockIn = (made: Draft) => run('start', async () => {
    await start({ learningProfileId, challengeKey: made.challengeKey });
    play('notification.success');
    setDraft(undefined);
    setGoal('');
    setOpen(false);
    goToTab('/plan');
  });
  const discard = (made: Draft) => run('discard', async () => {
    await remove({ learningProfileId, challengeKey: made.challengeKey });
    setDraft(undefined);
  });

  if (!open) {
    return <Card style={[styles.card, { borderColor: colors.border }]}>
      <View style={styles.row}>
        <Sparkles size={18} color={colors.accent} />
        <Label variant="heading" style={[styles.title, styles.fill]}>Make your own with L2</Label>
      </View>
      <Label variant="muted">Tell L2 what you want to be able to do in {language}, and by when. It writes the steps, phrases and final test.</Label>
      <Button label="Make a challenge" variant="secondary" style={styles.pill} onPress={() => { play('interaction.toggle'); setOpen(true); }} />
    </Card>;
  }

  if (draft) {
    // A preview on the device clock; the server sets the real end date when it starts.
    const endsOn = lockInEndsOn(localDateContext().localDate, draft.days);
    const steps = [...draft.steps].sort((left, right) => left.order - right.order);
    return <Card variant="elevated" style={styles.card}>
      <Label variant="caption" color={colors.accent} style={styles.kicker}>Made with L2 · not started</Label>
      <View style={styles.copy}>
        <Label variant="heading" style={styles.title}>{draft.title}</Label>
        <Label variant="muted">{draft.outcome}</Label>
      </View>
      <View style={styles.facts}>
        <Fact Icon={CalendarDays} label={`${draft.days} days · ends ${formatLockInDate(endsOn)}`} />
        <Fact Icon={Clock3} label={`about ${draft.dailyMinutes} min a day`} />
      </View>
      <View accessibilityRole="list" style={styles.steps}>
        {steps.map(step => <View key={step.stepKey} style={styles.step}>
          {isFinalStep(step) ? <Flag size={14} color={colors.accent} />
            : <Label variant="caption" style={styles.number}>{step.order}</Label>}
          <Label style={styles.fill} numberOfLines={2}>{isFinalStep(step) ? `Final test: ${step.title}` : step.title}</Label>
        </View>)}
        {draft.finale && <View style={styles.step}>
          <MapPin size={14} color={colors.accent} />
          <Label style={styles.fill} numberOfLines={2}>For real: {draft.finale.title}</Label>
        </View>}
      </View>
      {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
      <Label variant="caption">
        Each day’s plan becomes this challenge’s block until {formatLockInDate(endsOn)}.{lockedIn ? ' Your current challenge stops.' : ''}
      </Label>
      <View style={styles.actions}>
        <Button label={busy === 'start' ? 'Starting…' : `Start · runs until ${formatLockInDate(endsOn)}`} disabled={!!busy}
          onPress={() => void lockIn(draft)} />
        <Button label={busy === 'discard' ? 'Removing…' : 'Try another goal'} variant="ghost" disabled={!!busy}
          onPress={() => void discard(draft)} />
      </View>
    </Card>;
  }

  return <Card variant="elevated" style={styles.card}>
    <View style={styles.row}>
      <Sparkles size={18} color={colors.accent} />
      <Label variant="heading" style={[styles.title, styles.fill]}>Make your own with L2</Label>
    </View>
    <Field label={`What do you want to be able to do in ${language}?`} value={goal} onChangeText={setGoal} multiline maxLength={600}
      placeholder="Get through a job interview in Milan on the 20th" editable={!busy} style={styles.goal} />
    <View style={styles.choice}>
      <Label variant="caption">How long</Label>
      <Segmented label="How long" options={DAY_OPTIONS} value={days} onChange={setDays} />
    </View>
    <View style={styles.choice}>
      <Label variant="caption">Each day</Label>
      <Segmented label="Each day" options={DEPTH_OPTIONS} value={depth} onChange={setDepth} />
      <Label variant="caption" color={colors.muted}>
        {depth === 'full' ? 'Phrases, a short lesson and a roleplay.' : 'Phrases and a roleplay.'}
      </Label>
    </View>
    {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
    <View style={styles.actions}>
      <Button label={busy === 'write' ? 'L2 is writing it…' : 'Write my challenge'} disabled={!!busy || goal.trim().length < 8}
        onPress={() => void write()} />
      <Button label="Not now" variant="ghost" disabled={!!busy} onPress={() => setOpen(false)} />
    </View>
  </Card>;
}

function Fact({ Icon, label }: { Icon: typeof Clock3; label: string }) {
  const colors = useColors();
  return <View style={styles.fact}>
    <Icon size={13} color={colors.muted} />
    <Label variant="caption">{label}</Label>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, padding: 20, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fill: { flex: 1, minWidth: 0 },
  copy: { gap: 4 },
  kicker: { fontFamily: 'Inter-SemiBold', textTransform: 'uppercase', letterSpacing: .6, fontSize: 11 },
  title: { fontSize: 16, lineHeight: 22 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  steps: { gap: 8 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  number: { width: 14, textAlign: 'center', fontFamily: 'Inter-SemiBold' },
  goal: { minHeight: 72, textAlignVertical: 'top' },
  choice: { gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  pill: { alignSelf: 'flex-start', borderRadius: 999, minHeight: 36, paddingHorizontal: 14, paddingVertical: 6 },
});
