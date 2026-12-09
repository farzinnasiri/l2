import { useEffect, useId } from 'react';
import Animated, {
  Easing, cancelAnimation, interpolate, interpolateColor, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue,
  withDelay, withRepeat, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import type { L2Expression } from '@shared/sensory/model';
import { L2_FACE_STATES } from '@/platform/sensory/l2-face/expressions';
import { L2_FACE_GEOMETRY as face, faceFraction, lidEdge } from '@/platform/sensory/l2-face/geometry';

const AnimatedPath = Animated.createAnimatedComponent(Path);
type State = (typeof L2_FACE_STATES)[L2Expression];
type FaceColors = State['colors'];
type Tone = keyof FaceColors;
type Side = 'left' | 'right';
type Lid = 'upper' | 'lower';
/** Everything about an expression that moves, as numbers that can be blended from one mood to the next. */
type Pose = { rx: number; ry: number; rz: number } & Record<`${Side}${Lid}${'Rotation' | 'Position'}`, number>;
type Look = { colors: FaceColors; pose: Pose };

const SIDES: readonly Side[] = ['left', 'right'];
const LIDS: readonly Lid[] = ['upper', 'lower'];
// The eyes are drawn in brand units around the middle point between them, with room for a tilted face.
const PAD = 8;
const BAND_WIDTH = face.eyeSpacing + face.eye + PAD * 2;
const BAND_HEIGHT = face.eye + PAD * 2;
const VIEW_BOX = `${-BAND_WIDTH / 2} ${-BAND_HEIGHT / 2} ${BAND_WIDTH} ${BAND_HEIGHT}`;
const EASE = Easing.bezier(0.22, 1, 0.36, 1);

function poseOf(state: State): Pose {
  return {
    rx: state.face.rotationX, ry: state.face.rotationY, rz: state.face.rotationZ,
    leftupperRotation: state.left.upper.rotation, leftupperPosition: state.left.upper.position,
    leftlowerRotation: state.left.lower.rotation, leftlowerPosition: state.left.lower.position,
    rightupperRotation: state.right.upper.rotation, rightupperPosition: state.right.upper.position,
    rightlowerRotation: state.right.lower.rotation, rightlowerPosition: state.right.lower.position,
  };
}

function lidPath(side: Side, lid: Lid, rotation: number, position: number, blink: number) {
  'worklet';
  const d = face.eye;
  const cx = side === 'left' ? -face.eyeSpacing / 2 : face.eyeSpacing / 2;
  const edge = lidEdge(lid, position, blink) * d;
  const far = lid === 'upper' ? edge - d : edge + d;
  const angle = rotation * Math.PI / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const point = (x: number, y: number) => `${(cx + x * cos - y * sin).toFixed(2)},${(x * sin + y * cos).toFixed(2)}`;
  return `M${point(-d, edge)}L${point(d, edge)}L${point(d, far)}L${point(-d, far)}Z`;
}

export function CoachFace({ expression = 'happy', size = 104, animated = true }: {
  expression?: L2Expression; size?: number; animated?: boolean;
}) {
  const identity = useId().replace(/[^a-z0-9]/gi, '');
  const reduced = useReducedMotion();
  const state = L2_FACE_STATES[expression];
  // A change of mood blends from wherever the face is now, colours and lids together.
  const from = useSharedValue<Look>({ colors: state.colors, pose: poseOf(state) });
  const to = useSharedValue<Look>({ colors: state.colors, pose: poseOf(state) });
  const mix = useSharedValue(1);
  const blink = useSharedValue(0);
  useEffect(() => {
    if (to.get().colors === state.colors) return;
    const at = mix.get();
    const was = from.get();
    const target = to.get();
    const colour = (key: Tone) => interpolateColor(at, [0, 1], [was.colors[key], target.colors[key]]) as string;
    const pose = Object.fromEntries(Object.keys(target.pose).map(key => {
      const name = key as keyof Pose;
      return [name, interpolate(at, [0, 1], [was.pose[name], target.pose[name]])];
    })) as Pose;
    from.set({ colors: { outer: colour('outer'), inner: colour('inner'), surface: colour('surface') }, pose });
    to.set({ colors: state.colors, pose: poseOf(state) });
    mix.set(0);
    mix.set(withTiming(1, { duration: reduced ? 0 : 420, easing: EASE }));
  }, [from, mix, reduced, state, to]);

  useEffect(() => {
    if (!animated || reduced) return;
    blink.set(withRepeat(withSequence(withDelay(3900, withTiming(1, { duration: 120 })), withTiming(0, { duration: 160 })), -1));
    return () => { cancelAnimation(blink); blink.set(0); };
  }, [animated, blink, reduced]);

  const tone = (key: Tone) => {
    'worklet';
    return interpolateColor(mix.get(), [0, 1], [from.get().colors[key], to.get().colors[key]]);
  };
  const outer = useAnimatedStyle(() => ({ backgroundColor: tone('outer') }));
  const inner = useAnimatedStyle(() => ({ backgroundColor: tone('inner') }));
  const surface = useAnimatedStyle(() => ({ backgroundColor: tone('surface') }));
  const tilt = useAnimatedStyle(() => {
    const at = mix.get();
    const a = from.get().pose;
    const b = to.get().pose;
    return {
      transform: [{ perspective: size * 5 }, { rotateX: `${interpolate(at, [0, 1], [a.rx, b.rx])}deg` },
        { rotateY: `${interpolate(at, [0, 1], [a.ry, b.ry])}deg` }, { rotateZ: `${interpolate(at, [0, 1], [a.rz, b.rz])}deg` }],
    };
  });

  const band = faceFraction(BAND_WIDTH) * size;
  const bandHeight = faceFraction(BAND_HEIGHT) * size;
  const ring = (units: number) => ({ width: faceFraction(units) * size, height: faceFraction(units) * size, borderRadius: size });
  return <Animated.View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }, outer]}>
    <Animated.View style={[ring(face.inner), { alignItems: 'center', justifyContent: 'center' }, inner]}>
      <Animated.View style={[ring(face.surface), surface]} />
    </Animated.View>
    <Animated.View style={[{
      position: 'absolute', width: band, height: bandHeight,
      left: (size - band) / 2, top: size / 2 - faceFraction(face.eyeRise) * size - bandHeight / 2,
    }, tilt]}>
      <Svg width="100%" height="100%" viewBox={VIEW_BOX}>
        <Defs>
          {SIDES.map(side => <ClipPath key={side} id={`${identity}${side}`}>
            <Circle cx={side === 'left' ? -face.eyeSpacing / 2 : face.eyeSpacing / 2} cy={0} r={face.eye / 2} />
          </ClipPath>)}
        </Defs>
        {SIDES.map(side => <G key={side} clipPath={`url(#${identity}${side})`}>
          <Circle cx={side === 'left' ? -face.eyeSpacing / 2 : face.eyeSpacing / 2} cy={0} r={face.eye / 2} fill="#f9fbf6" />
          {LIDS.map(lid => <Eyelid key={lid} side={side} lid={lid} from={from} to={to} mix={mix} blink={blink} tone={tone} />)}
        </G>)}
      </Svg>
    </Animated.View>
  </Animated.View>;
}

function Eyelid({ side, lid, from, to, mix, blink, tone }: {
  side: Side; lid: Lid; mix: SharedValue<number>; blink: SharedValue<number>;
  from: SharedValue<Look>; to: SharedValue<Look>;
  tone: (key: Tone) => string;
}) {
  const rotation = `${side}${lid}Rotation` as const;
  const position = `${side}${lid}Position` as const;
  const props = useAnimatedProps(() => {
    const at = mix.get();
    const a = from.get().pose;
    const b = to.get().pose;
    return {
      d: lidPath(side, lid, interpolate(at, [0, 1], [a[rotation], b[rotation]]),
        interpolate(at, [0, 1], [a[position], b[position]]), blink.get()),
      fill: tone('surface'),
    };
  });
  return <AnimatedPath animatedProps={props} />;
}
