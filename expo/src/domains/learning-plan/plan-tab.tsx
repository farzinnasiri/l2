import { useQuery } from 'convex/react';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { CollectionHeader, CollectionPaper } from '@/components/collection-header';
import { Label, useColors } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { uiLayout } from '@/theme/layout';
import { radius, space, useLayoutClass } from '@/theme/tokens';
import { ChallengeList } from '@/domains/practice/practice-challenges';
import { LanguageLevelCard, WeekProgress, type LearningOverview } from './learning-progress';
import { LockInCard, useLockIn } from './lock-in-card';
import { PlanChangeNote } from './plan-change-note';
import { TodayActivities } from './today-activities';

export function PlanTab({ learningProfileId, overview, onAddTime }: {
  learningProfileId: Id<'learningProfiles'>;
  overview: LearningOverview | undefined;
  onAddTime: () => void;
}) {
  const { wide } = useLayoutClass();
  const lockIn = useLockIn(learningProfileId);
  const [browsing, setBrowsing] = useState(false);
  const lockedIn = lockIn?.status === 'active';
  const loaded = overview && lockIn !== undefined;
  const lockInCard = lockIn ? <LockInCard learningProfileId={learningProfileId} lockIn={lockIn} compact={!wide}
    onChooseChallenge={() => setBrowsing(true)} /> : null;
  const todaySummary = overview && <TodaySummary overview={overview} />;
  const todayActivities = overview && <>
    <TodayPlanChanges learningProfileId={learningProfileId} />
    <TodayActivities learningProfileId={learningProfileId} overview={overview} onAddTime={onAddTime} activitiesFirst={!wide} />
  </>;
  const challenges = lockIn !== undefined && !lockedIn && <Section title="Challenges">
    <ChallengeList learningProfileId={learningProfileId} limit={3} onSeeAll={() => setBrowsing(true)} />
  </Section>;
  const stats = <>
    {overview && !lockedIn && <WeekProgress overview={overview} />}
    {overview && <LanguageLevelCard level={overview.level} />}
  </>;
  const loading = <Label variant="muted">Loading today’s plan…</Label>;
  return <View style={styles.screen}>
    <CollectionPaper />
    <CollectionHeader title="Plan" width={wide ? WIDE_LANE : undefined} />
    <ScrollView style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <View style={[styles.lane, wide && styles.wideLane]}>
        {!loaded ? loading : wide ? <>
          <View style={styles.column}><View style={styles.section}>{todaySummary}{todayActivities}</View>{stats}</View>
          <View style={styles.column}>{lockInCard}{challenges}</View>
        </> : <>
          <View style={styles.section}>{todayActivities}{todaySummary}{lockInCard}</View>
          {challenges}{stats}
        </>}
      </View>
    </ScrollView>
    <Sheet open={browsing} title="Challenges" variant="adaptive" maxWidth={640} onClose={() => setBrowsing(false)}>
      <View style={styles.catalogue}>
        <ChallengeList learningProfileId={learningProfileId} onDone={() => setBrowsing(false)} />
      </View>
    </Sheet>
  </View>;
}

function TodayPlanChanges({ learningProfileId }: { learningProfileId: Id<'learningProfiles'> }) {
  const changes = useQuery(api.domains.learning_plan.plan_changes_interface.listToday, { learningProfileId });
  const shown = changes?.filter(change => change.status === 'applied') ?? [];
  if (!shown.length) return null;
  return <View style={styles.changes}>{shown.map(change => <PlanChangeNote key={change.id} change={change} />)}</View>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.section}>
    <Label variant="caption" style={styles.sectionTitle}>{title}</Label>
    {children}
  </View>;
}

export function TodaySummary({ overview }: { overview: LearningOverview }) {
  const colors = useColors();
  const { compact } = useLayoutClass();
  const plan = overview.plan;
  const ready = Boolean(plan && !plan.needsPublish);
  const done = plan?.completedCount ?? 0;
  const total = plan?.totalCount ?? 0;
  const progress = !ready ? 0 : total === 0 ? 1 : Math.min(1, done / total);
  const hour = new Date().getHours();
  const landscape = hour >= 5 && hour < 11 ? require('../../../assets/images/today-morning.png')
    : hour >= 11 && hour < 17 ? require('../../../assets/images/today-daytime.png')
      : hour >= 17 && hour < 21 ? require('../../../assets/images/today-evening.png')
        : require('../../../assets/images/today-night.png');
  const size = compact ? 68 : 82;
  const circumference = 2 * Math.PI * 31;
  const ring = progress >= 1 ? colors.success : colors.accent;
  const day = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${overview.localDate}T12:00:00Z`));
  const sky = Platform.OS === 'web' ? {
    backgroundImage: `linear-gradient(145deg, color-mix(in oklch, ${colors.warningSoft} 38%, ${colors.card}), color-mix(in oklch, ${colors.accentSurface} 34%, ${colors.card}))`,
  } as ViewStyle : undefined;
  return <View accessibilityLabel={ready ? `${day}. ${done} of ${total} activities done` : day}
    style={[styles.summary, { borderColor: colors.border, backgroundColor: colors.card }, sky]}>
    <Image source={landscape} accessible={false} alt="" style={styles.landscape} contentFit="contain" contentPosition="bottom" />
    <View style={styles.summaryRow}>
      <View style={[styles.ring, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox="0 0 72 72" style={StyleSheet.absoluteFill} aria-hidden>
          <Circle cx={36} cy={36} r={31} fill="none" stroke={colors.muted} strokeOpacity={.18} strokeWidth={5} />
          {progress > 0 && <Circle cx={36} cy={36} r={31} fill="none" stroke={ring} strokeWidth={5} strokeLinecap="round"
            strokeDasharray={[circumference, circumference]} strokeDashoffset={circumference * (1 - progress)} transform="rotate(-90 36 36)" />}
        </Svg>
        <Label style={styles.count}>{ready ? `${done}/${total}` : '–'}</Label>
      </View>
      <View style={styles.summaryCopy}>
        <Label style={styles.day}>{day}</Label>
        <Label variant="caption">{!ready ? 'Getting today ready' : progress >= 1 ? 'You’re done for today'
          : `${total - done} ${total - done === 1 ? 'activity' : 'activities'} to go`}</Label>
      </View>
    </View>
  </View>;
}

const WIDE_LANE = 1040;

const styles = StyleSheet.create({
  changes: { gap: 8 },
  screen: { flex: 1 },
  content: { paddingHorizontal: uiLayout.mobileGutter, paddingBottom: space.xxl },
  lane: { width: '100%', maxWidth: uiLayout.collectionWidth - 2 * uiLayout.mobileGutter, alignSelf: 'center', gap: space.xl },
  wideLane: { maxWidth: WIDE_LANE, flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0, gap: space.xl },
  section: { gap: space.sm },
  sectionTitle: { fontFamily: 'Inter-SemiBold', paddingHorizontal: space.xs },
  catalogue: { gap: space.sm },
  summary: { minHeight: 152, borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  landscape: { position: 'absolute', width: '100%', aspectRatio: 3, bottom: 0, left: 0 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg },
  ring: { alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 24, letterSpacing: -.7, fontVariant: ['tabular-nums'] },
  summaryCopy: { flex: 1, minWidth: 0, gap: 2 },
  day: { fontFamily: 'Inter-SemiBold', fontSize: 17, lineHeight: 22 },
});
