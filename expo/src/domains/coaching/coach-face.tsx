import { useEffect, useId } from 'react';
import Animated, {
  cancelAnimation, interpolateColor, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Rect } from 'react-native-svg';
import type { L2Expression } from '@shared/sensory/model';
import { L2_FACE_STATES } from '@/platform/sensory/l2-face/expressions';

const eyeY = 14;
const eyeRadius = 10;
const eyeDiameter = 2 * eyeRadius;
const AnimatedRect = Animated.createAnimatedComponent(Rect);
type FaceColors = (typeof L2_FACE_STATES)[L2Expression]['colors'];
type Tone = keyof FaceColors;

export function CoachFace({ expression = 'happy', size = 104, animated = true }: {
  expression?: L2Expression; size?: number; animated?: boolean;
}) {
  const identity = useId().replace(/[^a-z0-9]/gi, '');
  const reduced = useReducedMotion();
  const eyeHeight = useSharedValue(1);
  const eyes = useAnimatedStyle(() => ({ transform: [{ scaleY: eyeHeight.get() }] }));
  const state = L2_FACE_STATES[expression];
  // Colours cross-fade from wherever they are now, so a change of mood reads as one feeling turning into another.
  const from = useSharedValue<FaceColors>(state.colors);
  const to = useSharedValue<FaceColors>(state.colors);
  const mix = useSharedValue(1);
  useEffect(() => {
    if (to.get() === state.colors) return;
    const at = mix.get();
    const current = (tone: Tone) => interpolateColor(at, [0, 1], [from.get()[tone], to.get()[tone]]) as string;
    from.set({ outer: current('outer'), inner: current('inner'), surface: current('surface') });
    to.set(state.colors);
    mix.set(0);
    mix.set(withTiming(1, { duration: reduced ? 0 : 320 }));
  }, [from, mix, reduced, state.colors, to]);
  const tone = (key: Tone) => {
    'worklet';
    return interpolateColor(mix.get(), [0, 1], [from.get()[key], to.get()[key]]);
  };
  const outer = useAnimatedStyle(() => ({ backgroundColor: tone('outer') }));
  const inner = useAnimatedStyle(() => ({ backgroundColor: tone('inner') }));
  const surface = useAnimatedStyle(() => ({ backgroundColor: tone('surface') }));
  const lid = useAnimatedProps(() => ({ fill: tone('surface') }));

  useEffect(() => {
    if (!animated || reduced) return;
    eyeHeight.set(withRepeat(withSequence(withDelay(3900, withTiming(0.07, { duration: 110 })), withTiming(1, { duration: 140 })), -1));
    return () => { cancelAnimation(eyeHeight); eyeHeight.set(1); };
  }, [animated, eyeHeight, reduced]);

  return <Animated.View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }, outer]}>
    <Animated.View style={[{ width: size * 0.94, height: size * 0.94, borderRadius: size, alignItems: 'center', justifyContent: 'center' }, inner]}>
      <Animated.View style={[{ width: size * 0.865, height: size * 0.865, borderRadius: size, alignItems: 'center', justifyContent: 'center' }, surface]}>
        <Animated.View style={[{ width: size * 0.672, height: size * 0.2835, marginBottom: size * 0.03 }, eyes]}>
          <Svg width="100%" height="100%" viewBox="0 0 64 27">
            <Defs>
              <ClipPath id={`${identity}left`}><Circle cx={18} cy={eyeY} r={eyeRadius} /></ClipPath>
              <ClipPath id={`${identity}right`}><Circle cx={46} cy={eyeY} r={eyeRadius} /></ClipPath>
            </Defs>
            <G rotation={state.face.rotationZ} originX={32} originY={eyeY}>
              {(['left', 'right'] as const).map((side, index) => {
                const x = 18 + index * 28;
                const { upper, lower } = state[side];
                return <G key={side} clipPath={`url(#${identity}${side})`}>
                  <Circle cx={x} cy={eyeY} r={eyeRadius} fill="#f9fbf6" />
                  <G rotation={upper.rotation} originX={x} originY={eyeY}>
                    <AnimatedRect x={x - eyeDiameter} y={eyeY - eyeRadius - eyeDiameter * (1 - upper.position / 100)}
                      width={eyeDiameter * 2} height={eyeDiameter} animatedProps={lid} />
                  </G>
                  <G rotation={lower.rotation} originX={x} originY={eyeY}>
                    <AnimatedRect x={x - eyeDiameter} y={eyeY + eyeRadius - eyeDiameter * lower.position / 100}
                      width={eyeDiameter * 2} height={eyeDiameter} animatedProps={lid} />
                  </G>
                </G>;
              })}
            </G>
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  </Animated.View>;
}
