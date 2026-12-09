/**
 * L2's face, measured from the brand mark (assets/brand/l2-face-smile-transparent.svg) in its own units.
 * Every renderer (the web face, the native face) draws from these numbers, so L2 has one set of proportions
 * at every size. Change the brand mark and these together.
 */
export const L2_FACE_GEOMETRY = {
  diameter: 372,
  inner: 336,
  surface: 296,
  eye: 52,
  /** Centre to centre. */
  eyeSpacing: 78,
  /** The eyes sit a little above the middle of the face. */
  eyeRise: 10,
} as const;

const g = L2_FACE_GEOMETRY;

/** A length on the face as a fraction of the face's diameter. */
export const faceFraction = (units: number) => units / g.diameter;

/**
 * Where a closed lid's edge sits, in eye diameters from the eye's centre (negative is up),
 * for a lid at `position` percent (0 open, 100 fully over the eye) plus a blink (0 to 1).
 * A blink brings each lid 54% of the way across, so the two meet a little past the middle.
 */
export function lidEdge(lid: 'upper' | 'lower', position: number, blink = 0) {
  'worklet';
  const travel = position / 100 + blink * 0.54;
  return lid === 'upper' ? -0.5 + travel : 0.5 - travel;
}
