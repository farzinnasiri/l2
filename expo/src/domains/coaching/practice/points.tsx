import { Check, CircleDashed, CircleDotDashed } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Card, Label, useColors } from '@/components/ui';
import type { PracticePoint } from '@shared/coaching/practice';

const STATUS = {
  open: { label: 'Needs another go', icon: CircleDashed },
  helped: { label: 'With help', icon: CircleDotDashed },
  independent: { label: 'On your own', icon: Check },
} as const;

/** One language point and how far the learner got with it. The same in every practice, live and in the review. */
export function PracticePointRow({ point, live }: { point: PracticePoint; live?: boolean }) {
  const colors = useColors();
  const { label, icon: Icon } = STATUS[point.status];
  const color = point.status === 'independent' ? colors.success : point.status === 'helped' ? colors.accent : colors.muted;
  return <View style={styles.point}>
    <View style={styles.icon}><Icon size={16} strokeWidth={2.4} color={color} /></View>
    <View style={styles.copy}>
      <Label style={styles.strong}>{point.label}</Label>
      {!!point.example && <Label variant="muted">{point.example}</Label>}
    </View>
    <Label variant="caption" color={color} style={styles.status}>{live && point.status === 'open' ? 'Working on it' : label}</Label>
  </View>;
}

/** Beside the conversation on a wide window: what's being worked on right now. */
export function PracticeWorkingOn({ points }: { points: PracticePoint[] }) {
  if (!points.length) return null;
  return <Card style={styles.card}>
    <Label style={styles.strong}>What you’re working on</Label>
    {points.map((point, index) => <PracticePointRow key={`${index}-${point.label}`} point={point} live />)}
  </Card>;
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  strong: { fontFamily: 'Inter-SemiBold' },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  icon: { height: 23, justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  status: { lineHeight: 23 },
});
