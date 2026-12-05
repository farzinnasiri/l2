import { usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLayoutClass } from '@/theme/tokens';
import { isImmersivePath } from './navigation';
import { setContentInset } from './sidebar-state';
import { WebSidebar } from './web-navigation';

export function AppFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { wide, desktop } = useLayoutClass();
  return (
    <View style={styles.frame}>
      {wide && !isImmersivePath(path) && <WebSidebar canExpand={desktop} />}
      <View style={styles.content} onLayout={event => setContentInset(Math.round(event.nativeEvent.layout.x))}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, flexDirection: 'row' },
  content: { flex: 1, minWidth: 0 },
});
