/**
 * Orbit intent is independent of movement and of the renderer. Angles are radians.
 * Input only moves the goals (`*Goal`); `settleOrbit` eases the rendered values toward them every
 * frame, so mouse, trackpad and touch all feel equally smooth regardless of event rate.
 */
export type CameraIntent = {
  angle: number; pitch: number; distance: number;
  angleGoal: number; pitchGoal: number; distanceGoal: number;
  /** Radians per second carried after a drag is released. */
  spin: number;
  dragging: boolean; lastInput: number; tap: boolean;
  heading: number; walking: boolean; walkingSince: number; recenterAngle: number | null;
};

export const ORBIT = {
  // Low over-the-shoulder by default, like the concept frames: horizon and skyline in view.
  defaultPitch: 0.4, minPitch: 0.16, maxPitch: 1.15,
  defaultDistance: 11, minDistance: 5.5, maxDistance: 26,
  yawPerPixel: 0.0055, pitchPerPixel: 0.0042,
} as const;

export function cameraIntent(): CameraIntent {
  const angle = 1.17;
  return {
    angle, pitch: ORBIT.defaultPitch, distance: ORBIT.defaultDistance,
    angleGoal: angle, pitchGoal: ORBIT.defaultPitch, distanceGoal: ORBIT.defaultDistance,
    spin: 0, dragging: false, lastInput: 0, tap: false, heading: 0, walking: false, walkingSince: 0, recenterAngle: null,
  };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function orbit(intent: CameraIntent, dx: number, dy: number, now: number, dt = 0) {
  const turn = -dx * ORBIT.yawPerPixel;
  intent.angleGoal += turn;
  intent.pitchGoal = clamp(intent.pitchGoal + dy * ORBIT.pitchPerPixel, ORBIT.minPitch, ORBIT.maxPitch);
  // Remember the release speed for a short glide; ignore stale samples.
  if (dt > 0) intent.spin = intent.spin * 0.6 + (turn / Math.max(dt, 1 / 240)) * 0.4;
  intent.lastInput = now; intent.recenterAngle = null;
}

export function zoomOrbit(intent: CameraIntent, factor: number, now: number) {
  intent.distanceGoal = clamp(intent.distanceGoal * factor, ORBIT.minDistance, ORBIT.maxDistance);
  intent.lastInput = now; intent.recenterAngle = null;
}

export function isGroundTap(travel: number, elapsed: number, pointers: number) {
  return travel <= 6 && elapsed <= 300 && pointers === 1;
}

/** After a drag, keep turning briefly, then stop. Called once on release. */
export function releaseOrbit(intent: CameraIntent, reducedMotion: boolean) {
  intent.dragging = false;
  if (reducedMotion || Math.abs(intent.spin) < 0.4) intent.spin = 0;
  else intent.spin = clamp(intent.spin, -6, 6);
}

/** Ease rendered values toward their goals. Exponential smoothing is frame-rate independent. */
export function settleOrbit(intent: CameraIntent, delta: number, reducedMotion: boolean) {
  const dt = Math.min(delta, 0.1);
  if (!intent.dragging && intent.spin) {
    intent.angleGoal += intent.spin * dt;
    intent.spin *= Math.exp(-dt * 5);
    if (Math.abs(intent.spin) < 0.02) intent.spin = 0;
  }
  if (reducedMotion) { intent.angle = intent.angleGoal; intent.pitch = intent.pitchGoal; intent.distance = intent.distanceGoal; return; }
  const turn = 1 - Math.exp(-dt * 16), zoom = 1 - Math.exp(-dt * 10);
  intent.angle += (intent.angleGoal - intent.angle) * turn;
  intent.pitch += (intent.pitchGoal - intent.pitch) * turn;
  intent.distance += (intent.distanceGoal - intent.distance) * zoom;
}

/** While walking without touching the camera, swing gently behind the player. */
export function recenterOrbit(intent: CameraIntent, now: number, delta: number, reducedMotion: boolean) {
  if (!intent.walking || intent.dragging || intent.spin || now - Math.max(intent.lastInput, intent.walkingSince) < 1.2) return;
  // Freeze the goal for this walking burst: chasing camera-relative strafing spins forever.
  intent.recenterAngle ??= -Math.PI / 2 - intent.heading;
  const behind = intent.recenterAngle;
  const difference = Math.atan2(Math.sin(behind - intent.angleGoal), Math.cos(behind - intent.angleGoal));
  intent.angleGoal += difference * (reducedMotion ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * 0.9));
}
