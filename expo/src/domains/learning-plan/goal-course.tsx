import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { destinationById, minutesInWords, monthInWords } from '@shared/learning-profile/goal';
import { Card, Label, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { ProgressMeter, type LearningOverview } from './learning-progress';

function courseInWords({ status, minutesPerDay, minutesPerDayFromHere }: LearningOverview['goal']) {
  if (status === 'reached') return 'You got there. Choose where to go next.';
  if (status === 'date_passed') return 'The date has passed. Choose a new one.';
  if (status === 'behind') return `A little behind. ${minutesInWords(minutesPerDayFromHere ?? minutesPerDay)} a day gets you there on time.`;
  return `On course with ${minutesInWords(minutesPerDay)} a day.`;
}

export function GoalCourse({ goal }: { goal: LearningOverview['goal'] }) {
  const p = useColors();
  const { label } = destinationById(goal.destination);
  const date = monthInWords(goal.targetDate);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Your goal: ${label} by ${date}. ${courseInWords(goal)}`}
    onPress={() => { haptic('light'); router.push({ pathname: '/settings', params: { edit: 'goal' } }); }}
    style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
    <Card style={styles.card}>
      <View style={styles.row}>
        <Label style={styles.label}>{label}</Label>
        <Label variant="muted">{date}</Label>
        <ChevronRight size={16} color={p.muted} />
      </View>
      <ProgressMeter label="Way to your goal" value={goal.share * 100} color={goal.status === 'behind' ? p.warning : p.accent} height={10} />
      <Label variant="muted">{courseInWords(goal)}</Label>
    </Card>
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { flex: 1, fontFamily: 'Inter-SemiBold' },
});
