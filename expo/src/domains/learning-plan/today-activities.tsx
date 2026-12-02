import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReturnType } from 'convex/server';
import { useIsFocused, useRouter } from 'expo-router';
import { ArrowRight, BookOpenText, Brain, Check, ChevronRight, Circle, Flag, Headphones, Image, LibraryBig, LoaderCircle, LockKeyhole, MessageCircle, Mic, Plus, RotateCcw, ScanText, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle as Ring } from 'react-native-svg';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { localValue } from '@/platform/storage/local-value';
import { formatExposureDuration } from '@l2/domains/learning-plan/exposure';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { resolveAdaptivePhrase } from '@l2/domains/learning-profile/adaptive-copy';
import { FEATURES } from '@l2/constants/features';
import { CatchUpJourney, ReturnTime } from './catch-up-screen';
import { type LearningOverview } from './learning-progress';
import { goToTab } from '@/shell/navigation';
import { formatCalendarDate } from './plan-summary';
import { useCatchUpJourney, useLearningDate, useServerBoundary } from './use-learning-clock';

const planApi = api.domains.learning_plan.interface;
type DayPlan = NonNullable<LearningOverview['plan']>;
type Activity = DayPlan['activities'][number];
type CompletionSnapshot = { planId: string; ids: string[]; dayComplete: boolean };
const lastSeenPlan = new Map<Id<'learningProfiles'>, CompletionSnapshot>();
export const activityIcons = {
  practice: Brain, reading: BookOpenText, reading_lab: BookOpenText, catch_up: MessageCircle, roleplay: MessageCircle,
  guided_learning: LibraryBig, scene_description: Image, capture: ScanText, speaking: Mic,
};

type Availability = FunctionReturnType<typeof api.domains.coach_access.availability_interface.getStatus> | undefined;

/** Coach-window activities wait for an appointment unless the learner has unrestricted access. */
export function activityLocked(item: Activity, availability: Availability) {
  return item.availability === 'coach_window' && availability?.accessMode !== 'unrestricted' && (
    item.launchKind === 'speaking' ? !availability?.activeAppointment : availability?.state !== 'available'
  );
}

/** The activity L2 would start now: anytime work first, then work with L2, skipping what is locked. */
export function nextPlannedActivity(plan: LearningOverview['plan'], availability: Availability) {
  if (!plan || plan.needsPublish) return undefined;
  const activities = plan.activities.filter(activity => FEATURES.CATCH_UP_JOURNEY_ENABLED || activity.launchKind !== 'catch_up');
  return [...activities.filter(item => item.availability === 'anytime'), ...activities.filter(item => item.availability === 'coach_window')]
    .find(item => (item.status === 'pending' || item.status === 'in_progress') && !activityLocked(item, availability));
}

/** Where an activity opens. Practice is pushed above the tabs; the others open a tab. Catch-up opens in place. */
export function openActivity(router: ReturnType<typeof useRouter>, activity: Activity) {
  const params = { activity: activity.id };
  const pathname = activity.launchKind === 'reading' ? '/feed'
    : activity.launchKind === 'practice' ? '/practice'
      : activity.launchKind === 'capture' ? '/library' : '/home';
  if (pathname === '/practice') router.push({ pathname, params });
  else goToTab({ pathname, params });
}


/** Today's plan is prepared the first time anything shows it: Home's Up next or the Plan tab. */
export function useEnsureToday(learningProfileId: Id<'learningProfiles'>, plan: LearningOverview['plan'], loaded = true) {
  const date = useLearningDate();
  const ensureToday = useMutation(planApi.ensureToday);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const prepared = useRef<string | null>(null);
  const shouldEnsure = !plan || plan.needsPublish;
  useEffect(() => {
    if (!loaded || !shouldEnsure) return;
    const key = `${learningProfileId}:${date.localDate}:${date.timeZone}:${attempt}`;
    if (prepared.current === key) return;
    prepared.current = key;
    void ensureToday({ learningProfileId, ...date }).catch(() => {
      if (prepared.current === key) setFailed(true);
    });
  }, [attempt, date, ensureToday, learningProfileId, loaded, shouldEnsure]);
  return { shouldEnsure, failed, retry: () => { setFailed(false); setAttempt(value => value + 1); } };
}

export function TodayActivities({ learningProfileId, overview, presentation = 'island', onNavigate, onAddTime, addTimeRef }: {
  learningProfileId: Id<'learningProfiles'>;
  overview: LearningOverview;
  presentation?: 'island' | 'page';
  onNavigate?: (action: () => void) => void;
  onAddTime?: () => void;
  addTimeRef?: Ref<ComponentRef<typeof View>>;
}) {
  const router = useRouter();
  const focused = useIsFocused();
  const p = useColors();
  const { profile } = useL2();
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'the language';
  const island = presentation === 'island';
  const { plan, dueCommitment } = overview;
  const swapActivity = useMutation(planApi.swapActivity);
  const addMore = useMutation(planApi.addMore);
  const catchUp = useCatchUpJourney(learningProfileId);
  const [presentationNow, setPresentationNow] = useState(Date.now);
  const availability = useQuery(api.domains.coach_access.availability_interface.getStatus, { learningProfileId, presentationNow });
  const refreshAvailability = useCallback(() => setPresentationNow(Date.now()), []);
  useServerBoundary(availability?.nextTransitionAt, refreshAvailability);

  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string>();
  const [showAllCompleted, setShowAllCompleted] = useState(false);
  const [showJourney, setShowJourney] = useState(false);
  const operation = useRef(false);
  const play = useInteractionSound();
  const reducedMotion = useReducedMotion();
  const [celebration, setCelebration] = useState<{ ids: string[]; finishesDay: boolean }>();
  const [dayComplete, setDayComplete] = useState(false);
  const { shouldEnsure, failed: preparationFailed, retry: retryPreparation } = useEnsureToday(learningProfileId, plan);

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
    } catch { /* The in-memory snapshot also handles navigation within this visit. */ }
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

  function openCatchUp() {
    setShowJourney(true);
  }

  function open(activity: Activity) {
    if (activity.launchKind === 'catch_up') openCatchUp();
    else navigate(() => openActivity(router, activity));
  }

  function followUp(intent: 'check_in' | 'adjust') {
    if (!dueCommitment) return;
    const params = { view: 'planning', planCommitment: dueCommitment.id, planGoal: dueCommitment.goalId, planIntent: intent };
    navigate(() => goToTab({ pathname: '/plan', params: { ...params, planProfile: learningProfileId } }));
  }

  const addTime = onAddTime ?? (() => navigate(() => goToTab({
    pathname: '/plan', params: { view: 'activity', planProfile: learningProfileId },
  })));
  const completedCatchUps = catchUp?.sessions.filter(session => session.status === 'completed').length ?? 0;
  const returnAvailable = completedCatchUps === 1 && catchUp?.canStart;
  const returnLater = completedCatchUps === 1 && !returnAvailable && catchUp?.sessions.length === 1 &&
    catchUp.journey?.status === 'active' && !catchUp.journey.expired && catchUp.nextReturnAt;
  const activities = plan?.activities.filter(activity => FEATURES.CATCH_UP_JOURNEY_ENABLED || activity.launchKind !== 'catch_up') ?? [];
  const locked = (item: Activity) => activityLocked(item, availability);
  const groups = [
    { id: 'anytime', label: profile ? resolveAdaptivePhrase('plan.anytime', profile.learningLanguage, profile.proficiencyLevel).text : 'Anytime' },
    { id: 'coach_window', label: 'With L2' },
  ].map(group => ({ ...group, activities: activities.filter(item => item.availability === group.id) }));
  const nextActivity = nextPlannedActivity(plan, availability);
  const completedGroups = groupCompleted(plan?.alsoCompleted ?? []);
  const visibleCompleted = showAllCompleted ? completedGroups : completedGroups.slice(0, 3);
  const opensAt = availability?.nextAppointment?.startAt;

  const exposure = overview.outsideL2;
  const exposureCopy = exposure.completed ? `${formatExposureDuration(exposure.durationMinutes)} added · today is covered`
    : exposure.durationMinutes > 0 ? `${formatExposureDuration(exposure.durationMinutes)} added today`
      : exposure.suggestedMinutes > 0 ? `About ${formatExposureDuration(exposure.suggestedMinutes)} today` : 'Add some time today';

  return <View style={[styles.group, island && styles.island]}>
    <Pressable ref={addTimeRef} accessibilityRole="button" accessibilityLabel={`Add time spent with ${language}. ${exposureCopy}`} onPress={addTime}
      style={({ pressed }) => [styles.outside, island && styles.islandOutside, {
        backgroundColor: pressed ? p.accentSoft : island ? p.card : p.accentSurface, borderColor: p.border,
      }]}>
      <View style={[styles.outsideIcon, island && styles.islandOutsideIcon, { backgroundColor: exposure.completed ? p.accent : p.accentSoft }]}>
        {exposure.completed ? <Check size={20} color={p.onAccent} /> : <>
          <Svg width="100%" height="100%" viewBox="0 0 40 40" style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
            <Ring cx={20} cy={20} r={18.5} stroke={p.accent} strokeOpacity={0.18} fill="none" />
            {exposure.progress > 0 && <Ring cx={20} cy={20} r={18.5} stroke={p.accent} strokeWidth={1.5} fill="none"
              strokeLinecap="round" strokeDasharray={Math.PI * 37} strokeDashoffset={Math.PI * 37 * (1 - Math.min(1, exposure.progress))}
              rotation={-90} origin="20,20" />}
          </Svg>
          <Headphones size={20} color={p.accent} />
        </>}
      </View>
      <View style={styles.copy}>
        <Label style={styles.strong}>Spend time with {language}</Label>
        <Label variant="caption" style={island && styles.outsideDetail}>{exposureCopy}</Label>
      </View>
      <View style={[styles.add, island && { backgroundColor: p.accent }]}>
        <Plus size={16} color={island ? p.onAccent : p.accent} />
        <Label variant="caption" color={island ? p.onAccent : p.accent} style={styles.addLabel}>Add</Label>
      </View>
    </Pressable>
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      <Text accessibilityRole="header" aria-level={3}
        style={[styles.strong, island && styles.sectionHeading, { color: island ? p.muted : p.text }]}>Today’s plan</Text>
      {presentation === 'page' && plan && !shouldEnsure &&
        <Label variant="caption">{plan.completedCount} of {plan.totalCount} completed</Label>}
    </View>
    {(dayComplete || celebration) && <Animated.View
      entering={(reducedMotion ? FadeIn : FadeInUp).duration(220).reduceMotion(ReduceMotion.Never)}
      exiting={FadeOut.duration(motionDuration.fast).easing(motionEasing.out).reduceMotion(ReduceMotion.Never)}
      key={dayComplete ? 'day' : 'activity'} style={[styles.completion, { backgroundColor: p.success + '18' }]}>
      {dayComplete ? <Sparkles size={17} color={p.success} /> : <Check size={17} color={p.success} />}
      <Text aria-live="polite" accessibilityLiveRegion="polite" style={[styles.strong, { color: p.text }]}>
        {dayComplete ? 'That’s the day. Nicely done.' : celebration?.ids.length === 1 ? 'Activity complete' : 'Activities complete'}
      </Text>
    </Animated.View>}
    {FEATURES.LEARNING_PLAN_FOLLOW_UP_ENABLED && dueCommitment && <View style={styles.section}>
      <Label variant="caption" style={island && styles.groupLabel}>In real life</Label>
      <View style={[styles.commitment, { backgroundColor: island ? p.accent + '12' : p.accentSurface }]}>
        <View style={[styles.row, island && styles.commitmentIntro]}>
          <View style={[styles.outsideIcon, island && styles.commitmentIcon, { backgroundColor: island ? p.accent + '1f' : p.accentSoft }]}>
            <Flag size={island ? 14 : 16} color={p.accent} />
          </View>
          <View style={styles.copy}>
            <Label style={styles.strong}>{dueCommitment.title}</Label>
            <Label variant="caption" style={island && styles.commitmentDetail}>{dueCommitment.timing === 'due' ? 'Due today · Tell L2 how it went'
              : `Was due ${formatCalendarDate(dueCommitment.targetDate)} · Check in or adjust it`}</Label>
          </View>
        </View>
        <View style={[styles.row, { flexWrap: 'wrap' }, island && styles.commitmentActions]}>
          <Button label="Check in" style={island && styles.commitmentButton} onPress={() => followUp('check_in')} />
          <Button label="Adjust plan" variant="ghost" style={island && styles.commitmentButton} onPress={() => followUp('adjust')} />
        </View>
      </View>
    </View>}
    {error ? <Label color={p.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
    {preparationFailed && shouldEnsure ? <View style={styles.section}>
      <Label color={p.danger} accessibilityLiveRegion="polite">Could not prepare today’s activities.</Label>
      <Button label="Try again" variant="secondary" onPress={retryPreparation} />
    </View> : shouldEnsure ? <Label variant="muted" accessibilityLiveRegion="polite">Preparing today’s activities…</Label> : null}
    {plan && !shouldEnsure && <>
      {groups.filter(group => group.activities.length).map(group => <View key={group.id} style={styles.section}>
        <View style={[styles.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <Label variant="caption" style={island ? styles.groupLabel : styles.strong}>{group.label}</Label>
          {group.id === 'coach_window' && group.activities.some(item => item.status !== 'completed' && locked(item)) &&
            <Label variant="caption">{opensAt
              ? `Opens ${new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(opensAt)}`
              : 'Opens during a Coach Appointment'}</Label>}
        </View>
        <View style={island ? [styles.activityList, { borderColor: p.border, backgroundColor: p.card }]
          : { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.border }}>
          {group.activities.map((activity, index) => {
            const completed = activity.status === 'completed';
            const finished = completed || activity.status === 'replaced';
            const blocked = activity.status === 'blocked';
            const unavailable = !finished && !blocked && locked(activity);
            const pending = activity.status === 'in_progress';
            const Marker = completed ? Check : unavailable ? LockKeyhole : pending ? LoaderCircle : Circle;
            const Icon = activityIcons[activity.launchKind as keyof typeof activityIcons] ?? Brain;
            const recentlyCompleted = celebration?.ids.includes(activity.id);
            const highlighted = completed || activity.id === nextActivity?.id;
            const status = completed ? 'Completed' : blocked ? 'Needs a replacement' : unavailable ? 'During a Coach Appointment'
              : activity.status === 'replaced' ? 'Replaced' : pending ? 'In progress' : undefined;

            return <View key={activity.id} style={[styles.activity, island && styles.islandActivity,
              island && index === 0 && styles.firstRow, { borderTopColor: p.border, opacity: island && completed && !recentlyCompleted ? .55 : 1,
                backgroundColor: recentlyCompleted ? p.success + '18' : undefined }]}>
              <Pressable accessibilityRole={finished ? undefined : 'button'}
                accessibilityLabel={[activity.title, activity.detail, status].filter(Boolean).join('. ')}
                accessibilityState={{ disabled: !finished && (blocked || unavailable || !!busyId) }}
                disabled={finished || blocked || unavailable || !!busyId} onPress={() => open(activity)}
                style={({ pressed }) => [styles.activityMain, island && styles.islandActivityMain, pressed && { backgroundColor: p.mutedSurface }]}>
                <View style={[styles.marker, island && styles.islandMarker, { backgroundColor: completed ? p.accent : highlighted ? p.accentSoft : p.card,
                  borderColor: highlighted ? p.accent : p.border }]}>
                  <Marker size={13} color={completed ? p.onAccent : highlighted ? p.accent : p.muted} />
                </View>
                {island ? <View style={[styles.activityIcon, { backgroundColor: p.accentSurface }]}><Icon size={16} color={p.accent} /></View>
                  : <Icon size={16} color={p.muted} />}
                <View style={styles.copy}>
                  <Label style={styles.strong} numberOfLines={2}>{activity.title}</Label>
                  {!!(activity.detail || status) && <Label variant="caption" numberOfLines={2}>{activity.detail || status}</Label>}
                </View>
                {!island && !finished && !blocked && !unavailable && !activity.swappable && <ChevronRight size={14} color={p.muted} />}
              </Pressable>
              {!finished && activity.swappable && (blocked || !plan.swapUsed) &&
                <IconButton icon={busyId === activity.id ? LoaderCircle : RotateCcw} label={`Swap ${activity.title}`} size={16}
                  disabled={!!busyId} onPress={() => void act(activity.id, () => swapActivity({ learningProfileId, activityId: activity.id }))} />}
              {island && !finished && <IconButton icon={unavailable ? LockKeyhole : ArrowRight} label={`Open ${activity.title}`} size={16}
                disabled={blocked || unavailable || !!busyId} onPress={() => open(activity)} />}
            </View>;
          })}
        </View>
      </View>)}
      {!activities.length && <Label variant="muted">No activities on today’s plan.</Label>}
      {completedCatchUps > 1 && <Label color={p.success}>Return bonus earned</Label>}
      {returnAvailable && <Button label="Catch up again" variant="secondary" disabled={!!busyId} onPress={openCatchUp} />}
      {returnLater && catchUp?.journey ? <ReturnTime returnAt={returnLater} timeZone={catchUp.journey.timeZone} /> : null}
      {plan.baseComplete && !plan.supplementalAdded &&
        <Button label="Add more activities" variant="secondary" disabled={!!busyId}
          onPress={() => void act('more', () => addMore({ learningProfileId, planId: plan.id }))} />}
      {completedGroups.length > 0 && <View style={styles.section}>
        <Label variant="caption" style={styles.strong}>Also completed today</Label>
        {visibleCompleted.map(item => <View key={item.id} style={styles.row}>
          <Check size={14} color={p.success} />
          <Label variant="muted" style={styles.copy}>{item.title}{item.count > 1 ? ` ×${item.count}` : ''}{item.detail ? ` · ${item.detail}` : ''}</Label>
        </View>)}
        {completedGroups.length > 3 && <Button variant="ghost" label={showAllCompleted ? 'Show less' : `Show ${completedGroups.length - 3} more`}
          onPress={() => setShowAllCompleted(value => !value)} />}
      </View>}
    </>}
    {showJourney && <CatchUpJourney learningProfileId={learningProfileId} settings={false}
      onDismiss={() => setShowJourney(false)} onOpen={coachSessionId => {
        setShowJourney(false);
        goToTab({ pathname: '/home', params: { coachSessionId } });
      }} />}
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
  group: { gap: 16 },
  island: { gap: 12 },
  section: { gap: 6 },
  completion: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  copy: { flex: 1, minWidth: 0 },
  strong: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20 },
  outside: { minHeight: 64, padding: 10, gap: 8, borderRadius: 12, flexDirection: 'row', alignItems: 'center' },
  islandOutside: { minHeight: 92, paddingVertical: 16, paddingHorizontal: 18, gap: 14, borderWidth: 1, borderRadius: 16, marginBottom: 8 },
  islandOutsideIcon: { width: 48, height: 48, borderRadius: 24 },
  outsideDetail: { fontSize: 11, lineHeight: 16 },
  add: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, borderRadius: 18 },
  addLabel: { fontFamily: 'Inter-Bold', fontSize: 12 },
  sectionHeading: { fontFamily: 'Inter-SemiBold', fontSize: 11, letterSpacing: .22, paddingHorizontal: 2 },
  groupLabel: { fontFamily: 'Inter-SemiBold', fontSize: 11, lineHeight: 15, paddingHorizontal: 2 },
  commitmentIntro: { alignItems: 'flex-start', gap: 12 },
  commitmentIcon: { width: 28, height: 28, borderRadius: 14, marginTop: 2 },
  commitmentDetail: { fontSize: 12, lineHeight: 16, marginTop: 4 },
  commitmentActions: { marginLeft: 40 },
  commitmentButton: { minHeight: 32, paddingVertical: 5, paddingHorizontal: 12, borderRadius: 8 },
  outsideIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  commitment: { gap: 10, padding: 12, borderRadius: 12 },
  marker: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  activity: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth },
  activityList: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  firstRow: { borderTopWidth: 0 },
  islandActivity: { minHeight: 68, paddingHorizontal: 12, gap: 8 },
  activityIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  islandMarker: { width: 24, height: 24, borderRadius: 12 },
  activityMain: { flex: 1, minWidth: 0, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 2 },
  islandActivityMain: { gap: 11, paddingHorizontal: 0, paddingVertical: 9 },
});
