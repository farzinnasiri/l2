import { Tabs } from 'expo-router/js-tabs';
import { useColors } from '@/components/ui';
import { tabs, type TabName } from '@/shell/navigation';
import { WebTabBar } from '@/shell/web-navigation';
import { useLayoutClass } from '@/theme/tokens';

export default function TabsLayout() {
  const colors = useColors();
  const { compact } = useLayoutClass();
  return (
    <Tabs backBehavior="history" tabBar={({ state }) => compact
      ? <WebTabBar active={state.routes[state.index]?.name as TabName} /> : null}
      screenOptions={{ headerShown: false, animation: 'none', sceneStyle: { backgroundColor: colors.background } }}>
      <Tabs.Screen name="feed" options={{ href: null }} />
      {tabs.map(tab => <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.label }} />)}
    </Tabs>
  );
}
