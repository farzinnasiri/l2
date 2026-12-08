import { useMutation } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReturnType } from 'convex/server';
import { Shuffle } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import { Button, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';

export type PlanChange = FunctionReturnType<typeof api.domains.learning_plan.plan_changes_interface.listToday>[number];

export function planChangeText(change: Pick<PlanChange, 'before' | 'after' | 'note' | 'status'>) {
  return change.status === 'undone'
    ? `Change undone. ${change.before} is back on today's plan.`
    : `L2 changed today's plan: ${change.after} instead of ${change.before}. ${change.note}`;
}

export function PlanChangeNote({ change }: { change: PlanChange }) {
  const colors = useColors();
  const play = useInteractionSound();
  const undo = useMutation(api.domains.learning_plan.plan_changes_interface.undo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const undone = change.status === 'undone';

  async function undoChange() {
    setBusy(true);
    setError(undefined);
    try {
      await undo({ changeId: change.id });
      play('interaction.confirm');
    } catch (cause) {
      play('notification.error');
      setError(cause instanceof ConvexError && typeof cause.data === 'string' ? cause.data : 'Couldn’t undo this change. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return <View style={[styles.note, { borderColor: colors.border, backgroundColor: colors.card }]}>
    <View style={styles.row}>
      <View accessible accessibilityLabel={planChangeText(change)} style={styles.copy}>
        <View style={styles.heading}>
          <Shuffle size={14} color={colors.muted} />
          <Label variant="muted">{undone ? 'Change undone' : 'Plan changed'}</Label>
        </View>
        <Label>{undone ? `${change.before} is back` : `${change.after} instead of ${change.before}`}</Label>
        {!undone && !!change.note && <Label variant="muted">{change.note}</Label>}
      </View>
      {change.canUndo && <Button label={busy ? 'Undoing…' : 'Undo'} variant="ghost" disabled={busy} onPress={() => void undoChange()} />}
    </View>
    {!!error && <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label>}
  </View>;
}

const styles = StyleSheet.create({
  note: { gap: 6, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, maxWidth: 420 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
