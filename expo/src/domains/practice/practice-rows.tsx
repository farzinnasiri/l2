import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Label, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import type { modeColors } from '@/theme/modes';
import { radius, space } from '@/theme/tokens';

export function PracticeRows({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <View style={[styles.rows, { backgroundColor: colors.card, borderColor: colors.border }]}>{children}</View>;
}

export function PracticeRow({ Icon, token, mode, title, detail, progress, first, dimmed, onPress }: {
  Icon?: LucideIcon; token?: ReactNode; mode: ReturnType<typeof modeColors>; title: string; detail: string;
  progress?: number; first?: boolean; dimmed?: boolean; onPress?: () => void;
}) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${detail}`} accessibilityState={{ disabled: !onPress }}
    disabled={!onPress} onPress={() => { haptic('light'); onPress?.(); }}
    style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.mutedSurface : undefined, opacity: dimmed ? .5 : 1 }]}>
    <View style={[styles.token, { backgroundColor: mode.surface }]}>{token ?? (Icon && <Icon size={22} strokeWidth={1.9} color={mode.ink} />)}</View>
    <View style={[styles.body, !first && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <View style={styles.copy}>
        <Label style={styles.title} numberOfLines={1}>{title}</Label>
        <Label variant="caption" numberOfLines={1}>{detail}</Label>
        {progress !== undefined && <View style={[styles.track, { backgroundColor: colors.mutedSurface }]}>
          <View style={[styles.fill, { width: `${Math.max(0, Math.min(1, progress)) * 100}%`, backgroundColor: mode.ink }]} />
        </View>}
      </View>
      <ChevronRight size={16} color={colors.muted} />
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  rows: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg },
  token: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 64, paddingRight: space.lg, paddingVertical: space.sm },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 16, lineHeight: 21 },
  track: { height: 5, borderRadius: 3, overflow: 'hidden', marginTop: 5 },
  fill: { height: 5, borderRadius: 3 },
});
