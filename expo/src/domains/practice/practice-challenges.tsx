import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReturnType } from 'convex/server';
import { ArrowRight, CalendarDays, ChevronDown, Clock3, Flag } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { goToTab } from '@/shell/navigation';
import { useL2 } from '@/shell/l2-provider';
import { formatLockInDate, LOCK_IN_EXTENSION_DAYS } from '@shared/challenges/lock_in';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { CHALLENGE_CATEGORIES, type ChallengeCategory } from '@shared/challenges/model';
import { MODE_IDENTITY, modeColors, type ModeIdentity } from '@/theme/modes';
import { MakeChallenge } from './make-challenge';
import { PracticeRow, PracticeRows } from './practice-rows';

const challengesApi = api.domains.learning_plan.challenges_interface;
const PREVIEW = 4;
type Challenge = FunctionReturnType<typeof challengesApi.listChallenges>[number];

export function ChallengeList({ learningProfileId, limit, rows, looking, onLook, onSeeAll, onDone }: {
  learningProfileId: Id<'learningProfiles'>; limit?: number; rows?: boolean; looking?: string;
  onLook?: (challengeKey?: string) => void; onSeeAll?: () => void; onDone?: () => void;
}) {
  const colors = useColors();
  const { profile } = useL2();
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'your language';
  const catalog = useQuery(challengesApi.listChallenges, { learningProfileId });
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
  const filtered = category ? ordered.filter(challenge => challenge.category === category || challenge.status === 'active') : ordered;
  const preview = limit ?? (category || expanded ? undefined : PREVIEW);
  const shown = preview ? filtered.slice(0, preview) : filtered;
  const lookingAt = catalog.find(challenge => challenge.challengeKey === looking);
  if (lookingAt) return <>
    <ChallengeCard challenge={lookingAt} lockedIn={lockedIn} opened learningProfileId={learningProfileId} style={styles.opened}
      onDone={onDone} onBack={() => onLook?.()} />
    <Button label="See all challenges" variant="ghost" onPress={() => onLook?.()} />
  </>;
  return <>
    {!catalog.length && <Label variant="muted">No ready-made challenges for {language} yet. Make one with L2.</Label>}
    {!limit && categories.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filters}
      accessibilityRole="tablist" accessibilityLabel="Challenge categories">
      <FilterChip label="All" selected={!category} onPress={() => setCategory(undefined)} />
      {categories.map(key => <FilterChip key={key} label={CHALLENGE_CATEGORIES[key]} selected={category === key}
        onPress={() => setCategory(current => current === key ? undefined : key)} />)}
    </ScrollView>}
    {rows ? shown.length > 0 && <PracticeRows>{shown.map((challenge, index) => {
      const mode = modeColors(CATEGORY_IDENTITY[challenge.category], colors.dark);
      const state = challenge.status === 'active' ? `On now · ${challenge.metCount} of ${challenge.stepCount} steps`
        : challenge.status === 'completed' ? 'Completed' : `${CHALLENGE_CATEGORIES[challenge.category]} · ${challenge.dailyMinutes} min a day`;
      return <PracticeRow key={challenge.challengeKey} first={index === 0} mode={mode} title={challenge.title} detail={state}
        progress={challenge.status === 'active' ? challenge.metCount / challenge.stepCount : undefined}
        token={<View style={styles.days}><Label color={mode.ink} style={styles.dayCount}>{challenge.days}</Label>
          <Label color={mode.ink} style={styles.dayWord}>days</Label></View>}
        onPress={() => onLook?.(challenge.challengeKey)} />;
    })}</PracticeRows> : shown.map(challenge => <ChallengeCard key={challenge.challengeKey} challenge={challenge} lockedIn={lockedIn}
      learningProfileId={learningProfileId} style={cardStyle} onDone={onDone} />)}
    {!limit && preview && filtered.length > preview && <Pressable accessibilityRole="button" onPress={() => setExpanded(true)}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.seeAll, {
        borderColor: colors.border, backgroundColor: pressed || hovered ? colors.mutedSurface : 'transparent',
      }]}>
      <Label style={styles.seeAllLabel}>Show all {filtered.length} challenges</Label>
      <ChevronDown size={16} color={colors.muted} />
    </Pressable>}
    {limit ? !rows && catalog.length > limit && onSeeAll && <Pressable accessibilityRole="button" onPress={onSeeAll}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.seeAll, {
        borderColor: colors.border, backgroundColor: pressed || hovered ? colors.mutedSurface : 'transparent',
      }]}>
      <Label style={styles.seeAllLabel}>Browse all {catalog.length} challenges</Label>
      <ArrowRight size={16} color={colors.muted} />
    </Pressable> : <MakeChallenge learningProfileId={learningProfileId} language={language} lockedIn={lockedIn} />}
  </>;
}

const CATEGORY_IDENTITY: Record<ChallengeCategory, ModeIdentity> = {
  roleplay: MODE_IDENTITY.roleplay, grammar: MODE_IDENTITY.guided_learning, describe: MODE_IDENTITY.scene_description,
  speaking: MODE_IDENTITY.zone, words: MODE_IDENTITY.life, reading: MODE_IDENTITY.reading_lab,
};

function ChallengePath({ challenge }: { challenge: Challenge }) {
  const colors = useColors();
  const mode = modeColors(CATEGORY_IDENTITY[challenge.category], colors.dark);
  return <View accessible accessibilityLabel={`${challenge.days} days, about ${challenge.dailyMinutes} minutes a day, then ${
    challenge.endsWithExam ? 'an exam with L2' : 'a final test'}`} style={[styles.path, { backgroundColor: mode.surface }]}>
    <View style={styles.pathDays}>
      {Array.from({ length: challenge.days }, (_, index) => <View key={index} style={[styles.pathDay, { backgroundColor: mode.ink + '47' }]} />)}
      <View style={[styles.pathEnd, { backgroundColor: mode.ink }]}><Flag size={15} color={mode.onInk} /></View>
    </View>
    <View style={styles.pathWords}>
      <Label color={mode.ink} style={styles.strong}>{challenge.days} days · {challenge.dailyMinutes} min a day</Label>
      <Label variant="caption" color={mode.ink}>{challenge.endsWithExam ? 'Exam with L2' : 'Final test'}</Label>
    </View>
  </View>;
}

function ChallengeCard({ challenge, lockedIn, opened, learningProfileId, style, onDone, onBack }: {
  challenge: Challenge;
  opened?: boolean;
  onBack?: () => void;
  lockedIn: boolean;
  learningProfileId: Id<'learningProfiles'>;
  style: StyleProp<ViewStyle>;
  onDone?: () => void;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const start = useMutation(challengesApi.start);
  const remove = useMutation(challengesApi.removeCustom);
  const [confirming, setConfirming] = useState<'start' | 'remove' | undefined>(opened ? 'start' : undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const active = challenge.status === 'active';
  const endsOn = challenge.endsOnIfStartedToday;

  async function lockIn() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await start({ learningProfileId, challengeKey: challenge.challengeKey });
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
    {opened ? <ChallengePath challenge={challenge} /> : <View style={styles.facts}>
      <Fact Icon={CalendarDays} label={`${challenge.days} days`} />
      <Fact Icon={Clock3} label={`about ${challenge.dailyMinutes} min a day`} />
      <Fact Icon={Flag} label={challenge.endsWithExam ? 'exam with L2' : 'final test'} />
    </View>}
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
        <Button label="Not now" variant="ghost" disabled={busy} onPress={() => opened ? onBack?.() : setConfirming(undefined)} />
        {opened && challenge.custom && <Button label="Remove" variant="ghost" disabled={busy} onPress={() => setConfirming('remove')} />}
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
  footerText: { flexGrow: 1, flexShrink: 1, flexBasis: 220 },
  strong: { fontFamily: 'Inter-SemiBold' },
  opened: { borderWidth: 0, backgroundColor: 'transparent', padding: 0, gap: 16 },
  days: { alignItems: 'center' },
  dayCount: { fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 22, letterSpacing: -.5 },
  dayWord: { fontFamily: 'Inter-SemiBold', fontSize: 10, lineHeight: 12 },
  path: { gap: 12, padding: 16, borderRadius: 18 },
  pathDays: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pathDay: { flex: 1, height: 8, borderRadius: 4 },
  pathEnd: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pathWords: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  confirm: { gap: 8, padding: 14, borderRadius: 14 },
  pill: { borderRadius: 999, minHeight: 36, paddingHorizontal: 14, paddingVertical: 6 },
  filterScroll: { marginHorizontal: -16 },
  filters: { gap: 8, paddingVertical: 2, paddingHorizontal: 16 },
  chip: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, borderWidth: 1 },
  chipLabel: { fontFamily: 'Inter-SemiBold' },
});
