import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useColors } from '@/components/ui';
import { tabs } from '@/shell/navigation';
import { useCoachDock } from '@/shell/coach-dock';
import { CoachDockBar } from '@/domains/coaching/coach-dock-bar';

// iOS and Android use the platform tab bar: Liquid Glass on iOS 26, Material on
// Android, with pop-to-root and scroll-to-top on a second tap. On iOS the
// docked coach is the tab bar's bottom accessory, which folds into the bar
// when the learner scrolls down.
export default function TabsLayout() {
  const colors = useColors();
  const dock = useCoachDock();
  return (
    <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown" sidebarAdaptable>
      {(dock.coach || dock.actions.length > 0) && <NativeTabs.BottomAccessory><DockAccessory dock={dock} /></NativeTabs.BottomAccessory>}
      <NativeTabs.Trigger name="feed" hidden />
      {tabs.map(tab => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

function DockAccessory({ dock }: { dock: ReturnType<typeof useCoachDock> }) {
  const placement = NativeTabs.BottomAccessory.usePlacement();
  return <CoachDockBar dock={dock} bare inline={placement === 'inline'} />;
}
