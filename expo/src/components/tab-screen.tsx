import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-screens/experimental';

/**
 * Keeps a tab screen's fixed bottom content, such as Home's composer, above
 * the native tab bar. The screens safe area includes the tab bar's height,
 * which the window insets do not. Scrolling tab screens don't need this:
 * their first scroll view gets the tab bar inset automatically and scrolls
 * under the bar.
 */
export function TabScreen({ children }: { children: ReactNode }) {
  return <SafeAreaView edges={{ bottom: true }} style={{ flex: 1 }}>{children}</SafeAreaView>;
}
