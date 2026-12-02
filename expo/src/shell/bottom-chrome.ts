import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayoutClass } from '@/theme/tokens';

// The native tab bar can't be measured from JavaScript. These are the system
// bar heights above the home indicator: iOS 26's floating bar, Android's
// Material navigation bar, and the browser tab bar in `web-navigation`.
const TAB_BAR = Platform.select({ ios: 58, android: 80, default: 76 });

/**
 * Room taken at the bottom of the window by the tab bar on tab screens, for
 * overlays rendered above the navigator (the floating coach, toasts).
 */
export function useBottomChrome(onTabScreen: boolean) {
  const { bottom } = useSafeAreaInsets();
  const { wide } = useLayoutClass();
  if (!onTabScreen || (Platform.OS === 'web' && wide)) return bottom;
  return TAB_BAR + bottom;
}
