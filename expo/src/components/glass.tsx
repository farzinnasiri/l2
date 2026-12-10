import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/theme/appearance';

/** Liquid Glass when the system has it (iOS 26), checked once: an early iOS 26 beta lacked the API and crashed. */
export const liquidGlass = (() => {
  if (Platform.OS !== 'ios') return false;
  try { return isLiquidGlassAvailable() && isGlassEffectAPIAvailable(); } catch { return false; }
})();

/**
 * The floating material of the phone app: the L2 bar, the composers and the controls beside them. One material,
 * so a control never turns from glass into a solid card when it moves or opens. Older systems get a blur.
 */
export function Glass({ style, children, interactive = false, tint }: {
  style?: StyleProp<ViewStyle>; children?: ReactNode; interactive?: boolean; tint?: string;
}) {
  const p = useColors();
  if (liquidGlass) {
    return <GlassView glassEffectStyle="regular" isInteractive={interactive} tintColor={tint} colorScheme={p.dark ? 'dark' : 'light'}
      style={style}>{children}</GlassView>;
  }
  return <View style={[style, styles.clip, {
    backgroundColor: tint ?? (Platform.OS === 'web' ? p.card + 'e6' : p.card + 'b3'),
    borderColor: p.dark ? '#ffffff1f' : '#0000000f', borderWidth: StyleSheet.hairlineWidth,
  }]}>
    {Platform.OS !== 'web' && !tint && <BlurView tint={p.dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} intensity={80}
      style={StyleSheet.absoluteFill} />}
    {children}
  </View>;
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
