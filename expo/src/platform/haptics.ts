import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * L2's haptic vocabulary. One name per kind of moment, so the same moment feels the same everywhere:
 * - selection: a value or page changed (tabs, segments, pager, steppers)
 * - light: something opens from a tap (composer, sheet, start)
 * - soft: something leaves you (send)
 * - success / warning / error: an outcome
 */
export type HapticMoment = 'selection' | 'light' | 'soft' | 'success' | 'warning' | 'error';

export function haptic(moment: HapticMoment) {
  if (Platform.OS !== 'ios') return;
  const run = () => {
    switch (moment) {
      case 'selection': return Haptics.selectionAsync();
      case 'light': return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      case 'soft': return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
      case 'success': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'warning': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      case 'error': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };
  void run()?.catch(() => {});
}
