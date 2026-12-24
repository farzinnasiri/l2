import { Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  ARC_WIDTH, EYE_EDGE, L2_FACE_COLORS, L2_FACE_INK, L2_FACE_RADIUS, L2_FACE_TRACK, drawFace, moveFace, restSeconds, wakeFace,
  type FaceDrawing, type L2FaceProps,
} from './face-motion';

const ROOM = 1.45;

export function L2Face({ expression = 'happy', doing, size = 104, animated = true, battery, colors = L2_FACE_COLORS, gaze }: L2FaceProps) {
  const reduced = useReducedMotion();
  const still = !animated || reduced;
  const small = size < 44;
  const mind = useSharedValue(wakeFace(expression, doing));
  const drawing = useSharedValue(drawFace(wakeFace(expression, doing), battery, small));
  const lookX = gaze?.x;
  const lookY = gaze?.y;
  const look = lookX === undefined || lookY === undefined ? undefined : { x: lookX, y: lookY };
  const nap = useRef(() => {});
  const rest = () => nap.current();
  const frame = useFrameCallback(({ timestamp }) => {
    const next = moveFace(mind.get(), timestamp / 1000, expression, doing, look);
    mind.set(next);
    drawing.set(drawFace(next, battery, small));
    if (next.resting) scheduleOnRN(rest);
  }, false);

  useEffect(() => {
    if (still) {
      drawing.set(drawFace(wakeFace(expression, doing), battery, small));
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    nap.current = () => {
      frame.setActive(false);
      clearTimeout(timer);
      timer = setTimeout(() => frame.setActive(true), restSeconds() * 1000);
    };
    frame.setActive(true);
    return () => {
      nap.current = () => {};
      clearTimeout(timer);
      frame.setActive(false);
    };
  }, [battery, doing, drawing, expression, frame, small, still]);

  const box = size * ROOM;
  const scale = size / (L2_FACE_RADIUS * 2);
  const gauged = battery !== undefined;
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
    <Canvas style={{ position: 'absolute', left: (size - box) / 2, top: (size - box) / 2, width: box, height: box }}>
      <Group transform={[{ translateX: box / 2 }, { translateY: box / 2 }, { scale }]}>
        <Ripple drawing={drawing} index={0} color={colors.outer} />
        <Ripple drawing={drawing} index={1} color={colors.outer} />
        <Part drawing={drawing} part="outer" opacity="outerOpacity" color={gauged ? L2_FACE_TRACK : colors.outer} />
        {gauged && <Part drawing={drawing} part="gauge" opacity="outerOpacity" color={colors.outer} />}
        <Part drawing={drawing} part="arc" opacity="arcOpacity" color={colors.outer} stroke={ARC_WIDTH} />
        <Part drawing={drawing} part="inner" opacity="innerOpacity" color={colors.inner} />
        <Part drawing={drawing} part="surface" color={colors.surface} />
        <Part drawing={drawing} part="eyes" color={L2_FACE_INK} />
        <Part drawing={drawing} part="eyes" color={L2_FACE_INK} stroke={EYE_EDGE} />
      </Group>
    </Canvas>
  </View>;
}

function toPath(path: string) {
  'worklet';
  return Skia.Path.MakeFromSVGString(path) ?? Skia.PathBuilder.Make().build();
}

function Part({ drawing, part, opacity, color, stroke }: {
  drawing: SharedValue<FaceDrawing>; part: 'outer' | 'gauge' | 'arc' | 'inner' | 'surface' | 'eyes';
  opacity?: 'outerOpacity' | 'arcOpacity' | 'innerOpacity'; color: string; stroke?: number;
}) {
  const path = useDerivedValue(() => toPath(drawing.get()[part]));
  const shown = useDerivedValue(() => opacity ? drawing.get()[opacity] : 1);
  return <Path path={path} color={color} opacity={shown} style={stroke ? 'stroke' : 'fill'} strokeWidth={stroke ?? 0} strokeCap="round" strokeJoin="round" />;
}

function Ripple({ drawing, index, color }: { drawing: SharedValue<FaceDrawing>; index: number; color: string }) {
  const path = useDerivedValue(() => toPath(drawing.get().ripples[index]?.path ?? ''));
  const shown = useDerivedValue(() => drawing.get().ripples[index]?.opacity ?? 0);
  return <Path path={path} color={color} opacity={shown} style="stroke" strokeWidth={2.6} />;
}
