import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayoutClass } from '@/theme/tokens';

const TAB_BAR = Platform.select({ ios: 58, android: 80, default: 76 });

export function useBottomChrome(onTabScreen: boolean) {
  const { bottom } = useSafeAreaInsets();
  const { wide } = useLayoutClass();
  if (!onTabScreen || (Platform.OS === 'web' && wide)) return bottom;
  return TAB_BAR + bottom;
}
