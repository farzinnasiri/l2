import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-screens/experimental';

/** A tab's content area. Today draws under the status bar itself; the other tabs start below it. */
export function TabScreen({ children, top = false }: { children: ReactNode; top?: boolean }) {
  return <SafeAreaView edges={top ? { top: true } : { bottom: true }} style={{ flex: 1 }}>{children}</SafeAreaView>;
}
