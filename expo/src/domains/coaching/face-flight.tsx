import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { L2Expression } from '@shared/sensory/model';
import { CoachFace } from './coach-face';

type Rect = { x: number; y: number; width: number; height: number };
type Flight = { from: Rect; to: Rect; size: number };
type Measurable = ComponentRef<typeof View> & { getBoundingClientRect?: () => Rect };

const FLIGHT_MS = 560;
const LIFT_MS = 140;
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

function rectOf(ref: { current: ComponentRef<typeof View> | null }): Rect | null {
  const node = ref.current as Measurable | null;
  const rect = node?.getBoundingClientRect?.();
  return rect && rect.width > 4 && rect.height > 4 ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null;
}

/**
 * A new conversation on iPhone has one L2: the big face in the middle. When the first message goes, that face lifts,
 * flies up and settles into the header as the small face, so there are never two L2s on screen and the one you were
 * talking to is the one that answers. One CoachFace makes the trip, so its expression blends instead of swapping.
 */
export function useFaceFlight() {
  const root = useRef<ComponentRef<typeof View>>(null);
  const hero = useRef<ComponentRef<typeof View>>(null);
  const header = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  const [flight, setFlight] = useState<Flight | null>(null);

  function launch() {
    if (reduced) return false;
    const base = rectOf(root);
    const from = rectOf(hero);
    const to = rectOf(header);
    if (!base || !from || !to) return false;
    const local = (rect: Rect) => ({ ...rect, x: rect.x - base.x, y: rect.y - base.y });
    setFlight({ from: local(from), to: local(to), size: from.width });
    return true;
  }

  const landed = useCallback(() => setFlight(null), []);
  const overlay = flight && <FlyingFace key={`${flight.from.x}:${flight.from.y}`} flight={flight} onLanded={landed} />;
  return { root, hero, header, launch, flying: !!flight, overlay };
}

function FlyingFace({ flight, onLanded }: { flight: Flight; onLanded: () => void }) {
  const { from, to, size } = flight;
  const progress = useSharedValue(0);
  const lift = useSharedValue(1);
  const [expression, setExpression] = useState<L2Expression>('happy');
  useEffect(() => {
    const leave = requestAnimationFrame(() => setExpression('excited'));
    lift.set(withSequence(withTiming(1.08, { duration: LIFT_MS, easing: EASE_OUT }), withTiming(1, { duration: FLIGHT_MS - LIFT_MS, easing: EASE_IN_OUT })));
    progress.set(withTiming(1, { duration: FLIGHT_MS, easing: EASE_IN_OUT }, finished => {
      if (finished) scheduleOnRN(onLanded);
    }));
    const settle = setTimeout(() => setExpression('happy'), FLIGHT_MS * 0.55);
    return () => { cancelAnimationFrame(leave); clearTimeout(settle); };
  }, [lift, onLanded, progress]);
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    const x = interpolate(p, [0, 1], [from.x + from.width / 2, to.x + to.width / 2]);
    const y = interpolate(p, [0, 1], [from.y + from.height / 2, to.y + to.height / 2]) - Math.sin(Math.PI * p) * 18;
    const scale = interpolate(p, [0, 1], [1, to.width / from.width]) * lift.get();
    return { transform: [{ translateX: x - size / 2 }, { translateY: y - size / 2 }, { scale }] };
  });
  return <Animated.View pointerEvents="none" style={[styles.face, { width: size, height: size }, style]}>
    <CoachFace size={size} expression={expression} />
  </Animated.View>;
}

const styles = StyleSheet.create({ face: { position: 'absolute', left: 0, top: 0, zIndex: 20 } });
