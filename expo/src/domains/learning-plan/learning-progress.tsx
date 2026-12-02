import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { ArrowRight, BatteryCharging, CalendarDays, CheckCircle2, LockKeyhole, MessageCircle, Milestone, Settings2, Target } from 'lucide-react-native';
import { Pressable, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, IconButton, Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { FEATURES } from '@l2/constants/features';
import { resolveAdaptivePhrase, type AdaptiveCopyId } from '@l2/domains/learning-profile/adaptive-copy';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { proficiencyBand } from '@l2/domains/learning-profile/proficiency';
import { PROFICIENCY_LEVELS } from '@l2/domains/learning-profile/profile-options';
import { PlanSummary, type PlanningFollowUp } from './plan-summary';
import { useCatchUpJourney, useLearningDate } from './use-learning-clock';
import { goToTab } from '@/shell/navigation';

export type LearningOverview = FunctionReturnType<typeof api.domains.learning_plan.interface.getOverview>;

export function ProgressMeter({ label, value, color, height = 8 }: { label: string; value: number; color?: string; height?: number }) {
  const p = useColors();
  const percentage = Math.max(0, Math.min(100, Math.round(value)));
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: percentage }}
    style={{ height, borderRadius: height / 2, overflow: 'hidden', backgroundColor: p.mutedSurface }}>
    <View style={{ height, width: `${percentage}%`, backgroundColor: color ?? p.accent }} />
  </View>;
}

export function useLearningOverview(learningProfileId: Id<'learningProfiles'>) {
  const date = useLearningDate();
  return useQuery(api.domains.learning_plan.interface.getOverview, { learningProfileId, ...date });
}

function batteryPercentage(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function batteryColor(value: number, p: ReturnType<typeof useColors>) {
  if (value === 0) return p.muted;
  if (value < 65) return p.warning;
  return value < 85 ? p.success : p.accent;
}

function activityRecency(daysSinceActivity: LearningOverview['daysSinceActivity']) {
  if (daysSinceActivity === null) return 'Your recent learning activity will appear here.';
  if (daysSinceActivity === 0) return 'Active today';
  return `Last active ${daysSinceActivity} day${daysSinceActivity === 1 ? '' : 's'} ago`;
}

/** How the week is going: the Language Battery and the days the learner showed up. */
export function WeekProgress({ overview }: { overview: LearningOverview }) {
  const p = useColors();
  const percentage = batteryPercentage(overview.languageBattery);
  return <Card style={styles.section}>
    <View style={styles.row}>
      <BatteryCharging size={18} color={batteryColor(percentage, p)} />
      <Label style={[styles.fill, styles.strong]}>Language battery</Label>
      <Label style={styles.percent}>{percentage}%</Label>
    </View>
    <ProgressMeter label="Language battery" value={percentage} color={batteryColor(percentage, p)} height={6} />
    <Label variant="muted">{activityRecency(overview.daysSinceActivity)}</Label>
    <Label style={[styles.strong, styles.consistency]}>Consistency</Label>
    <ConsistencyHeatmap heatmap={overview.heatmap} />
  </Card>;
}

const WEEKS = 16;
const WEEK_MARKS: Record<number, string> = { 0: '16w ago', 4: '12w', 8: '8w', 12: '4w', 15: 'Now' };
const DAY_MARKS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

// Rows are weekdays and columns are weeks, so the week labels sit on their
// own columns and the day labels on their own rows at every width.
export function ConsistencyHeatmap({ heatmap, history = false }: { heatmap: number[]; history?: boolean }) {
  const p = useColors();
  const shades = [p.mutedSurface, p.accent + '33', p.accent + '66', p.accent + 'a6', p.accent];
  const gap = history ? 5 : 4;
  const labelWidth = history ? 30 : 26;
  const cell = history ? { width: 16 } : { flex: 1 };
  return <View accessible accessibilityLabel={`Learning activity in the last 16 weeks, ${heatmap.filter(value => value > 0).length} active days`}
    style={{ width: history ? undefined : '100%', maxWidth: history ? undefined : 390, gap }}>
    {/* The week marks are positioned in cells of no height, so the row keeps its own. */}
    <View style={{ flexDirection: 'row', gap, height: 14 }} aria-hidden>
      <View style={{ width: labelWidth }} />
      {Array.from({ length: WEEKS }, (_, week) => <View key={week} style={[cell, { overflow: 'visible' }]}>
        {!!WEEK_MARKS[week] && <Label variant="caption"
          style={[styles.axis, styles.weekMark, week === WEEKS - 1 && styles.weekMarkEnd]}>{WEEK_MARKS[week]}</Label>}
      </View>)}
    </View>
    {DAY_MARKS.map((day, weekday) => <View key={weekday} style={{ flexDirection: 'row', alignItems: 'center', gap }} aria-hidden>
      <Label variant="caption" style={[styles.axis, { width: labelWidth }]}>{day}</Label>
      {Array.from({ length: WEEKS }, (_, week) => <View key={week} style={[cell, { aspectRatio: 1, borderRadius: history ? 4 : 3,
        backgroundColor: shades[heatmap[week * 7 + weekday] ?? 0] ?? p.mutedSurface }]} />)}
    </View>)}
  </View>;
}

type FoundationProgressProps = {
  learningProfileId: Id<'learningProfiles'>;
  onNavigate?: (action: () => void) => void;
  style?: ViewStyle;
};

/** The weekly check-in L2 and the learner agreed on. It is changed in Settings. */
export function WeeklyCheckIn({ learningProfileId, onNavigate, style }: FoundationProgressProps) {
  const router = useRouter();
  const p = useColors();
  const preference = useQuery(api.domains.coach_access.check_in_interface.getCheckInPreference,
    FEATURES.CALENDAR_GATED_ACCESS_ENABLED ? 'skip' : { learningProfileId });
  if (FEATURES.CALENDAR_GATED_ACCESS_ENABLED || preference === undefined) return null;
  const channel = preference?.channel === 'email' ? 'Email' : preference?.channel === 'push' ? 'Push' : 'In-app';
  const checkInTime = preference?.enabled ? new Intl.DateTimeFormat(undefined, {
    weekday: 'long', hour: 'numeric', minute: '2-digit', timeZone: preference.timeZone,
  }).format(preference.nextDueAt) : null;

  return <Card variant="elevated" style={[styles.actionCard, style]}>
    <View style={styles.row}>
      <CalendarDays size={17} color={p.accent} />
      <Label style={styles.strong}>Weekly check-in</Label>
    </View>
    <View style={styles.agreementCopy}>
      {!!preference?.weeklyDaysTarget && <Label variant="muted">{preference.weeklyDaysTarget} practice days each week</Label>}
      <Label variant="muted">{checkInTime ? `${checkInTime} · ${channel}` : 'Off'}</Label>
    </View>
    <ProgressAction label="Change check-in" onPress={() => {
      const go = () => router.push('/settings');
      if (onNavigate) onNavigate(go);
      else go();
    }} />
  </Card>;
}

function ProgressAction({ label, onPress }: { label: string; onPress: () => void }) {
  const p = useColors();
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.row, styles.action, pressed && { opacity: 0.7 }]}>
    <Label color={p.accent} style={styles.strong}>{label}</Label>
    <ArrowRight size={16} color={p.accent} />
  </Pressable>;
}

export function mainChatPlanningDestination(adjusting: boolean, focus?: string): Href {
  const chatDraft = adjusting
    ? focus ? `Can we adjust my Learning Plan for “${focus}”?` : 'Can we adjust my Learning Plan?'
    : 'Can you help me make a Learning Plan?';
  return { pathname: '/home', params: { chatDraft } };
}

export function LanguageLevelCard({ level, onNavigate, style }: {
  level: LearningOverview['level'];
  onNavigate?: (action: () => void) => void;
  style?: ViewStyle;
}) {
  const router = useRouter();
  const p = useColors();
  const { profile } = useL2();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const copy = (id: AdaptiveCopyId) => resolveAdaptivePhrase(id, profile?.learningLanguage ?? 'it', profile?.proficiencyLevel ?? 0).text;
  const title = (proficiency: number) => PROFICIENCY_LEVELS.find(item => item.id === proficiency)?.title ?? PROFICIENCY_LEVELS[0].title;
  const assessmentAvailable = profile?.learningLanguage === 'it' && FEATURES.ITALIAN_EXAMINATIONS_ENABLED;
  const completedLevel = level.assessmentReady || level.isMaxLevel;
  const StatusIcon = completedLevel ? CheckCircle2 : LockKeyhole;
  const status = level.isMaxLevel ? 'level.complete' : level.assessmentReady ? 'level.assessmentReady' : 'level.assessmentLocked';
  const readiness = <View style={[styles.section, wide && styles.readinessColumn]}>
    <View style={[styles.readinessHeader, wide && styles.readinessHeaderWide]}>
      <Label variant="caption" style={styles.micro}>{copy('level.readiness')}</Label>
      <Label style={styles.percent}>{level.readiness}%</Label>
    </View>
    <ProgressMeter label="Level readiness" value={level.readiness} />
  </View>;
  return <Card variant="elevated" style={[styles.levelCard, style]}>
    <View style={[styles.row, styles.levelHeader]}>
      <View style={[styles.row, styles.levelHeading]}>
        <Milestone size={16} color={p.accent} />
        <Label style={styles.strong}>{copy('level.title')}</Label>
      </View>
      {assessmentAvailable ? <Button label="Check my level" variant="secondary" style={styles.smallButton} onPress={() => {
        const go = () => router.push('/assessment');
        if (onNavigate) onNavigate(go);
        else go();
      }} />
        : <View style={[styles.row, styles.assessmentStatus, { backgroundColor: completedLevel ? p.successSoft : p.mutedSurface }]}>
          <StatusIcon size={14} color={completedLevel ? p.onSuccessSoft : p.muted} />
          <Label variant="caption" color={completedLevel ? p.onSuccessSoft : p.muted} style={styles.badgeText}>{copy(status)}</Label>
        </View>}
    </View>
    {!wide && !level.isMaxLevel && readiness}
    <View style={[styles.levels, wide && styles.levelsWide]}>
      <View style={[styles.fill, styles.levelColumn]}>
        <Label variant="caption" style={styles.micro}>{copy('level.current')}</Label>
        <Label style={styles.strong}>{proficiencyBand(level.currentLevel)} · {title(level.currentLevel)}</Label>
      </View>
      {wide && !level.isMaxLevel && readiness}
      {!level.isMaxLevel && <View style={[styles.fill, styles.levelColumn, !wide && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: p.border, paddingLeft: 14 }]}>
        <Label variant="caption" style={[styles.micro, wide && styles.nextWide]}>{copy('level.next')}</Label>
        <Label variant="muted" style={wide && styles.nextWide}>{proficiencyBand(level.nextLevel)} · {title(level.nextLevel)}</Label>
      </View>}
    </View>
    {level.isMaxLevel && <Label variant="muted">Highest range reached</Label>}
  </Card>;
}

export function PlanningOverview({ learningProfileId, onNavigate, onPlanning }: {
  learningProfileId: Id<'learningProfiles'>;
  onNavigate?: (action: () => void) => void;
  onPlanning?: (followUp?: PlanningFollowUp) => void;
}) {
  const router = useRouter();
  const p = useColors();
  const { profile } = useL2();
  const snapshot = useQuery(api.domains.learning_plan.planning_interface.get, { learningProfileId, includeConversation: false });
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'the language';
  const agreed = snapshot?.agreement?.agreed;
  function open(followUp?: PlanningFollowUp) {
    const go = () => {
      if (FEATURES.CHAT_AGENT_HARNESS_V2_ENABLED && (!followUp || followUp.intent === 'adjust')) {
        const focus = agreed?.commitments?.find(item => item.id === followUp?.commitmentId)?.title
          ?? agreed?.goals.find(item => item.id === followUp?.goalId)?.title;
        goToTab(mainChatPlanningDestination(!!agreed || followUp?.intent === 'adjust', focus));
      } else if (onPlanning) onPlanning(followUp);
      else router.setParams({
        view: 'planning', planGoal: followUp?.goalId, planCommitment: followUp?.commitmentId, planIntent: followUp?.intent,
      });
    };
    if (onNavigate) onNavigate(go);
    else go();
  }

  return agreed ? <PlanSummary plan={agreed} attempts={snapshot?.attempts} onFollowUp={open} onTalk={() => open()} /> :
    <View style={[styles.row, styles.planPrompt]}>
      <View style={[styles.row, styles.fill]}>
        <Target size={16} color={p.accent} />
        <Label style={[styles.fill, styles.strong]}>What should {language} make possible?</Label>
      </View>
      <Button label={snapshot?.agreement ? 'Continue planning' : 'Plan with L2'} style={styles.smallButton}
        disabled={!snapshot} onPress={() => open()} />
    </View>;
}

export function CatchUpProgress({ learningProfileId, onNavigate, onCatchUp, style }: {
  learningProfileId: Id<'learningProfiles'>;
  onNavigate?: (action: () => void) => void;
  onCatchUp?: (settings: boolean) => void;
  style?: ViewStyle;
}) {
  const router = useRouter();
  const p = useColors();
  const { profile } = useL2();
  const data = useCatchUpJourney(learningProfileId);
  if (!data) return null;
  const { journey, unlocked, canStart } = data;
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'the language';
  function open(settings = false) {
    const go = () => onCatchUp ? onCatchUp(settings) : router.push({
      pathname: '/catch-up', params: { catchUpProfile: learningProfileId, mode: settings ? 'settings' : undefined },
    });
    if (onNavigate) onNavigate(go);
    else go();
  }
  const suffix = journey?.status === 'paused' ? ' · Paused'
    : journey?.status === 'completed' ? ' · Complete' : journey?.expired || journey?.status === 'ended' ? ' · Ended' : '';
  return <Card variant="elevated" style={[styles.actionCard, style]}>
    <View style={[styles.row, styles.journeyHeader]}>
      <View style={[styles.journeyIcon, { backgroundColor: p.accentSurface }]}>
        <MessageCircle size={20} color={p.accent} />
        {!journey && !unlocked && <View style={[styles.journeyLock, { backgroundColor: p.card }]}>
          <LockKeyhole size={13} color={p.muted} />
        </View>}
      </View>
      <View style={[styles.fill, styles.levelColumn]}>
        <Label style={[styles.strong, styles.journeyTitle]}>Your day, in {language}</Label>
        <Label variant="muted">{journey ? `${journey.completedDays}/${journey.targetDays} days${suffix}`
          : unlocked ? 'Make room for a little conversation.' : 'Finish one of today’s activities to unlock it.'}</Label>
      </View>
      {journey && <IconButton label="Journey settings" icon={Settings2} onPress={() => open(true)} size={17} />}
    </View>
    {(!journey && unlocked || canStart) && <ProgressAction label={journey ? 'Catch up' : 'Start'} onPress={() => open()} />}
  </Card>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  fill: { flex: 1, minWidth: 0 },
  section: { gap: 8 },
  strong: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20 },
  percent: { fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 26, fontVariant: ['tabular-nums'] },
  micro: { fontFamily: 'Inter-SemiBold', fontSize: 11, lineHeight: 15, letterSpacing: 0.88, textTransform: 'uppercase' },
  levelCard: { gap: 14 },
  levelHeader: { flexWrap: 'wrap', justifyContent: 'space-between' },
  levelHeading: { flexShrink: 1 },
  levelColumn: { gap: 4 },
  levels: { flexDirection: 'row', gap: 14 },
  levelsWide: { alignItems: 'flex-end', gap: 10 },
  readinessColumn: { flex: 0.9, minWidth: 0 },
  readinessHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 4 },
  readinessHeaderWide: { flexWrap: 'wrap', justifyContent: 'center' },
  nextWide: { textAlign: 'right' },
  assessmentStatus: { gap: 5, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999 },
  badgeText: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16 },
  smallButton: { minHeight: 36, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12, marginLeft: 'auto' },
  planPrompt: { paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  actionCard: { justifyContent: 'space-between' },
  action: { minHeight: 36, alignSelf: 'flex-start', marginTop: 'auto' },
  agreementCopy: { gap: 2 },
  batteryToggle: { minHeight: 36 },
  consistency: { marginTop: 8 },
  axis: { fontSize: 10, lineHeight: 14 },
  weekMark: { position: 'absolute', left: 0, width: 60, minWidth: 60 },
  weekMarkEnd: { left: undefined, right: 0, textAlign: 'right' },
  journeyHeader: { gap: 12, alignItems: 'flex-start' },
  journeyIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  journeyLock: { position: 'absolute', right: -3, bottom: -3, padding: 3, borderRadius: 12 },
  journeyTitle: { fontSize: 16, lineHeight: 22 },
});
