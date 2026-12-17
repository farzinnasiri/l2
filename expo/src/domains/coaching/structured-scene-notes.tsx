import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Label, useColors } from '@/components/ui';
import type { SceneStructure } from '@shared/scene-description/model';
import type { SceneTeachingPoint } from '@shared/scene-description/teaching';
import { PracticeWorkingOn } from './practice/points';

/** Beside the conversation on a wide window: what's being worked on, and the structures this picture calls for. */
export function SceneNotes({ points, structures, onOpenStructure }: {
  points: SceneTeachingPoint[]; structures: SceneStructure[]; onOpenStructure?: (index: number) => void;
}) {
  const colors = useColors();
  const latestFirst = [...points].sort((left, right) => right.lastTurn - left.lastTurn);
  return <>
    <PracticeWorkingOn points={latestFirst} />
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
  copy: { flex: 1, minWidth: 0 },
  structure: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: .6 },
});
