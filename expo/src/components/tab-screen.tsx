import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-screens/experimental';

export function TabScreen({ children, top = false }: { children: ReactNode; top?: boolean }) {
  return <SafeAreaView edges={top ? { top: true } : { bottom: true }} style={{ flex: 1 }}>{children}</SafeAreaView>;
}
