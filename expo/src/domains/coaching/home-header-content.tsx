import { Image } from 'expo-image';
import { BatteryCharging, SunMedium } from 'lucide-react-native';
import { Platform, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Label, useColors } from '@/components/ui';
import { batteryColor, ConsistencyHeatmap, ProgressMeter } from '@/domains/learning-plan/learning-progress';
import { selectConsistencyMessage } from '@l2/domains/coaching/chat-home-model';
import { formatNextSessionStart } from '@l2/domains/coach-access/availability-presentation';
import type { CoachAvailability, HomeData } from './coach-home';

export function todayAvailability(availability: CoachAvailability | undefined) {
  if (availability === undefined) return 'Loading Coach availability…';
  if (!availability) return 'Coach availability is unavailable.';
  if (availability.accessMode === 'unrestricted' || availability.state === 'available') return 'L2 is fully available now.';
  const next = availability.nextAppointment?.startAt;
  return next ? `Next full session ${formatNextSessionStart(next)}.` : 'Check your weekly practice times.';
}

export function TodayHeader({ day, compact }: { day?: string; compact: boolean }) {
  const colors = useColors();
  return <View style={styles.heading}>
    <View style={[styles.dayIcon, { backgroundColor: colors.warningSoft }]}>
      <SunMedium size={20} color={colors.onWarningSoft} />
    </View>
    <Label style={[styles.title, compact && styles.compactTitle]}>Your day</Label>
    {day && <Label variant="caption" style={styles.day}>{day}</Label>}
  </View>;
}

export function TodaySummary({ now, compact, progress, count, color }: {
  now: number; compact: boolean; progress: number; count: string; color: string;
}) {
  const colors = useColors();
  const hour = new Date(now).getHours();
  const landscape = hour >= 5 && hour < 11 ? require('../../../../public/images/today-morning.png')
    : hour >= 11 && hour < 17 ? require('../../../../public/images/today-daytime.png')
      : hour >= 17 && hour < 21 ? require('../../../../public/images/today-evening.png')
        : require('../../../../public/images/today-night.png');
  const size = compact ? 68 : 82;
  const circumference = 2 * Math.PI * 31;
  const sky = Platform.OS === 'web' ? {
    backgroundImage: `linear-gradient(145deg, color-mix(in oklch, ${colors.warningSoft} 38%, ${colors.card}), color-mix(in oklch, ${colors.accentSurface} 34%, ${colors.card}))`,
  } as ViewStyle : undefined;
  return <View accessibilityLabel={`Today’s progress. ${count}`} style={[styles.summary, compact && styles.compactSummary,
    { borderColor: colors.border, backgroundColor: colors.card }, sky]}>
    <Image source={landscape} accessible={false} alt="" style={styles.landscape} contentFit="contain" contentPosition="bottom" />
    <View style={[styles.summaryRing, { width: size, height: size, top: compact ? 18 : 22, left: compact ? 18 : 24 }]}>
      <Svg width={size} height={size} viewBox="0 0 72 72" style={StyleSheet.absoluteFill} accessible={false}>
        <Circle cx={36} cy={36} r={31} fill="none" stroke={colors.muted} strokeOpacity={.18} strokeWidth={5} />
        {progress > 0 && <Circle cx={36} cy={36} r={31} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round"
          strokeDasharray={[circumference, circumference]} strokeDashoffset={circumference * (1 - progress)} transform="rotate(-90 36 36)" />}
      </Svg>
      <Label style={[styles.count, compact && styles.compactTitle]}>{count}</Label>
      <Label variant="caption" style={styles.countLabel}>{progress === 1 ? 'done' : 'today'}</Label>
    </View>
  </View>;
}

export function ConsistencyHeading({ data, title, batteryLabel }: { data?: HomeData; title: string; batteryLabel: string }) {
  const colors = useColors();
  const battery = data ? Math.round(data.learningPlan.languageBattery) : undefined;
  const message = data && selectConsistencyMessage({
    activeDaysThisWeek: data.learningPlan.heatmap.slice(-7).filter(value => value > 0).length,
    battery: battery ?? 0,
    daysSinceActivity: data.daysSinceActivity,
  });
  const color = batteryColor(battery ?? 0, colors);
  return <View style={[styles.heading, styles.consistencyHeading]}>
    <BatteryCharging size={20} color={color} />
    <View style={styles.copy}>
      <Label variant="heading" color={color}>{title}</Label>
      <Label variant="caption" style={styles.message}>{message ?? 'Loading your consistency…'}</Label>
    </View>
    {battery !== undefined && <View style={styles.charge}>
      <Label style={styles.chargeValue}>{battery}%</Label>
      <Label variant="caption" style={styles.chargeLabel}>{batteryLabel}</Label>
    </View>}
  </View>;
}

export function ConsistencyHistory({ data, caption }: { data: HomeData; caption: string }) {
  const colors = useColors();
  const { languageBattery, heatmap } = data.learningPlan;
  return <View>
    <ProgressMeter label="Language Battery" value={languageBattery} color={batteryColor(Math.round(languageBattery), colors)} height={6} />
    <ScrollView horizontal style={styles.heatmap} showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.heatmapContent}>
      <ConsistencyHeatmap heatmap={heatmap} history />
    </ScrollView>
    <Label variant="caption" style={styles.caption}>{caption}</Label>
  </View>;
}

const styles = StyleSheet.create({
  heading: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dayIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19 },
  title: { fontFamily: 'Inter-Bold', fontSize: 19, lineHeight: 24, letterSpacing: -.48 },
  compactTitle: { fontSize: 17, lineHeight: 22 },
  day: { marginLeft: 'auto', fontFamily: 'Inter-SemiBold', fontSize: 12 },
  summary: { minHeight: 176, borderWidth: 1, borderRadius: 18, overflow: 'hidden', marginBottom: 22 },
  compactSummary: { minHeight: 152, borderRadius: 16, marginBottom: 16 },
  landscape: { position: 'absolute', width: '100%', aspectRatio: 3, bottom: 0, left: 0 },
  summaryRing: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 24, letterSpacing: -.7, fontVariant: ['tabular-nums'] },
  countLabel: { marginTop: 5, fontSize: 10, lineHeight: 12, fontFamily: 'Inter-SemiBold' },
  consistencyHeading: { alignItems: 'flex-start' },
  copy: { flex: 1, minWidth: 0 },
  message: { marginTop: 5, fontSize: 13, lineHeight: 19.5 },
  charge: { alignItems: 'flex-end' },
  chargeValue: { fontFamily: 'Inter-Bold', fontSize: 22, lineHeight: 26, fontVariant: ['tabular-nums'] },
  chargeLabel: { fontSize: 10 },
  heatmap: { flexGrow: 0, marginTop: 24 },
  heatmapContent: { flexGrow: 1 },
  caption: { marginTop: 16 },
});
