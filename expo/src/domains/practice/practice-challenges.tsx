import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReturnType } from 'convex/server';
import { ArrowRight, CalendarDays, ChevronDown, Clock3, Flag } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, Label, useColors } from '@/components/ui';
import { useLearningDate } from '@/domains/learning-plan/use-learning-clock';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { goToTab } from '@/shell/navigation';
import { useL2 } from '@/shell/l2-provider';
import { formatLockInDate, LOCK_IN_EXTENSION_DAYS, lockInEndsOn } from '@backend/domains/learning_plan/challenges/lock_in';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { CHALLENGE_CATEGORIES, type ChallengeCategory } from '@backend/domains/learning_plan/challenges/model';
import { MakeChallenge } from './make-challenge';

const challengesApi = api.domains.learning_plan.challenges_interface;
const PREVIEW = 4;
type Challenge = FunctionReturnType<typeof challengesApi.listChallenges>[number];

/**
 * The Challenges a learner can start, then making one with L2; the running one
 * comes first. With `limit` it is a short preview that opens the full,
 * filterable list (`onSeeAll`). `onDone` closes that list once a Challenge starts.
 */
export function ChallengeList({ learningProfileId, limit, onSeeAll, onDone }: {
  learningProfileId: Id<'learningProfiles'>; limit?: number; onSeeAll?: () => void; onDone?: () => void;
}) {
  const colors = useColors();
  const date = useLearningDate();
  const { profile } = useL2();
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'your language';
  const catalog = useQuery(challengesApi.listChallenges, { learningProfileId, ...date });
  const [category, setCategory] = useState<ChallengeCategory>();
  const [expanded, setExpanded] = useState(false);
  const cardStyle = [styles.card, {
    borderColor: colors.dark ? colors.border : colors.border + '99',
    boxShadow: colors.dark ? '0 4px 20px #00000033' : '0 4px 20px #1118270a',
  }];
  if (!catalog) return <Label variant="muted">Loading challenges…</Label>;
  const lockedIn = catalog.some(challenge => challenge.status === 'active');
  const ordered = [...catalog].sort((left, right) => Number(right.status === 'active') - Number(left.status === 'active'));
  const categories = (Object.keys(CHALLENGE_CATEGORIES) as ChallengeCategory[])
    .filter(key => catalog.some(challenge => challenge.category === key));
  // The running Challenge stays in view whatever the filter.
  const filtered = category ? ordered.filter(challenge => challenge.category === category || challenge.status === 'active') : ordered;
  // Practice opens on a few so free practice stays in reach; a category or "Show all" lists the rest.
  const preview = limit ?? (category || expanded ? undefined : PREVIEW);
  const shown = preview ? filtered.slice(0, preview) : filtered;
  return <>
    {!catalog.length && <Label variant="muted">No ready-made challenges for {language} yet. Make one with L2.</Label>}
    {!limit && categories.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filters}
      accessibilityRole="tablist" accessibilityLabel="Challenge categories">
      <FilterChip label="All" selected={!category} onPress={() => setCategory(undefined)} />
      {categories.map(key => <FilterChip key={key} label={CHALLENGE_CATEGORIES[key]} selected={category === key}
        onPress={() => setCategory(current => current === key ? undefined : key)} />)}
    </ScrollView>}
    {shown.map(challenge => <ChallengeCard key={challenge.challengeKey} challenge={challenge} lockedIn={lockedIn}
      learningProfileId={learningProfileId} style={cardStyle} onDone={onDone} />)}
    {!limit && preview && filtered.length > preview && <Pressable accessibilityRole="button" onPress={() => setExpanded(true)}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.seeAll, {
        borderColor: colors.border, backgroundColor: pressed || hovered ? colors.mutedSurface : 'transparent',
      }]}>
      <Label style={styles.seeAllLabel}>Show all {filtered.length} challenges</Label>
      <ChevronDown size={16} color={colors.muted} />
    </Pressable>}
    {limit ? catalog.length > limit && onSeeAll && <Pressable accessibilityRole="button" onPress={onSeeAll}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.seeAll, {
        borderColor: colors.border, backgroundColor: pressed || hovered ? colors.mutedSurface : 'transparent',
      }]}>
      <Label style={styles.seeAllLabel}>Browse all {catalog.length} challenges</Label>
      <ArrowRight size={16} color={colors.muted} />
    </Pressable> : <MakeChallenge learningProfileId={learningProfileId} language={language} lockedIn={lockedIn} />}
  </>;
}

function ChallengeCard({ challenge, lockedIn, learningProfileId, style, onDone }: {
  challenge: Challenge;
  lockedIn: boolean;
  learningProfileId: Id<'learningProfiles'>;
  style: StyleProp<ViewStyle>;
  onDone?: () => void;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const date = useLearningDate();
  const start = useMutation(challengesApi.start);
  const remove = useMutation(challengesApi.removeCustom);
  const [confirming, setConfirming] = useState<'start' | 'remove'>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const active = challenge.status === 'active';
  const endsOn = lockInEndsOn(date.localDate, challenge.days);

  async function lockIn() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await start({ learningProfileId, ...date, challengeKey: challenge.challengeKey });
      play('notification.success');
      if (onDone) onDone();
      else goToTab('/plan');
    } catch (cause) {
      play('notification.error');
      setError(cause instanceof ConvexError && typeof cause.data === 'string' ? cause.data : 'Couldn’t start this challenge. Try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function removeChallenge() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await remove({ learningProfileId, challengeKey: challenge.challengeKey });
    } catch {
      play('notification.error');
      setError('Couldn’t remove this challenge. Try again.');
      setConfirming(undefined);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const result = challenge.status === 'completed' ? 'Completed'
    : challenge.status === 'expired' ? `Time ran out · ${challenge.metCount} of ${challenge.stepCount} steps`
      : challenge.status === 'stopped' ? `Stopped · ${challenge.metCount} of ${challenge.stepCount} steps` : null;

  return <Card style={style}>
    <View style={styles.copy}>
      <Label variant="caption" color={active ? colors.accent : colors.muted} style={styles.kicker}>
        {[active && 'Current challenge', CHALLENGE_CATEGORIES[challenge.category], challenge.level, challenge.custom && 'Made with L2']
          .filter(Boolean).join(' · ')}
      </Label>
      <Label variant="heading" style={styles.title}>{challenge.title}</Label>
      <Label variant="muted">{challenge.outcome}</Label>
    </View>
    <View style={styles.facts}>
      <Fact Icon={CalendarDays} label={`${challenge.days} days`} />
      <Fact Icon={Clock3} label={`about ${challenge.dailyMinutes} min a day`} />
      <Fact Icon={Flag} label={challenge.endsWithExam ? 'exam with L2' : 'final test'} />
    </View>
    {/* Until a confirmation opens, the finale and result sit beside the action instead of on rows of their own. */}
    {challenge.finale && (active || confirming) && <Label variant="caption">For real: {challenge.finale}</Label>}
    {result && !active && confirming && <Label variant="caption" color={challenge.status === 'completed' ? colors.success : colors.muted}>{result}</Label>}
    {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
    {active ? <View style={styles.footer}>
      <Label variant="caption" style={styles.footerText}>
        {challenge.metCount} of {challenge.stepCount} steps{challenge.endsOn ? ` · ends ${formatLockInDate(challenge.endsOn)}` : ''}
      </Label>
      <Button label="Open today’s block" variant="secondary" style={styles.pill} onPress={() => onDone ? onDone() : goToTab('/plan')} />
    </View> : confirming === 'remove' ? <View style={[styles.confirm, { backgroundColor: colors.mutedSurface }]}>
      <Label style={styles.strong}>Remove this challenge?</Label>
      <Label variant="caption">
        {challenge.status === 'available' ? 'It hasn’t started, so it’s deleted.' : 'It leaves your list. Your results and phrases stay.'}
      </Label>
      <View style={styles.footer}>
        <Button label={busy ? 'Removing…' : 'Remove'} variant="secondary" disabled={busy} onPress={() => { void removeChallenge(); }} />
        <Button label="Keep it" variant="ghost" disabled={busy} onPress={() => setConfirming(undefined)} />
      </View>
    </View> : confirming === 'start' ? <View style={[styles.confirm, { backgroundColor: colors.accentSurface }]}>
      <Label style={styles.strong}>Start this challenge? It runs until {formatLockInDate(endsOn)}.</Label>
      <Label variant="caption">
        Each day’s plan becomes this challenge’s block, about {challenge.dailyMinutes} minutes. {challenge.endsWithExam
          ? `Then L2 examines you in chat; pass by ${formatLockInDate(endsOn)}.` : `The final test is due by ${formatLockInDate(endsOn)}.`}
        {lockedIn ? ' Your current challenge stops.' : ''} You can add {LOCK_IN_EXTENSION_DAYS} days once if you need them.
      </Label>
      <View style={styles.footer}>
        <Button label={busy ? 'Starting…' : 'Start'} disabled={busy} onPress={() => { void lockIn(); }} />
        <Button label="Not now" variant="ghost" disabled={busy} onPress={() => setConfirming(undefined)} />
      </View>
    </View> : <View style={styles.footer}>
      <View style={styles.footerText}>
        {challenge.finale && <Label variant="caption">For real: {challenge.finale}</Label>}
        {result && <Label variant="caption" color={challenge.status === 'completed' ? colors.success : colors.muted}>{result}</Label>}
      </View>
      {challenge.custom ? <Button label="Remove" variant="ghost" style={styles.pill} disabled={busy}
        onPress={() => setConfirming('remove')} /> : null}
      <Button label={challenge.status === 'available' ? 'Start' : 'Start again'} variant="secondary" style={styles.pill}
        onPress={() => { play('interaction.toggle'); setConfirming('start'); }} />
    </View>}
  </Card>;
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  const play = useInteractionSound();
  return <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected }}
    onPress={() => { play('interaction.toggle'); onPress(); }}
    style={({ pressed }) => [styles.chip, {
      backgroundColor: selected ? colors.accentSoft : colors.card,
      borderColor: selected ? colors.accent : colors.border,
      opacity: pressed ? 0.78 : 1,
    }]}>
    <Label variant="caption" color={selected ? colors.accent : colors.text} style={styles.chipLabel}>{label}</Label>
  </Pressable>;
}

function Fact({ Icon, label }: { Icon: typeof Clock3; label: string }) {
  const colors = useColors();
  return <View style={styles.fact}>
    <Icon size={13} color={colors.muted} />
    <Label variant="caption">{label}</Label>
  </View>;
}

const styles = StyleSheet.create({
  seeAll: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    paddingHorizontal: 16, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, cursor: 'pointer' } as ViewStyle,
  seeAllLabel: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 16, gap: 10 },
  copy: { gap: 4 },
  kicker: { fontFamily: 'Inter-SemiBold', textTransform: 'uppercase', letterSpacing: .6, fontSize: 11 },
  title: { fontSize: 16, lineHeight: 22 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  // Wraps the button below it rather than squeezing the date onto two lines.
  footerText: { flexGrow: 1, flexShrink: 1, flexBasis: 220 },
  strong: { fontFamily: 'Inter-SemiBold' },
  confirm: { gap: 8, padding: 14, borderRadius: 14 },
  pill: { borderRadius: 999, minHeight: 36, paddingHorizontal: 14, paddingVertical: 6 },
  // The chips scroll to the screen edge instead of stopping at the gutter.
  filterScroll: { marginHorizontal: -16 },
  filters: { gap: 8, paddingVertical: 2, paddingHorizontal: 16 },
  chip: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, borderWidth: 1 },
  chipLabel: { fontFamily: 'Inter-SemiBold' },
});
