import { useLayoutEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { COMPANION_FLIGHT_MS, takeCompanionOrigin } from '@l2/platform/sensory/l2-face/companion-flight';

export function CoachFaceFlight({ children }: { children: ReactNode }) {
  const destination = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !(destination.current instanceof HTMLElement)) return;
    const origin = takeCompanionOrigin();
    if (!origin || reduced) return;
    const face = destination.current;
    const final = face.getBoundingClientRect();
    if (final.width <= 0 || final.height <= 0) return;
    const x = origin.left + origin.width / 2 - final.left - final.width / 2;
    const y = origin.top + origin.height / 2 - final.top - final.height / 2;
    const animation = face.animate([
      { transform: `translate(${x}px, ${y}px) scale(${origin.width / final.width})` },
      { transform: 'translate(0px, 0px) scale(1)' },
    ], { duration: COMPANION_FLIGHT_MS, easing: 'cubic-bezier(.22,1,.36,1)' });
    return () => animation.cancel();
  }, [reduced]);
  return <View ref={destination} style={{ zIndex: 6 }}>{children}</View>;
}
