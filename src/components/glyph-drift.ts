/**
 * Pure motion math for the ambient glyph field. Kept free of DOM access so the
 * behaviour can be reasoned about and tested without a browser.
 */

export type Point = { x: number; y: number };

export const ORIGIN: Point = { x: 0, y: 0 };

/**
 * How far a glyph should lean away from the pointer.
 *
 * Measured from the glyph's *resting* position rather than its current
 * displaced one: that keeps the target a pure function of pointer position, so
 * the spring chasing it can never feed back into itself and oscillate.
 *
 * Falloff is quadratic, which keeps the edge of the radius imperceptible
 * instead of switching on with a visible step.
 */
export function repulsionOffset(
  home: Point,
  pointer: Point,
  radius: number,
  strength: number,
): Point {
  const dx = home.x - pointer.x;
  const dy = home.y - pointer.y;
  const distance = Math.hypot(dx, dy);
  // Guard the degenerate centre case; it would divide by zero and the pointer
  // landing exactly on a glyph's centroid is not worth a special direction.
  if (distance >= radius || distance < 0.001) return ORIGIN;
  const falloff = (1 - distance / radius) ** 2;
  const scale = (strength * falloff) / distance;
  return { x: dx * scale, y: dy * scale };
}

export type SpringState = { value: number; velocity: number };

/** One step of a damped spring toward `target`. */
export function springStep(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
): SpringState {
  const velocity = (state.velocity + (target - state.value) * stiffness) * damping;
  return { value: state.value + velocity, velocity };
}

/** True once a spring is close enough to its target to stop animating. */
export function isSettled(state: SpringState, target: number, epsilon: number) {
  return Math.abs(target - state.value) < epsilon && Math.abs(state.velocity) < epsilon;
}
