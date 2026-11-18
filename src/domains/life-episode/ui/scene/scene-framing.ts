import type { NeighborhoodWorld, WorldPoint } from "../../world";

/** Detailed façades face +x/+z. Keep every conversation inside that camera quarter. */
export function overShoulder(angle: number) {
  const low = 0.08, high = Math.PI / 2 - 0.08, a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (a >= low && a <= high) return a;
  const gap = (b: number) => Math.min(Math.abs(a - b), Math.PI * 2 - Math.abs(a - b));
  return gap(low) < gap(high) ? low : high;
}

export function conversationFrame(player: WorldPoint, speaker: WorldPoint & { talkDistance?: number }, aspect: number, world: NeighborhoodWorld) {
  const portrait = aspect < 0.85;
  const back = Math.atan2(player.y - speaker.y, player.x - speaker.x);
  // Pick the shoulder with the most projected separation, including after quadrant clamping.
  const candidates = [overShoulder(back + 0.95), overShoulder(back - 0.95)];
  const angle = candidates.sort((a, b) => Math.abs(Math.sin(b - back)) - Math.abs(Math.sin(a - back)))[0];
  const distance = Math.max(speaker.talkDistance ?? (portrait ? 5.5 : 4.9), Math.hypot(player.x - speaker.x, player.y - speaker.y) * (portrait ? 2.7 : 2.8));
  const pitch = portrait ? 0.45 : 0.42;
  const target = { x: player.x * 0.35 + speaker.x * 0.65, y: portrait ? 0.35 : 0.75, z: player.y * 0.35 + speaker.y * 0.65 };
  const horizontal = distance / Math.hypot(1, pitch);
  const eye = { x: target.x + Math.cos(angle) * horizontal, y: target.y + horizontal * pitch, z: target.z + Math.sin(angle) * horizontal };
  // Architecture between the lens and the speaker dissolves (sight-fade); the shot keeps its distance.
  void world;
  const actualDistance = Math.hypot(eye.x - target.x, eye.y - target.y, eye.z - target.z);
  let fov = Math.min(72, 2 * Math.atan(Math.tan((portrait ? 64 : 38) * Math.PI / 360) * distance / actualDistance) * 180 / Math.PI);
  let horizontalShift = 0;
  if (portrait) {
    // Fit the actual two heads after architecture shortens the camera boom.
    const dx = target.x - eye.x, dy = target.y - eye.y, dz = target.z - eye.z;
    const length = Math.hypot(dx, dy, dz), ground = Math.hypot(dx, dz);
    const projectedX = (point: WorldPoint) => {
      const x = point.x - eye.x, y = 0.88 - eye.y, z = point.y - eye.z;
      return ((x * -dz + z * dx) / ground) / ((x * dx + y * dy + z * dz) / length);
    };
    const learner = projectedX(player), npc = projectedX(speaker);
    const lens = Math.max(Math.tan(fov * Math.PI / 360), Math.abs(learner - npc) / (0.85 * aspect));
    fov = Math.min(94, 2 * Math.atan(lens) * 180 / Math.PI);
    horizontalShift = (learner + npc) / (4 * Math.tan(fov * Math.PI / 360) * aspect);
  }
  return { angle, distance, pitch, target, eye, fov, horizontalShift };
}

/** Inflated architectural bounds include awnings and the stall counter, not just collision tiles. */
export function clearCompanionPoint(world: NeighborhoodWorld, point: WorldPoint, radius = 0.38): WorldPoint {
  const result = { ...point };
  for (const b of world.buildings) {
    const minX = b.x - 0.6 - radius, maxX = b.x + b.width - 0.4 + radius;
    const minY = b.y - 0.6 - radius, maxY = b.y + b.depth + (b.awning ? 0.2 : -0.4) + radius;
    if (result.x <= minX || result.x >= maxX || result.y <= minY || result.y >= maxY) continue;
    const sides = [
      { distance: result.x - minX, x: minX - 0.01, y: result.y },
      { distance: maxX - result.x, x: maxX + 0.01, y: result.y },
      { distance: result.y - minY, x: result.x, y: minY - 0.01 },
      { distance: maxY - result.y, x: result.x, y: maxY + 0.01 },
    ].sort((a, b) => a.distance - b.distance);
    result.x = sides[0].x; result.y = sides[0].y;
  }
  return result;
}

export type ScreenBounds = { left: number; right: number; top: number; bottom: number };

/** Choose the nearest free side of projected people/panels, inside the HUD/dock safe area. */
export function placeBeside(preferred: { x: number; y: number }, width: number, height: number, obstacles: ScreenBounds[], viewport: ScreenBounds): ScreenBounds {
  const gap = 12;
  const clampX = (x: number) => Math.max(viewport.left, Math.min(viewport.right - width, x));
  const clampY = (y: number) => Math.max(viewport.top, Math.min(viewport.bottom - height, y));
  const xs = [preferred.x - width / 2, ...obstacles.flatMap(b => [b.left - gap - width, b.right + gap])];
  const ys = [preferred.y, ...obstacles.flatMap(b => [b.top - gap - height, b.bottom + gap])];
  let best = { left: clampX(xs[0]), right: clampX(xs[0]) + width, top: clampY(ys[0]), bottom: clampY(ys[0]) + height };
  let bestOverlap = Infinity, bestDistance = Infinity;
  for (const x of xs) for (const y of ys) {
    const left = clampX(x), top = clampY(y);
    const rect = { left, right: left + width, top, bottom: top + height };
    const overlap = obstacles.reduce((sum, b) => sum + Math.max(0, Math.min(rect.right + gap, b.right) - Math.max(rect.left - gap, b.left)) * Math.max(0, Math.min(rect.bottom + gap, b.bottom) - Math.max(rect.top - gap, b.top)), 0);
    const travel = Math.hypot(left + width / 2 - preferred.x, top - preferred.y);
    if (overlap < bestOverlap || (overlap === bestOverlap && travel < bestDistance)) { best = rect; bestOverlap = overlap; bestDistance = travel; }
  }
  return best;
}
