import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-screens/experimental';
import { useColors } from '@/theme/appearance';

export function TabScreen({ children, top = false }: { children: ReactNode; top?: boolean }) {
  return <SafeAreaView edges={top ? { top: true } : { bottom: true }} style={{ flex: 1 }}>
    {children}
    {top && <TabBarFade />}
  </SafeAreaView>;
}

/** Fades the page out behind the floating composer and tab bar, so nothing reads through the glass. */
export function TabBarFade() {
  const { background } = useColors();
  return <View pointerEvents="none" style={[styles.fade, {
    experimental_backgroundImage: `linear-gradient(to bottom, ${background}00, ${background}e6 32%, ${background} 52%)`,
  } as ViewStyle]} />;
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 188 },
});
