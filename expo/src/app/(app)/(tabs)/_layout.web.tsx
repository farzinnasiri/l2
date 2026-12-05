import { Tabs } from 'expo-router/js-tabs';
import { FEATURES } from '@backend/platform/features';
import { useColors } from '@/components/ui';
import { tabs, type TabName } from '@/shell/navigation';
import { WebTabBar } from '@/shell/web-navigation';
import { useLayoutClass } from '@/theme/tokens';

// Browsers keep the same tabs as the apps. Phone widths show a bottom tab bar;
// wider windows use the sidebar from the app frame instead.
export default function TabsLayout() {
  const colors = useColors();
  const { compact } = useLayoutClass();
  return (
    <Tabs backBehavior="history" tabBar={({ state }) => compact
      ? <WebTabBar active={state.routes[state.index]?.name as TabName} /> : null}
      screenOptions={{ headerShown: false, animation: 'none', sceneStyle: { backgroundColor: colors.background } }}>
      <Tabs.Screen name="feed" options={FEATURES.DAILY_DELIVERY_ENABLED ? { title: 'Read' } : { href: null }} />
      {tabs.filter(tab => tab.name !== 'feed').map(tab => <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.label }} />)}
    </Tabs>
  );
}
