export type Point = { x: number; y: number };

export const ORIGIN: Point = { x: 0, y: 0 };

export function repulsionOffset(
  home: Point,
  pointer: Point,
  radius: number,
  strength: number,
): Point {
  const dx = home.x - pointer.x;
  const dy = home.y - pointer.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= radius || distance < 0.001) return ORIGIN;
  const falloff = (1 - distance / radius) ** 2;
  const scale = (strength * falloff) / distance;
  return { x: dx * scale, y: dy * scale };
}

export type SpringState = { value: number; velocity: number };

export function springStep(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
): SpringState {
  const velocity = (state.velocity + (target - state.value) * stiffness) * damping;
  return { value: state.value + velocity, velocity };
}

export function isSettled(state: SpringState, target: number, epsilon: number) {
  return Math.abs(target - state.value) < epsilon && Math.abs(state.velocity) < epsilon;
}
