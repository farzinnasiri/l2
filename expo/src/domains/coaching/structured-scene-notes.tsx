import { Check, ChevronRight, CircleDashed, CircleDotDashed } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Label, useColors } from '@/components/ui';
import type { SceneStructure, ScenePractisedPoint } from '@shared/scene-description/model';
import type { SceneTeachingPoint } from '@shared/scene-description/teaching';

const STATUS = {
  open: { label: 'Needs another go', icon: CircleDashed },
  helped: { label: 'With help', icon: CircleDotDashed },
  independent: { label: 'On your own', icon: Check },
} as const;

/** One language point and how far the learner got with it. Used during the scene and in its review. */
export function ScenePoint({ point, live }: { point: ScenePractisedPoint; live?: boolean }) {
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

/** Beside the conversation on a wide window: what's being worked on, and the structures this picture calls for. */
export function SceneNotes({ points, structures, onOpenStructure }: {
  points: SceneTeachingPoint[]; structures: SceneStructure[]; onOpenStructure?: (index: number) => void;
}) {
  const colors = useColors();
  const latestFirst = [...points].sort((left, right) => right.lastTurn - left.lastTurn);
  return <>
    {latestFirst.length > 0 && <Card style={styles.card}>
      <Label style={styles.strong}>What you’re working on</Label>
      {latestFirst.map(point => <ScenePoint key={point.label} point={point} live />)}
    </Card>}
    {structures.length > 0 && <Card style={styles.card}>
      <Label style={styles.strong}>Useful for this picture</Label>
      {structures.map((structure, index) => <Pressable key={structure.name} accessibilityRole="button" disabled={!onOpenStructure}
        accessibilityLabel={`${structure.name}: ${structure.pattern}`} onPress={() => onOpenStructure?.(index)}
        style={({ pressed }) => [styles.structure, pressed && styles.pressed]}>
        <View style={styles.copy}>
          <Label variant="muted">{structure.name}</Label>
          <Label>{structure.pattern}</Label>
        </View>
        {onOpenStructure && <ChevronRight size={16} color={colors.muted} />}
      </Pressable>)}
    </Card>}
  </>;
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  strong: { fontFamily: 'Inter-SemiBold' },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  icon: { height: 23, justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  status: { lineHeight: 23 },
  structure: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: .6 },
});
