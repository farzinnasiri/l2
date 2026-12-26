import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReturnType } from 'convex/server';
import { useIsFocused, useRouter } from 'expo-router';
import { Check, ChevronDown, ChevronRight, Headphones, LoaderCircle, LockKeyhole, RotateCcw, Sparkles } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { localValue } from '@/platform/storage/local-value';
import { formatExposureDuration } from '@shared/learning-plan/exposure';
import { createWideEvent } from '@shared/observability/wide-events';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { type LearningOverview } from './learning-progress';
import { goToTab } from '@/shell/navigation';
import { ProgressRing } from '@/components/progress-ring';
import { ACTIVITY_ICONS, activityIdentity, modeColors } from '@/theme/modes';
import { radius, space } from '@/theme/tokens';
import { enter } from '@/theme/motion';
import { haptic } from '@/platform/haptics';

const planApi = api.domains.learning_plan.interface;
type DayPlan = NonNullable<LearningOverview['plan']>;
type Activity = DayPlan['activities'][number];
type CompletionSnapshot = { planId: string; ids: string[]; dayComplete: boolean };
const lastSeenPlan = new Map<Id<'learningProfiles'>, CompletionSnapshot>();
export const activityIcons = ACTIVITY_ICONS;

type Availability = FunctionReturnType<typeof api.domains.coach_access.availability_interface.getStatus> | undefined;

export function activityLocked(item: Activity, availability: Availability) {
  return item.availability === 'coach_window' && availability === undefined;
}

export function nextPlannedActivity(plan: LearningOverview['plan'], availability: Availability) {
  if (!plan || plan.needsPublish) return undefined;
  const activities = plan.activities;
  return [...activities.filter(item => item.lockIn), ...activities.filter(item => !item.lockIn && item.availability === 'anytime'),
    ...activities.filter(item => !item.lockIn && item.availability === 'coach_window')]
    .find(item => (item.status === 'pending' || item.status === 'in_progress') && !activityLocked(item, availability));
}

export function openActivity(router: ReturnType<typeof useRouter>, activity: Activity) {
  const params = { activity: activity.id };
  const pathname = activity.launchKind === 'reading' ? '/feed'
    : activity.launchKind === 'practice' ? '/practice'
      : activity.launchKind === 'capture' ? '/library' : Platform.OS === 'web' ? '/home' : '/chat';
  if (pathname === '/practice' || pathname === '/chat') router.push({ pathname, params });
  else goToTab({ pathname, params });
}


export function useEnsureToday(learningProfileId: Id<'learningProfiles'>, plan: LearningOverview['plan'], localDate: string | undefined) {
  const ensureToday = useMutation(planApi.ensureToday);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const prepared = useRef<string | null>(null);
  const shouldEnsure = !plan || plan.needsPublish;
  useEffect(() => {
    if (localDate === undefined || !shouldEnsure) return;
    const key = `${learningProfileId}:${localDate}:${attempt}`;
    if (prepared.current === key) return;
    prepared.current = key;
    void ensureToday({ learningProfileId }).catch(() => {
      if (prepared.current === key) setFailed(true);
    });
  }, [attempt, ensureToday, learningProfileId, localDate, shouldEnsure]);
  return { shouldEnsure, failed, retry: () => { setFailed(false); setAttempt(value => value + 1); } };
}

export function TodayActivities({ learningProfileId, overview, presentation = 'island', onNavigate, onAddTime, addTimeRef, hero = true, quietLead }: {
  learningProfileId: Id<'learningProfiles'>;
  overview: LearningOverview;
  presentation?: 'island' | 'page';
  onNavigate?: (action: () => void) => void;
  onAddTime?: () => void;
  addTimeRef?: Ref<ComponentRef<typeof View>>;
  hero?: boolean;
  quietLead?: boolean;
}) {
  const router = useRouter();
  const focused = useIsFocused();
  const p = useColors();
  const { profile } = useL2();
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'the language';
  const { plan } = overview;
  const swapActivity = useMutation(planApi.swapActivity);
  const addMore = useMutation(planApi.addMore);
  const availability = useQuery(api.domains.coach_access.availability_interface.getStatus, { learningProfileId });

  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string>();
  const [showAllCompleted, setShowAllCompleted] = useState(false);
  const operation = useRef(false);
  const play = useInteractionSound();
  const reducedMotion = useReducedMotion();
  const [celebration, setCelebration] = useState<{ ids: string[]; finishesDay: boolean }>();
  const [dayComplete, setDayComplete] = useState(false);
  const { shouldEnsure, failed: preparationFailed, retry: retryPreparation } = useEnsureToday(learningProfileId, plan, overview.localDate);

  useEffect(() => {
    if (!focused || !plan || plan.needsPublish) return;
    const ids = plan.activities.filter(item => item.status === 'completed').map(item => item.id);
    const snapshot = { planId: plan.id, ids, dayComplete: plan.totalCount > 0 && plan.completedCount >= plan.totalCount };
    const key = `l2:today-completion:${learningProfileId}`;
    let previous = lastSeenPlan.get(learningProfileId);
    try {
      const stored = localValue.get(key);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && Array.isArray(parsed.ids)) previous = parsed;
      }
      localValue.set(key, JSON.stringify(snapshot));
    } catch {}
    lastSeenPlan.set(learningProfileId, snapshot);
    if (previous?.planId !== plan.id) return;
    const completed = new Set(previous.ids);
    const fresh = ids.filter(id => !completed.has(id));
    if (!fresh.length) return;
    setDayComplete(false);
    setCelebration({ ids: fresh, finishesDay: snapshot.dayComplete && !previous.dayComplete });
  }, [focused, learningProfileId, plan]);

  const announce = useEffectEvent((kind: 'activity' | 'day', count: number) => {
    play(kind === 'activity' ? 'notification.success' : 'hero.complete');
    haptic('success');
    createWideEvent('learning_plan_completion_celebration').set('completion_celebration.kind', kind)
      .set('completion_celebration.variant', kind === 'activity' ? 'row_ink' : 'day_confirmation')
      .set('completion_celebration.completed_activity_count', count).success().emit();
  });
  useEffect(() => {
    if (!focused || !celebration) return;
    announce('activity', celebration.ids.length);
    const timer = setTimeout(() => {
      setCelebration(undefined);
      setDayComplete(celebration.finishesDay);
      if (celebration.finishesDay) announce('day', celebration.ids.length);
    }, 1_050);
    return () => clearTimeout(timer);
  }, [celebration, focused]);
  useEffect(() => {
    if (!dayComplete) return;
    const timer = setTimeout(() => setDayComplete(false), 2_650);
    return () => clearTimeout(timer);
  }, [dayComplete]);

  function navigate(action: () => void) {
    if (onNavigate) onNavigate(action);
    else action();
  }

  async function act(id: string, action: () => Promise<unknown>) {
    if (operation.current) return;
    operation.current = true;
    setBusyId(id);
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof ConvexError && typeof cause.data === 'string'
        ? cause.data : 'Couldn’t update this activity. Try again.');
    } finally {
      operation.current = false;
      setBusyId(undefined);
    }
  }

  function open(activity: Activity) {
    haptic('light');
    navigate(() => openActivity(router, activity));
  }

  const addTime = onAddTime ?? (() => navigate(() => goToTab({
    pathname: '/plan', params: { view: 'activity', planProfile: learningProfileId },
  })));
  const activities = plan?.activities ?? [];
  const locked = (item: Activity) => activityLocked(item, availability);
  const nextActivity = nextPlannedActivity(plan, availability);
  const lead = hero ? nextActivity : undefined;
  const block = activities.filter(item => item.lockIn && item.id !== lead?.id);
  const rest = activities.filter(item => !item.lockIn && item.id !== lead?.id);
  const groups = [
    { id: 'lock_in', label: 'Your challenge', activities: block },
    { id: 'today', label: lead ? 'Also today' : 'Today’s plan', activities: [
      ...rest.filter(item => item.status !== 'completed' && item.status !== 'replaced'),
      ...rest.filter(item => item.status === 'completed' || item.status === 'replaced'),
    ] },
  ];
  const completedGroups = groupCompleted(plan?.alsoCompleted ?? []);
  const visibleCompleted = showAllCompleted ? completedGroups : completedGroups.slice(0, 3);

  const exposure = overview.outsideL2;
  const exposureCopy = exposure.completed ? `${formatExposureDuration(exposure.durationMinutes)} · today is covered`
    : exposure.durationMinutes > 0 ? `${formatExposureDuration(exposure.durationMinutes)} so far`
      : exposure.suggestedMinutes > 0 ? `About ${formatExposureDuration(exposure.suggestedMinutes)} today` : 'Add time today';
  const exposureRow = <View ref={addTimeRef} style={styles.row}>
    <ProgressRing progress={exposure.progress}>
      <Headphones size={14} color={exposure.progress > 0 ? p.accent : p.muted} />
    </ProgressRing>
    <View style={styles.copy}>
      <Label style={styles.title} numberOfLines={1}>Time with {language}</Label>
      <Label variant="caption" numberOfLines={1}>{exposureCopy}</Label>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Log time with ${language}. ${exposureCopy}`} hitSlop={8}
      onPress={() => { haptic('light'); addTime(); }}
      style={({ pressed }) => [styles.pill, { backgroundColor: pressed ? p.accentSurfaceStrong : p.accentSoft }]}>
      <Label color={p.onAccentSoft} style={styles.pillLabel}>Log</Label>
    </Pressable>
  </View>;

  const row = (activity: Activity) => {
    const completed = activity.status === 'completed';
    const finished = completed || activity.status === 'replaced';
    const blocked = activity.status === 'blocked';
    const unavailable = !finished && !blocked && locked(activity);
    const inProgress = activity.status === 'in_progress';
    const Icon = activityIcons[activity.launchKind as keyof typeof activityIcons] ?? activityIcons.practice;
    const identity = activityIdentity(activity.launchKind);
    const ink = identity ? modeColors(identity, p.dark).ink : p.accent;
    const recentlyCompleted = celebration?.ids.includes(activity.id);
    const status = completed ? 'Done' : blocked ? 'Needs a replacement' : unavailable ? 'During a Coach Appointment'
      : activity.status === 'replaced' ? 'Replaced' : inProgress ? 'In progress' : undefined;
    const caption = [finished ? status : `${activity.minutes} min`, activity.detail || (!finished ? status : undefined)].filter(Boolean).join(' · ');
    const swappable = !finished && activity.swappable && (blocked || !plan?.swapUsed);
    return <View key={activity.id} style={[styles.row, { backgroundColor: recentlyCompleted ? p.success + '18' : undefined }]}>
      <Pressable accessibilityRole={finished ? undefined : 'button'}
        accessibilityLabel={[activity.title, activity.detail, status].filter(Boolean).join('. ')}
        accessibilityState={{ disabled: !finished && (blocked || unavailable || !!busyId) }}
        disabled={finished || blocked || unavailable || !!busyId} onPress={() => open(activity)}
        style={({ pressed }) => [styles.rowMain, { opacity: pressed ? .6 : 1 }]}>
        <ProgressRing progress={completed ? 1 : inProgress ? .5 : 0} color={ink}>
          {unavailable ? <LockKeyhole size={14} color={p.muted} /> : <Icon size={14} color={finished ? p.muted : ink} />}
        </ProgressRing>
        <View style={styles.copy}>
          <Label style={[styles.title, finished && { color: p.muted }]} numberOfLines={1}>{activity.title}</Label>
          <Label variant="caption" numberOfLines={1}>{caption}</Label>
        </View>
        {!finished && !blocked && !unavailable && !swappable && <ChevronRight size={16} color={p.muted} />}
      </Pressable>
      {swappable && <IconButton icon={busyId === activity.id ? LoaderCircle : RotateCcw} label={`Swap ${activity.title}`} size={16}
        disabled={!!busyId} onPress={() => void act(activity.id, () => swapActivity({ learningProfileId, activityId: activity.id }))} />}
    </View>;
  };

  return <View style={styles.group}>
    {(dayComplete || celebration) && <Animated.View
      entering={(reducedMotion ? FadeIn : FadeInUp).duration(220).reduceMotion(ReduceMotion.Never)}
      exiting={FadeOut.duration(motionDuration.fast).easing(motionEasing.out).reduceMotion(ReduceMotion.Never)}
      key={dayComplete ? 'day' : 'activity'} style={[styles.completion, { backgroundColor: p.success + '18' }]}>
      {dayComplete ? <Sparkles size={17} color={p.success} /> : <Check size={17} color={p.success} />}
      <Text aria-live="polite" accessibilityLiveRegion="polite" style={[styles.title, { color: p.text }]}>
        {dayComplete ? 'That’s the day. Nicely done.' : celebration?.ids.length === 1 ? 'Activity complete' : 'Activities complete'}
      </Text>
    </Animated.View>}
    {error ? <Label color={p.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
    {preparationFailed && shouldEnsure ? <View style={styles.section}>
      <Label color={p.danger} accessibilityLiveRegion="polite">Could not prepare today’s activities.</Label>
      <Button label="Try again" variant="secondary" onPress={retryPreparation} />
    </View> : shouldEnsure ? Platform.OS === 'web' ? <Label variant="muted" accessibilityLiveRegion="polite">Preparing today’s activities…</Label>
      : <TodayPlaceholder /> : null}
    {plan && !shouldEnsure && <>
      {lead && <NextActivityCard activity={lead} quiet={quietLead} compact={presentation === 'island'} disabled={!!busyId} onStart={() => open(lead)}
        swap={lead.swappable && !plan.swapUsed ? () => void act(lead.id, () => swapActivity({ learningProfileId, activityId: lead.id })) : undefined}
        swapping={busyId === lead.id} />}
      {hero && !lead && activities.length > 0 && plan.completedCount >= plan.totalCount && <View style={[styles.doneCard, { backgroundColor: p.successSoft }]}>
        <ProgressRing progress={1} />
        <View style={styles.copy}>
          <Label style={styles.title} color={p.onSuccessSoft}>That’s today’s plan done</Label>
          <Label variant="caption" color={p.onSuccessSoft}>{plan.completedCount} of {plan.totalCount} · come back tomorrow</Label>
        </View>
      </View>}
      {groups.map(group => (group.activities.length > 0 || group.id === 'today') && <View key={group.id} style={styles.section}>
        <View style={styles.sectionHead}>
          <Text accessibilityRole="header" aria-level={3} style={[styles.sectionLabel, { color: p.muted }]}>{group.label}</Text>
          {group.id === 'today' && presentation === 'page' && <Label variant="caption">{plan.completedCount} of {plan.totalCount} done</Label>}
        </View>
        <View>
          {group.activities.map(row)}
          {group.id === 'today' && exposureRow}
        </View>
      </View>)}
      {!activities.length && <Label variant="muted">No activities on today’s plan.</Label>}
      {plan.baseComplete && !plan.supplementalAdded && !block.length &&
        <Button label="Add more activities" variant="secondary" disabled={!!busyId}
          onPress={() => void act('more', () => addMore({ learningProfileId, planId: plan.id }))} />}
      {completedGroups.length > 0 && <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: p.muted }]}>Also done today</Text>
        {visibleCompleted.map(item => <View key={item.id} style={styles.doneRow}>
          <Check size={14} color={p.success} />
          <Label variant="muted" style={styles.copy}>{item.title}{item.count > 1 ? ` ×${item.count}` : ''}{item.detail ? ` · ${item.detail}` : ''}</Label>
        </View>)}
        {completedGroups.length > 3 && <Button variant="ghost" label={showAllCompleted ? 'Show less' : `Show ${completedGroups.length - 3} more`}
          onPress={() => setShowAllCompleted(value => !value)} />}
      </View>}
    </>}
  </View>;
}

export function TodayPlaceholder() {
  const { mutedSurface: backgroundColor } = useColors();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Getting today ready" style={styles.group}>
    <View style={[styles.waitingCard, { backgroundColor }]} />
    <View>
      {[0, 1, 2].map(row => <View key={row} style={styles.row}>
        <View style={[styles.waitingRing, { backgroundColor }]} />
        <View style={styles.waitingCopy}>
          <View style={[styles.waitingLine, { backgroundColor, width: row === 1 ? '48%' : '62%' }]} />
          <View style={[styles.waitingLine, { backgroundColor, width: '34%' }]} />
        </View>
      </View>)}
    </View>
  </View>;
}

export function NextActivityCard({ activity, onStart, disabled, quiet, compact, swap, swapping }: {
  activity: Activity; onStart: () => void; disabled?: boolean; quiet?: boolean; compact?: boolean; swap?: () => void; swapping?: boolean;
}) {
  const p = useColors();
  const [open, setOpen] = useState(false);
  const identity = activityIdentity(activity.launchKind);
  const Icon = activityIcons[activity.launchKind as keyof typeof activityIcons] ?? activityIcons.practice;
  const colors = identity ? modeColors(identity, p.dark)
    : { ink: p.accent, surface: p.accentSurface, border: p.accent + '1f', onInk: p.onAccent };
  const kind = identity?.label ?? 'Next up';
  const startLabel = activity.status === 'in_progress' ? 'Continue' : 'Start';
  if (compact) {
    const more = !!activity.detail || !!swap;
    return <View style={[styles.hero, styles.compact, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.compactRow}>
        <Pressable accessibilityRole={more ? 'button' : undefined} accessibilityState={more ? { expanded: open } : undefined}
          accessibilityLabel={`${kind}, ${activity.minutes} minutes. ${activity.title}.${more ? open ? ' Hide details' : ' Show details' : ''}`}
          disabled={!more} onPress={() => { haptic('selection'); setOpen(value => !value); }}
          style={({ pressed }) => [styles.copy, { opacity: pressed ? .7 : 1 }]}>
          <View style={styles.compactKind}>
            <View style={[styles.compactGlyph, { backgroundColor: colors.ink }]}><Icon size={12} color={colors.onInk} /></View>
            <Label style={[styles.heroKindLabel, { color: colors.ink }]} numberOfLines={1}>{kind} · {activity.minutes} min</Label>
            {more && <ChevronDown size={15} color={colors.ink} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />}
          </View>
          <Label style={[styles.compactTitle, { color: p.text }]} numberOfLines={open ? undefined : 2}>{activity.title}</Label>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`${startLabel} ${activity.title}`} disabled={disabled} onPress={onStart}
          style={({ pressed }) => [styles.start, styles.compactStart, { backgroundColor: quiet ? colors.ink + '1f' : colors.ink, opacity: disabled ? .5 : 1, transform: [{ scale: pressed ? .97 : 1 }] }]}>
          <Label style={styles.startLabel} color={quiet ? colors.ink : colors.onInk}>{startLabel}</Label>
        </Pressable>
      </View>
      {open && <Animated.View entering={enter.fade} style={styles.compactMore}>
        {!!activity.detail && <Label variant="muted">{activity.detail}</Label>}
        {swap && <Pressable accessibilityRole="button" accessibilityLabel={`Swap ${activity.title} for something else`} disabled={disabled}
          onPress={swap} hitSlop={6} style={({ pressed }) => [styles.swap, { backgroundColor: colors.ink + '1a', opacity: pressed || disabled ? .6 : 1 }]}>
          {swapping ? <LoaderCircle size={14} color={colors.ink} /> : <RotateCcw size={14} color={colors.ink} />}
          <Label style={[styles.swapLabel, { color: colors.ink }]}>Something else</Label>
        </Pressable>}
      </Animated.View>}
    </View>;
  }
  return <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
    <View style={styles.heroKind}>
      <View style={[styles.heroGlyph, { backgroundColor: colors.ink }]}><Icon size={15} color={colors.onInk} /></View>
      <Label style={[styles.heroKindLabel, { color: colors.ink }]} numberOfLines={1}>{kind} · {activity.minutes} min</Label>
      {swap && <IconButton icon={swapping ? LoaderCircle : RotateCcw} label={`Swap ${activity.title}`} size={16} color={colors.ink}
        disabled={disabled} onPress={swap} />}
    </View>
    <Label style={[styles.heroTitle, { color: p.text }]} numberOfLines={2}>{activity.title}</Label>
    {!!activity.detail && <Label variant="muted" numberOfLines={2}>{activity.detail}</Label>}
    <Pressable accessibilityRole="button" accessibilityLabel={`Start ${activity.title}`} disabled={disabled} onPress={onStart}
      style={({ pressed }) => [styles.start, { backgroundColor: quiet ? colors.ink + '1f' : colors.ink, opacity: disabled ? .5 : 1, transform: [{ scale: pressed ? .97 : 1 }] }]}>
      <Label style={styles.startLabel} color={quiet ? colors.ink : colors.onInk}>{startLabel}</Label>
    </Pressable>
  </View>;
}

function groupCompleted(items: DayPlan['alsoCompleted']) {
  const groups = new Map<string, DayPlan['alsoCompleted'][number] & { count: number }>();
  for (const item of items) {
    const key = `${item.launchKind}:${item.detail ?? ''}`;
    const group = groups.get(key);
    if (group) group.count += 1;
    else groups.set(key, { ...item, count: 1 });
  }
  return [...groups.values()];
}

const styles = StyleSheet.create({
  group: { gap: space.lg },
  waitingCard: { height: 92, borderRadius: radius.sheet },
  waitingRing: { width: 32, height: 32, borderRadius: 16 },
  waitingCopy: { flex: 1, gap: 8 },
  waitingLine: { height: 11, borderRadius: 6 },
  section: { gap: space.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 2 },
  sectionLabel: { fontFamily: 'Inter-SemiBold', fontSize: 13, lineHeight: 18 },
  completion: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: radius.md },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.md },
  rowMain: { flex: 1, minWidth: 0, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 6 },
  copy: { flex: 1, minWidth: 0 },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 16, lineHeight: 21, letterSpacing: -0.2 },
  pill: { minHeight: 34, paddingHorizontal: 16, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  pillLabel: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  doneCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.sheet },
  hero: { borderWidth: 1, borderRadius: radius.sheet, padding: space.lg, gap: space.xs,
    boxShadow: '0 1px 2px #0d10130d, 0 14px 28px -20px #3c1e7859' },
  heroKind: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 28 },
  heroGlyph: { width: 26, height: 26, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  heroKindLabel: { flex: 1, fontFamily: 'Inter-SemiBold', fontSize: 13, lineHeight: 18 },
  heroTitle: { fontFamily: 'Inter-Bold', fontSize: 22, lineHeight: 28, letterSpacing: -0.45, marginTop: space.xs },
  start: { alignSelf: 'flex-end', minHeight: 44, paddingHorizontal: 24, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: space.sm },
  compact: { paddingVertical: space.md, paddingHorizontal: space.lg },
  compactRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  compactKind: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 22 },
  compactGlyph: { width: 20, height: 20, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  compactTitle: { fontFamily: 'Inter-Bold', fontSize: 17, lineHeight: 22, letterSpacing: -0.3, marginTop: 2 },
  compactStart: { alignSelf: 'center', marginTop: 0, paddingHorizontal: 20 },
  compactMore: { gap: space.sm, marginTop: space.sm },
  swap: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 12, borderRadius: radius.pill },
  swapLabel: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 18 },
  startLabel: { fontFamily: 'Inter-SemiBold', fontSize: 17, lineHeight: 22, letterSpacing: -0.3 },
});
