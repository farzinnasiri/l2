import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-screens/experimental';

export function TabScreen({ children }: { children: ReactNode }) {
  return <SafeAreaView edges={{ bottom: true }} style={{ flex: 1 }}>{children}</SafeAreaView>;
}
