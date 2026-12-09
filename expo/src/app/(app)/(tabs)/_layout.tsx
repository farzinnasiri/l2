import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { View } from 'react-native';
import { useColors } from '@/components/ui';
import { nativeTabs } from '@/shell/navigation';
import { L2Bar } from '@/shell/l2-bar';
import { QuickComposer, useQuickComposer } from '@/shell/quick-composer';
import { useTabBarHidden } from '@/shell/tab-chrome';

export default function TabsLayout() {
  const colors = useColors();
  const composer = useQuickComposer();
  const folded = useTabBarHidden() || composer.open;
  return <View style={{ flex: 1 }}>
    <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown" hidden={folded}>
      {!folded && <NativeTabs.BottomAccessory><Accessory /></NativeTabs.BottomAccessory>}
      <NativeTabs.Trigger name="feed" hidden />
      <NativeTabs.Trigger name="plan" hidden />
      {nativeTabs.map(tab => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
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
