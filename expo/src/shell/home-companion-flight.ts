import { Platform } from 'react-native';
import { COMPANION_FLIGHT_MS, peekCompanionOrigin, rememberCompanionOrigin, takeCompanionOrigin } from '@l2/platform/sensory/l2-face/companion-flight';

export function startHomeCompanionFlight() {
  if (Platform.OS !== 'web' || window.innerWidth < 640) return;
  rememberCompanionOrigin(document.getElementById('l2-expo-home-face'));
  const origin = peekCompanionOrigin();
  if (origin) window.setTimeout(() => {
    if (peekCompanionOrigin() === origin) takeCompanionOrigin();
  }, COMPANION_FLIGHT_MS + 80);
}
