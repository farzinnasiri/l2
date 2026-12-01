import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { ArrowRight, BatteryCharging, CalendarDays, CheckCircle2, ChevronDown, Flag, LockKeyhole, MessageCircle, Milestone, Settings2, Target } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, IconButton, Label, useColors } from '@/components/ui';
import { challengeProgressLabel } from '@/domains/vocabulary/library-challenges-tab';
import { EverydayJourneyCard } from '@/domains/vocabulary/everyday-journey-card';
import { useL2 } from '@/shell/l2-provider';
import { motionTiming } from '@/theme/motion';
import { FEATURES } from '@l2/constants/features';
import { resolveAdaptivePhrase, type AdaptiveCopyId } from '@l2/domains/learning-profile/adaptive-copy';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { proficiencyBand } from '@l2/domains/learning-profile/proficiency';
import { PROFICIENCY_LEVELS } from '@l2/domains/learning-profile/profile-options';
import { PlanSummary, type PlanningFollowUp } from './plan-summary';
import { useCatchUpJourney, useLearningDate } from './use-learning-clock';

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

export function LearningProgressCard({ learningProfileId, onNavigate, onPlanning, onCatchUp }: {
  learningProfileId: Id<'learningProfiles'>;
  onNavigate?: (action: () => void) => void;
  onPlanning?: (followUp?: PlanningFollowUp) => void;
  onCatchUp?: (settings: boolean) => void;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const p = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const overview = useLearningOverview(learningProfileId);
  const journey = useQuery(api.domains.vocabulary.everyday_journey.get,
    FEATURES.EVERYDAY_1000_ENABLED && overview ? { learningProfileId, localDate: overview.localDate } : 'skip');
  const percentage = overview ? batteryPercentage(overview.languageBattery) : undefined;
  const foundationRow = wide ? styles.foundationRow : styles.foundationStack;
  const foundationCard = wide ? styles.foundationCard : undefined;
  return <View style={wide ? styles.foundationGrid : styles.foundationStack}>
    {FEATURES.COORDINATED_LEARNING_PLAN_ENABLED && <PlanningOverview learningProfileId={learningProfileId} onNavigate={onNavigate} onPlanning={onPlanning} />}
    {(overview || FEATURES.CATCH_UP_JOURNEY_ENABLED) && <View style={foundationRow}>
      {overview && <LanguageLevelCard level={overview.level} onNavigate={onNavigate} style={foundationCard} />}
      {FEATURES.CATCH_UP_JOURNEY_ENABLED && <CatchUpProgress learningProfileId={learningProfileId} onNavigate={onNavigate}
        onCatchUp={onCatchUp} style={foundationCard} />}
    </View>}
    {(FEATURES.EVERYDAY_1000_ENABLED || FEATURES.REAL_WORLD_CHALLENGES_ENABLED) && <View style={foundationRow}>
      {FEATURES.EVERYDAY_1000_ENABLED && <EverydayJourneyCard learningProfileId={learningProfileId} journey={journey} compact style={foundationCard} />}
      <ChallengesProgress learningProfileId={learningProfileId} onNavigate={onNavigate} style={foundationCard} />
    </View>}
    <Animated.View layout={detailsLayout} style={foundationRow}>
      <TeacherAgreementProgress learningProfileId={learningProfileId} onNavigate={onNavigate} style={foundationCard} />
      <Card variant="elevated" style={foundationCard}>
        <Pressable accessibilityRole="button" accessibilityLabel={percentage === undefined ? 'Language Battery'
          : `Language Battery, ${percentage} percent, consistency`}
          accessibilityState={{ expanded, disabled: !overview }} disabled={!overview}
          onPress={() => setExpanded(value => !value)} style={[styles.row, styles.batteryToggle]}>
          <BatteryCharging size={18} color={percentage === undefined ? p.muted : batteryColor(percentage, p)} />
          <Label style={[styles.fill, styles.strong]}>Language Battery</Label>
          {percentage !== undefined && <Label style={styles.percent}>{percentage}%</Label>}
          <ChevronDown size={16} color={p.muted} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />
        </Pressable>
        {overview && percentage !== undefined && <View style={styles.section}>
          <ProgressMeter label="Language Battery" value={percentage} color={batteryColor(percentage, p)} height={6} />
          <Label variant="muted">{activityRecency(overview.daysSinceActivity)}</Label>
          {expanded && <Animated.View style={styles.section} entering={detailsFade} exiting={detailsExit}>
            <Label style={styles.strong}>Consistency</Label>
            <ConsistencyHeatmap heatmap={overview.heatmap} />
          </Animated.View>}
        </View>}
      </Card>
    </Animated.View>
    <Button label="View all progress" variant="ghost" style={styles.progressButton} onPress={() => {
      const go = () => router.push({ pathname: '/plan', params: { view: 'progress', planProfile: learningProfileId } });
      if (onNavigate) onNavigate(go);
      else go();
    }} />
  </View>;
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

export function Consistency({ overview }: { overview: LearningOverview }) {
  const p = useColors();
  const percentage = batteryPercentage(overview.languageBattery);
  return <View style={styles.section}>
    <ProgressMeter label="Language Battery" value={percentage} color={batteryColor(percentage, p)} />
    <Label style={styles.strong}>Consistency</Label>
    <Label variant="muted">{activityRecency(overview.daysSinceActivity)}</Label>
    <ConsistencyHeatmap heatmap={overview.heatmap} />
  </View>;
}

export function ConsistencyHeatmap({ heatmap, history = false }: { heatmap: number[]; history?: boolean }) {
  const p = useColors();
  const shades = [p.mutedSurface, p.accent + '26', p.accent + '4d', p.accent + '8c', p.accent];
  return <View accessible accessibilityLabel={`Learning activity in the last 16 weeks, ${heatmap.filter(value => value > 0).length} active days`}
      style={{ width: '100%', minWidth: history ? 464 : undefined, maxWidth: history ? undefined : 390 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginLeft: history ? 26 : 22, marginBottom: history ? 8 : 6 }} aria-hidden>
        {['16w ago', '12w', '8w', '4w', 'now'].map(mark => <Label key={mark} variant="caption" style={styles.axis}>{mark}</Label>)}
      </View>
      <View style={{ flexDirection: 'row', gap: history ? 8 : 6 }}>
        <View style={{ justifyContent: 'space-between', width: history ? 18 : 16 }} aria-hidden>
          {['M', '', 'W', '', 'F', '', 'S'].map((day, index) => <Label key={index} variant="caption" style={styles.axis}>{day}</Label>)}
        </View>
        <View style={{ flex: 1, flexDirection: 'row', gap: history ? 6 : 4 }} aria-hidden>
          {Array.from({ length: 16 }, (_, week) => <View key={week} style={{ flex: 1, gap: history ? 6 : 4, alignItems: history ? 'center' : undefined }}>
            {heatmap.slice(week * 7, week * 7 + 7).map((day, index) =>
              <View key={index} style={{ aspectRatio: 1, width: history ? 16 : undefined,
                borderRadius: history ? 4 : 3, backgroundColor: shades[day] ?? p.mutedSurface }} />)}
          </View>)}
        </View>
      </View>
    </View>;
}

export function LearningProgress({ learningProfileId, overview }: { learningProfileId: Id<'learningProfiles'>; overview: LearningOverview }) {
  const p = useColors();
  const journey = useQuery(api.domains.vocabulary.everyday_journey.get,
    FEATURES.EVERYDAY_1000_ENABLED ? { learningProfileId, localDate: overview.localDate } : 'skip');
  const { languageBattery } = overview;
  return <>
    {FEATURES.COORDINATED_LEARNING_PLAN_ENABLED && <PlanningOverview learningProfileId={learningProfileId} />}
    <ChallengesProgress learningProfileId={learningProfileId} />
    <TeacherAgreementProgress learningProfileId={learningProfileId} />
    <Card>
      <View style={styles.row}>
        <BatteryCharging size={18} color={p.accent} />
        <Label style={[styles.fill, styles.strong]}>Language Battery</Label>
        <Label style={styles.percent}>{batteryPercentage(languageBattery)}%</Label>
      </View>
      <Consistency overview={overview} />
    </Card>
    <LanguageLevelCard level={overview.level} />
    {FEATURES.CATCH_UP_JOURNEY_ENABLED && <CatchUpProgress learningProfileId={learningProfileId} />}
    {FEATURES.EVERYDAY_1000_ENABLED && <EverydayJourneyCard learningProfileId={learningProfileId} journey={journey} />}
  </>;
}

type FoundationProgressProps = {
  learningProfileId: Id<'learningProfiles'>;
  onNavigate?: (action: () => void) => void;
  style?: ViewStyle;
};

function ChallengesProgress({ learningProfileId, onNavigate, style }: FoundationProgressProps) {
  const router = useRouter();
  const p = useColors();
  const catalog = useQuery(api.domains.learning_plan.challenges_interface.listChallenges,
    FEATURES.REAL_WORLD_CHALLENGES_ENABLED ? { learningProfileId } : 'skip');
  if (!catalog?.authored.length) return null;
  const active = catalog.authored.filter(challenge => challenge.status === 'active');
  return <Card variant="elevated" style={[styles.actionCard, style]}>
    <View style={styles.row}>
      <Flag size={17} color={p.accent} />
      <Label style={styles.strong}>Challenges</Label>
    </View>
    {active.length ? active.map(challenge => (
      <View key={challenge.challengeKey} style={styles.section}>
        <Label style={styles.strong}>{challenge.title}</Label>
        <Label variant="caption">{challengeProgressLabel(challenge)}{challenge.currentStepTitle ? ` · ${challenge.currentStepTitle}` : ''}</Label>
        <ProgressMeter label={`${challenge.title} progress`} value={100 * challenge.completedSteps / challenge.totalSteps} height={4} />
      </View>
    )) : <Label variant="muted">Practice real exchanges in your Learning Language.</Label>}
    <ProgressAction label="View Challenges" onPress={() => {
      const go = () => router.push({ pathname: '/library', params: { tab: 'challenges' } });
      if (onNavigate) onNavigate(go);
      else go();
    }} />
  </Card>;
}

function TeacherAgreementProgress({ learningProfileId, onNavigate, style }: FoundationProgressProps) {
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
      <Label style={styles.strong}>Teacher Agreement</Label>
    </View>
    <View style={styles.agreementCopy}>
      {!!preference?.weeklyDaysTarget && <Label variant="muted">{preference.weeklyDaysTarget} practice days each week</Label>}
      <Label variant="muted">{checkInTime ? `${checkInTime} · ${channel}` : 'Weekly check-in is off'}</Label>
    </View>
    <ProgressAction label="Edit agreement" onPress={() => {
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

function LanguageLevelCard({ level, onNavigate, style }: {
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

function PlanningOverview({ learningProfileId, onNavigate, onPlanning }: {
  learningProfileId: Id<'learningProfiles'>;
  onNavigate?: (action: () => void) => void;
  onPlanning?: (followUp?: PlanningFollowUp) => void;
}) {
  const router = useRouter();
  const p = useColors();
  const { profile } = useL2();
  const snapshot = useQuery(api.domains.learning_plan.planning_interface.get, { learningProfileId, includeConversation: false });
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'your Learning Language';
  const agreed = snapshot?.agreement?.agreed;
  function open(followUp?: PlanningFollowUp) {
    const go = () => {
      if (FEATURES.CHAT_AGENT_HARNESS_V2_ENABLED && (!followUp || followUp.intent === 'adjust')) {
        const focus = agreed?.commitments?.find(item => item.id === followUp?.commitmentId)?.title
          ?? agreed?.goals.find(item => item.id === followUp?.goalId)?.title;
        router.push(mainChatPlanningDestination(!!agreed || followUp?.intent === 'adjust', focus));
      } else if (onPlanning) onPlanning(followUp);
      else router.push({
        pathname: '/plan', params: {
          view: 'planning', planProfile: learningProfileId, planGoal: followUp?.goalId,
          planCommitment: followUp?.commitmentId, planIntent: followUp?.intent,
        },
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

function CatchUpProgress({ learningProfileId, onNavigate, onCatchUp, style }: {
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
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'your Learning Language';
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
          : unlocked ? 'Make room for a little conversation.' : 'Complete a Learning Activity to unlock.'}</Label>
      </View>
      {journey && <IconButton label="Journey settings" icon={Settings2} onPress={() => open(true)} size={17} />}
    </View>
    {(!journey && unlocked || canStart) && <ProgressAction label={journey ? 'Catch up' : 'Start Journey'} onPress={() => open()} />}
  </Card>;
}

const detailMotion = motionTiming('ui');
const detailsFade = FadeIn.duration(detailMotion.duration).easing(detailMotion.easing).reduceMotion(ReduceMotion.System);
const detailsExit = FadeOut.duration(detailMotion.duration).easing(detailMotion.easing).reduceMotion(ReduceMotion.System);
const detailsLayout = LinearTransition.duration(detailMotion.duration).easing(detailMotion.easing).reduceMotion(ReduceMotion.System);
const styles = StyleSheet.create({
  foundationGrid: { gap: 20 },
  foundationRow: { flexDirection: 'row', gap: 20 },
  foundationStack: { gap: 14 },
  foundationCard: { flex: 1, minWidth: 0 },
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
  smallButton: { minHeight: 36, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10, marginLeft: 'auto' },
  planPrompt: { paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  actionCard: { justifyContent: 'space-between' },
  action: { minHeight: 36, alignSelf: 'flex-start', marginTop: 'auto' },
  agreementCopy: { gap: 2 },
  batteryToggle: { minHeight: 36 },
  progressButton: { alignSelf: 'center' },
  axis: { fontSize: 10, lineHeight: 14 },
  journeyHeader: { gap: 12, alignItems: 'flex-start' },
  journeyIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  journeyLock: { position: 'absolute', right: -3, bottom: -3, padding: 3, borderRadius: 10 },
  journeyTitle: { fontSize: 16, lineHeight: 22 },
});
