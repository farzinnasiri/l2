import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { Label, useColors } from './ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';

export function Choice({ label, detail, selected, onPress, disabled, accessibilityLabel }: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const p = useColors();
  const play = useInteractionSound();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected, disabled }}
      disabled={disabled} onPress={() => { play(); onPress(); }}
      style={({ pressed }) => [styles.choice, {
        opacity: disabled ? 0.45 : pressed ? 0.78 : 1,
        backgroundColor: selected ? p.accentSoft : p.card, borderColor: selected ? p.accent : p.border,
      }]}>
      <View style={styles.copy}>
        <Label>{label}</Label>
        {!!detail && <Label variant="caption">{detail}</Label>}
      </View>
      {selected && <Check size={18} color={p.accent} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choice: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderRadius: 12 },
  copy: { flex: 1, gap: 3 },
});
