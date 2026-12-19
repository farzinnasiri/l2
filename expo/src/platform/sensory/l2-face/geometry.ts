export const L2_FACE_GEOMETRY = {
  diameter: 372,
  inner: 336,
  surface: 296,
  eye: 52,
  eyeSpacing: 78,
  eyeRise: 10,
} as const;

const g = L2_FACE_GEOMETRY;

export const faceFraction = (units: number) => units / g.diameter;

export function lidEdge(lid: 'upper' | 'lower', position: number, blink = 0) {
  'worklet';
  const travel = position / 100 + blink * 0.54;
  return lid === 'upper' ? -0.5 + travel : 0.5 - travel;
}
