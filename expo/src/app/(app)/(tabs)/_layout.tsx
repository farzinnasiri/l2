import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useColors } from '@/components/ui';
import { nativeTabs } from '@/shell/navigation';
import { L2Bar } from '@/shell/l2-bar';
import { QuickComposer, closeComposer, useQuickComposer } from '@/shell/quick-composer';
import { useTabBarHidden } from '@/shell/tab-chrome';

export default function TabsLayout() {
  const colors = useColors();
  const composer = useQuickComposer();
  const folded = useTabBarHidden() || composer.open;
  // The composer belongs to the tabs: leaving them (for Chat, a word, Settings) never leaves it open behind.
  // It must not close when the L2 bar unmounts, because opening the composer is what hides the bar.
  useEffect(() => () => closeComposer(), []);
  return <View style={{ flex: 1 }}>
    <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown" hidden={folded}>
      {!folded && <NativeTabs.BottomAccessory><Accessory /></NativeTabs.BottomAccessory>}
      <NativeTabs.Trigger name="feed" hidden />
      <NativeTabs.Trigger name="plan" hidden />
      {nativeTabs.map(tab => (
        // Today paints its own sky behind the status bar, so it keeps the system from adding a top inset.
        <NativeTabs.Trigger key={tab.name} name={tab.name} disableAutomaticContentInsets={tab.name === 'home'}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
    <QuickComposer />
  </View>;
}

function Accessory() {
  const placement = NativeTabs.BottomAccessory.usePlacement();
  return <L2Bar inline={placement === 'inline'} />;
}
