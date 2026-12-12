import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { Glass, liquidGlass } from '@/components/glass';
import { useColors } from '@/components/ui';

/** The side padding of the conversation column; a chip rail bleeds through it so chips scroll to the screen edge. */
export const COLUMN_GUTTER = 16;

const reflow = LinearTransition.duration(200);

/**
 * A row of chips above the phone composer. It scrolls edge to edge, so a chip cut by the screen edge reads as
 * "there is more" rather than as a clipped box, and the first chip lines up with the composer's +.
 */
export function ChipRail({ children }: { children: ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
    style={styles.rail} contentContainerStyle={styles.railContent}>{children}</ScrollView>;
}

/**
 * A capsule in the composer's own glass. Active chips fill with the accent; a chip that found a problem takes the
 * warning tint. Liquid Glass gives its own touch response; elsewhere the chip scales down under the finger.
 */
export function GlassChip({ label, icon: Icon, active, warning, busy, disabled, expanded, accessibilityLabel, onPress }: {
  label: string; icon?: LucideIcon; active?: boolean; warning?: boolean; busy?: boolean; disabled?: boolean;
  expanded?: boolean; accessibilityLabel?: string; onPress: () => void;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const foreground = active ? colors.onAccent : warning ? colors.onWarningSoft : colors.text;
  const iconColor = active || warning ? foreground : colors.accent;
  return <Animated.View layout={reduced ? undefined : reflow}>
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, expanded }} disabled={disabled} onPress={onPress} hitSlop={{ top: 6, bottom: 6 }}>
      {({ pressed }) => <Animated.View style={[{ opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed && !liquidGlass ? 0.96 : 1 }] },
        !reduced && { transitionProperty: 'transform', transitionDuration: 120 }]}>
        <Glass interactive tint={active ? colors.accent : warning ? colors.warningSoft : liquidGlass ? colors.card + 'a6' : undefined} style={styles.chip}>
          {busy ? <ActivityIndicator size="small" color={foreground} />
            : Icon && <Icon size={15} strokeWidth={2.2} color={iconColor} />}
          <Text numberOfLines={1} style={[styles.label, { color: foreground }]}>{label}</Text>
        </Glass>
      </Animated.View>}
    </Pressable>
  </Animated.View>;
}

const styles = StyleSheet.create({
  rail: { flexGrow: 0, flexShrink: 0, minHeight: 48, marginHorizontal: -COLUMN_GUTTER },
  railContent: { paddingHorizontal: COLUMN_GUTTER, paddingVertical: 6, gap: 8, alignItems: 'center' },
  chip: { height: 36, borderRadius: 18, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontFamily: 'Inter-Medium', fontSize: 14, lineHeight: 18 },
});
