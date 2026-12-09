import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Label, Waiting, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { goBack } from '@/shell/navigation';
import { useL2 } from '@/shell/l2-provider';
import { radius, space } from '@/theme/tokens';
import { proficiencyBand } from '@shared/learning-profile/proficiency';
import { ProgressMeter, WeekProgress, useLearningOverview } from './learning-progress';
import type { Id } from '@backend/_generated/dataModel';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function ProgressScreen() {
  const { learningProfileId } = useL2();
  if (!learningProfileId) return <Waiting label="Opening your progress…" />;
  return <Progress learningProfileId={learningProfileId} />;
}

function Progress({ learningProfileId }: { learningProfileId: Id<'learningProfiles'> }) {
  const router = useRouter();
  const p = useColors();
  const { profile } = useL2();
  const overview = useLearningOverview(learningProfileId);
  if (!overview) return <Waiting label="Opening your progress…" />;
  const { level, stats } = overview;
  const week = overview.heatmap.slice(-7);
  const today = new Date().getDay();
  const active = week.filter(value => value > 0).length;
  const learning = Math.max(0, stats.activeTermCount - stats.masteredTermCount);
  const fresh = Math.max(0, stats.totalTermCount - stats.activeTermCount);
  const stages = [
    { label: 'New', value: fresh, color: p.border },
    { label: 'Learning', value: learning, color: p.accent + '99' },
    { label: 'Mastered', value: stats.masteredTermCount, color: p.accent },
  ];
  return <View style={[styles.fill, { backgroundColor: p.background }]}>
    <View style={styles.nav}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => goBack('/home')}
        style={({ pressed }) => [styles.back, { backgroundColor: p.card, borderColor: p.border, opacity: pressed ? .7 : 1 }]}>
        <ChevronLeft size={24} color={p.text} />
      </Pressable>
    </View>
    <ScrollView style={styles.fill} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Label variant="title" style={styles.title}>Progress</Label>

      <View style={styles.levelRow}>
        <Text style={[styles.band, { color: p.text }]}>{proficiencyBand(level.currentLevel)}</Text>
        <View style={styles.levelCopy}>
          <Label style={styles.strong}>{level.isMaxLevel ? 'Highest range reached' : `${level.readiness}% of the way to ${proficiencyBand(level.nextLevel)}`}</Label>
          {!level.isMaxLevel && <ProgressMeter label="Level readiness" value={level.readiness} height={10} />}
        </View>
      </View>
      {profile?.learningLanguage === 'it' && <Button label="Check my level" variant="secondary" style={styles.check}
        onPress={() => { haptic('light'); router.push('/assessment'); }} />}

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Label style={styles.heading}>This week</Label>
          <Label variant="caption">{active} active {active === 1 ? 'day' : 'days'}</Label>
        </View>
        <View style={styles.bars} accessibilityLabel={`${active} active days in the last week`}>
          {week.map((value, index) => <View key={index} style={styles.barColumn}>
            <View style={[styles.bar, { height: value ? 14 + value * 16 : 6,
              backgroundColor: value ? (index === week.length - 1 ? p.text : p.accent) : p.border }]} />
            <Label variant="caption">{WEEKDAYS[(today - (week.length - 1 - index) + 70) % 7]}</Label>
          </View>)}
        </View>
        <WeekProgress overview={overview} />
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Label style={styles.heading}>Words</Label>
          <Label variant="caption">{stats.totalTermCount}</Label>
        </View>
        <View style={styles.stack}>
          {stages.filter(stage => stage.value > 0).map(stage =>
            <View key={stage.label} style={{ flex: stage.value, backgroundColor: stage.color }} />)}
        </View>
        <View style={styles.legend}>
          {stages.map(stage => <View key={stage.label} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: stage.color }]} />
            <Label style={styles.fill}>{stage.label}</Label>
            <Label style={styles.strong}>{stage.value}</Label>
          </View>)}
        </View>
        <Label variant="caption">{stats.completedReadingCount} readings finished</Label>
      </View>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  nav: { height: 52, paddingHorizontal: space.md, justifyContent: 'center' },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  content: { paddingHorizontal: 20, paddingBottom: 48, gap: space.lg, width: '100%', maxWidth: 672, alignSelf: 'center' },
  title: { fontSize: 34, lineHeight: 41, letterSpacing: -0.9 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  band: { fontFamily: 'Inter-Black', fontSize: 88, lineHeight: 92, letterSpacing: -4 },
  levelCopy: { flex: 1, gap: space.sm },
  strong: { fontFamily: 'Inter-SemiBold' },
  check: { alignSelf: 'flex-start', minHeight: 40, borderRadius: radius.pill },
  section: { gap: space.md, marginTop: space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  heading: { fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 25, letterSpacing: -0.4 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 100 },
  barColumn: { flex: 1, alignItems: 'center', gap: 6 },
  bar: { width: '100%', borderRadius: 7 },
  stack: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 },
  legend: { gap: space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
});
