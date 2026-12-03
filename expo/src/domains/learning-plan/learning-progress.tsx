import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { BatteryCharging, CheckCircle2, LockKeyhole, Milestone } from 'lucide-react-native';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { FEATURES } from '@l2/constants/features';
import { resolveAdaptivePhrase, type AdaptiveCopyId } from '@l2/domains/learning-profile/adaptive-copy';
import { proficiencyBand } from '@l2/domains/learning-profile/proficiency';
import { PROFICIENCY_LEVELS } from '@l2/domains/learning-profile/profile-options';
import { useLearningDate } from './use-learning-clock';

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

/** How warm the language is: the Language Battery and when the learner last showed up. */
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
  </Card>;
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
