import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { Id } from '@backend/_generated/dataModel';
import { CollectionHeader, CollectionPaper } from '@/components/collection-header';
import { Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { uiLayout } from '@/theme/layout';
import { radius, space, useLayoutClass } from '@/theme/tokens';
import { ChallengeList } from '@/domains/practice/practice-challenges';
import { LanguageLevelCard, WeekProgress, type LearningOverview } from './learning-progress';
import { LockInCard, useLockIn, type LockIn } from './lock-in-card';
import { TodayActivities } from './today-activities';

/**
 * The Plan tab. During a lock-in it is the Challenge: the deadline, the path,
 * and today's block. Without one it is maintenance: a light daily plan, the
 * Language Battery, and the challenges to lock in to next.
 * See docs/product/lock-in-challenges.md.
 */
export function PlanTab({ learningProfileId, overview, onAddTime }: {
  learningProfileId: Id<'learningProfiles'>;
  overview: LearningOverview | undefined;
  onAddTime: () => void;
}) {
  const { wide } = useLayoutClass();
  const { profile } = useL2();
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'language';
  const lockIn = useLockIn(learningProfileId);
  const lockedIn = lockIn?.status === 'active';
  const loaded = overview && lockIn !== undefined;
  const lockInCard = lockIn ? <LockInCard learningProfileId={learningProfileId} lockIn={lockIn} /> : null;
  const todayWork = overview && lockIn !== undefined ? <>
    <TodaySummary overview={overview} lockIn={lockedIn ? lockIn : null} />
    <TodayActivities learningProfileId={learningProfileId} overview={overview} onAddTime={onAddTime} />
  </> : null;
  const challenges = lockIn !== undefined && !lockedIn && <Section title="Lock in">
    <Label variant="muted" style={styles.sectionIntro}>
      Daily practice keeps your {language} warm. Learning happens in a lock-in: a few days, a daily block, a deadline and a final test.
    </Label>
    <ChallengeList learningProfileId={learningProfileId} limit={3} />
  </Section>;
  const stats = <>
    {/* During a lock-in the deadline is the pressure; the battery is for maintenance. */}
    {overview && !lockedIn && <WeekProgress overview={overview} />}
    {overview && <LanguageLevelCard level={overview.level} />}
  </>;
  const loading = <Label variant="muted">Loading today’s plan…</Label>;
  // Wide: today's work and progress on the left; the Challenge, or what to lock
  // in to next, on the right, so neither column runs on alone. Phones read top down.
  return <View style={styles.screen}>
    <CollectionPaper />
    <CollectionHeader title="Plan" width={wide ? WIDE_LANE : undefined} />
    <ScrollView style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <View style={[styles.lane, wide && styles.wideLane]}>
        {!loaded ? loading : wide ? <>
          <View style={styles.column}><View style={styles.section}>{todayWork}</View>{stats}</View>
          <View style={styles.column}>{lockInCard}{challenges}</View>
        </> : <>
          <View style={styles.section}>{lockInCard}{todayWork}</View>
          {challenges}{stats}
        </>}
      </View>
    </ScrollView>
  </View>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.section}>
    <Label variant="caption" style={styles.sectionTitle}>{title}</Label>
    {children}
  </View>;
}

/** Today's landscape with the day's count, in the light of the learner's hour. */
export function TodaySummary({ overview, lockIn }: { overview: LearningOverview; lockIn: LockIn | null }) {
  const colors = useColors();
  const { compact } = useLayoutClass();
  const plan = overview.plan;
  const ready = Boolean(plan && !plan.needsPublish);
  const done = plan?.completedCount ?? 0;
  const total = plan?.totalCount ?? 0;
  const progress = !ready ? 0 : total === 0 ? 1 : Math.min(1, done / total);
  const hour = new Date().getHours();
  const landscape = hour >= 5 && hour < 11 ? require('../../../../public/images/today-morning.png')
    : hour >= 11 && hour < 17 ? require('../../../../public/images/today-daytime.png')
      : hour >= 17 && hour < 21 ? require('../../../../public/images/today-evening.png')
        : require('../../../../public/images/today-night.png');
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
          : `${total - done} ${total - done === 1 ? 'activity' : 'activities'} to go`}{lockIn ? '' : ' · maintenance'}</Label>
      </View>
    </View>
  </View>;
}

const WIDE_LANE = 1040;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: uiLayout.mobileGutter, paddingBottom: space.xxl },
  lane: { width: '100%', maxWidth: uiLayout.collectionWidth - 2 * uiLayout.mobileGutter, alignSelf: 'center', gap: space.xl },
  wideLane: { maxWidth: WIDE_LANE, flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0, gap: space.xl },
  section: { gap: space.sm },
  sectionTitle: { fontFamily: 'Inter-SemiBold', paddingHorizontal: space.xs },
  sectionIntro: { paddingHorizontal: space.xs },
  summary: { minHeight: 152, borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  landscape: { position: 'absolute', width: '100%', aspectRatio: 3, bottom: 0, left: 0 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg },
  ring: { alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 24, letterSpacing: -.7, fontVariant: ['tabular-nums'] },
  summaryCopy: { flex: 1, minWidth: 0, gap: 2 },
  day: { fontFamily: 'Inter-SemiBold', fontSize: 17, lineHeight: 22 },
});
