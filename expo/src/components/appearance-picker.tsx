import { Laptop, Moon, Sun } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSystemColorScheme } from '@/theme/color-scheme';
import { THEME_COLORS, type ThemeColor } from '@l2/platform/browser/theme-colors';
import { palette, type Appearance } from '@/theme/appearance';
import { Label } from './ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';

const modes = [
  { mode: 'light', label: 'Light', Icon: Sun },
  { mode: 'dark', label: 'Dark', Icon: Moon },
  { mode: 'system', label: 'System', Icon: Laptop },
] as const;

export function AppearancePicker({ mode, color, onModeChange, onColorChange, disabled }: {
  mode: Appearance;
  color: ThemeColor;
  onModeChange: (next: Appearance) => void;
  onColorChange: (next: ThemeColor) => void;
  disabled?: boolean;
}) {
  const system = useSystemColorScheme();
  const play = useInteractionSound();
  const p = palette((mode === 'system' ? system : mode) === 'dark', color);

  return <View style={styles.picker}>
    <View style={styles.group}>
      <Label style={styles.label}>Mode</Label>
      <View accessibilityRole="group" accessibilityLabel="Appearance mode"
        style={[styles.row, { backgroundColor: p.accent + '06' }]}>
        {modes.map(({ mode: next, label, Icon }) => {
          const selected = mode === next;
          const color = selected ? p.onAccent : p.text;
          return <Pressable key={next} accessibilityRole="button" accessibilityState={{ selected, disabled }}
            onPress={() => { if (!selected) play('interaction.toggle'); onModeChange(next); }} disabled={disabled}
            style={({ pressed }) => [styles.mode, {
              backgroundColor: selected ? p.accent : p.background,
              borderColor: selected ? p.accent : p.border,
              opacity: pressed ? 0.75 : 1,
            }]}>
            <Icon size={16} color={color} />
            <Label color={color} style={styles.label}>{label}</Label>
          </Pressable>;
        })}
      </View>
    </View>
    <View style={styles.group}>
      <Label style={styles.label}>Color</Label>
      <View accessibilityRole="group" accessibilityLabel="Accent color"
        style={[styles.row, styles.swatches, { backgroundColor: p.accent + '06' }]}>
        {THEME_COLORS.map(({ id, label }) => {
          const selected = id === color;
          return <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${label} theme color`}
            accessibilityState={{ selected, disabled }} disabled={disabled} onPress={() => { if (!selected) play('interaction.toggle'); onColorChange(id); }}
            style={({ pressed }) => [styles.swatch, {
              borderColor: selected ? p.text : p.border,
              backgroundColor: p.background,
              opacity: pressed ? 0.75 : 1,
            }]}>
            <View style={[styles.dot, { backgroundColor: palette(false, id).accent }]} />
          </Pressable>;
        })}
      </View>
    </View>
    <Label variant="caption" style={styles.previewHint}>Changes preview instantly and are saved when you continue.</Label>
  </View>;
}

const styles = StyleSheet.create({
  picker: { gap: 16 },
  group: { gap: 12 },
  label: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter-Medium' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12 },
  mode: { flex: 1, minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    columnGap: 10, paddingHorizontal: 2, borderWidth: 1, borderRadius: 8 },
  swatches: { flexWrap: 'wrap', gap: 12 },
  swatch: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, borderWidth: 1 },
  dot: { width: 24, height: 24, borderRadius: 12 },
  previewHint: { fontSize: 11, lineHeight: 16, paddingHorizontal: 4 },
});
