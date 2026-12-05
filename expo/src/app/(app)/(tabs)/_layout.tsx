import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { FEATURES } from '@backend/platform/features';
import { useColors } from '@/components/ui';
import { tabs } from '@/shell/navigation';
import { useUnreadReadings } from '@/shell/use-unread-readings';
import { useCoachDock } from '@/shell/coach-dock';
import { CoachDockBar } from '@/domains/coaching/coach-dock-bar';

// iOS and Android use the platform tab bar: Liquid Glass on iOS 26, Material on
// Android, with pop-to-root and scroll-to-top on a second tap. On iOS the
// docked coach is the tab bar's bottom accessory, which folds into the bar
// when the learner scrolls down.
export default function TabsLayout() {
  const colors = useColors();
  const unread = useUnreadReadings();
  const dock = useCoachDock();
  return (
    <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown" sidebarAdaptable>
      {(dock.coach || dock.actions.length > 0) && <NativeTabs.BottomAccessory><DockAccessory dock={dock} /></NativeTabs.BottomAccessory>}
      {!FEATURES.DAILY_DELIVERY_ENABLED && <NativeTabs.Trigger name="feed" hidden />}
      {tabs.map(tab => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          {tab.name === 'feed' && <NativeTabs.Trigger.Badge hidden={unread === 0}>
            {unread > 99 ? '99+' : String(unread)}
          </NativeTabs.Trigger.Badge>}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

function DockAccessory({ dock }: { dock: ReturnType<typeof useCoachDock> }) {
  const placement = NativeTabs.BottomAccessory.usePlacement();
  return <CoachDockBar dock={dock} bare inline={placement === 'inline'} />;
}
