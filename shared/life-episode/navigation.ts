import type { LifeFootprint, LifePoint, LifeVenue, LifeWorldPack } from "./world_pack";

export const BODY_RADIUS = 15;
export const LIFE_NAVIGATION_STEP = 40;
export const LIFE_VENUE_REACH = 105;

export const distance = (a: LifePoint, b: LifePoint) => Math.hypot(a.x - b.x, a.y - b.y);

function lerp(a: LifePoint, b: LifePoint, t: number): LifePoint {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function expanded(shape: LifeFootprint): LifeFootprint {
  if (shape.kind === "ellipse") {
    // Scaling by the smaller radius encloses the circular body clearance on all sides.
    const scale = 1 + BODY_RADIUS / Math.min(shape.rx, shape.ry);
    return { ...shape, rx: shape.rx * scale, ry: shape.ry * scale };
  }
  return {
    kind: "rect", x: shape.x - BODY_RADIUS, y: shape.y - BODY_RADIUS,
    width: shape.width + 2 * BODY_RADIUS, height: shape.height + 2 * BODY_RADIUS,
  };
}

function footprintHits(shape: LifeFootprint, from: LifePoint, to: LifePoint): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (shape.kind === "ellipse") {
    const x = (from.x - shape.x) / shape.rx;
    const y = (from.y - shape.y) / shape.ry;
    const u = dx / shape.rx;
    const v = dy / shape.ry;
    const lengthSquared = u * u + v * v;
    const t = lengthSquared ? Math.max(0, Math.min(1, -(x * u + y * v) / lengthSquared)) : 0;
    return (x + t * u) ** 2 + (y + t * v) ** 2 <= 1;
  }
  const right = shape.x + shape.width;
  const bottom = shape.y + shape.height;
  if (Math.max(from.x, to.x) < shape.x || Math.min(from.x, to.x) > right ||
      Math.max(from.y, to.y) < shape.y || Math.min(from.y, to.y) > bottom) return false;
  const tx1 = dx === 0 ? -Infinity : (shape.x - from.x) / dx;
  const tx2 = dx === 0 ? Infinity : (right - from.x) / dx;
  const ty1 = dy === 0 ? -Infinity : (shape.y - from.y) / dy;
  const ty2 = dy === 0 ? Infinity : (bottom - from.y) / dy;
  return Math.max(0, Math.min(tx1, tx2), Math.min(ty1, ty2)) <=
    Math.min(1, Math.max(tx1, tx2), Math.max(ty1, ty2));
}

function ground(pack: LifeWorldPack) {
  const shapes = [...pack.buildings, ...pack.props].flatMap(item => item.footprint ? [expanded(item.footprint)] : []);
  const inside = (p: LifePoint) =>
    p.x >= BODY_RADIUS && p.x <= pack.width - BODY_RADIUS &&
    p.y >= BODY_RADIUS && p.y <= pack.height - BODY_RADIUS;
  const segmentClear = (a: LifePoint, b: LifePoint) =>
    inside(a) && inside(b) && !shapes.some(shape => footprintHits(shape, a, b));
  return { clear: (p: LifePoint) => segmentClear(p, p), segmentClear };
}

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

type HeapEntry = { id: number; score: number };

function searchQueue() {
  const heap: HeapEntry[] = [];
  return {
    push(entry: HeapEntry) {
      let index = heap.length;
      heap.push(entry);
      while (index > 0) {
        const parent = (index - 1) >> 1;
        if (heap[parent].score <= entry.score) break;
        heap[index] = heap[parent];
        index = parent;
      }
      heap[index] = entry;
    },
    pop(): HeapEntry | undefined {
      const first = heap[0];
      const last = heap.pop();
      if (!last || heap.length === 0) return first;
      let index = 0;
      while (index * 2 + 1 < heap.length) {
        let child = index * 2 + 1;
        if (child + 1 < heap.length && heap[child + 1].score < heap[child].score) child++;
        if (heap[child].score >= last.score) break;
        heap[index] = heap[child];
        index = child;
      }
      heap[index] = last;
      return first;
    },
  };
}

export function createWorldNavigation(pack: LifeWorldPack) {
  const { clear, segmentClear } = ground(pack);
  const step = LIFE_NAVIGATION_STEP;
  const cols = Math.ceil(pack.width / step);
  const rows = Math.ceil(pack.height / step);
  const point = (id: number) => ({ x: (id % cols) * step, y: Math.floor(id / cols) * step });
  const grid = new Uint8Array(cols * rows);
  for (let id = 0; id < grid.length; id++) grid[id] = Number(clear(point(id)));

  function nearest(p: LifePoint, radius = 160): LifePoint | null {
    if (clear(p)) return p;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(radius) || radius <= 0) return null;
    const rings = Math.ceil(radius / (step / 2));
    for (let ring = 1; ring <= rings; ring++) {
      const r = radius * ring / rings;
      for (let i = 0; i < 24; i++) {
        const angle = i * Math.PI / 12;
        const candidate = { x: p.x + Math.cos(angle) * r, y: p.y + Math.sin(angle) * r };
        if (clear(candidate)) return candidate;
      }
    }
    return null;
  }

  function snap(p: LifePoint): number {
    const column = Math.round(p.x / step);
    const row = Math.round(p.y / step);
    let best = -1;
    let bestDistance = Infinity;
    for (let y = Math.max(0, row - 3); y <= Math.min(rows - 1, row + 3); y++) {
      for (let x = Math.max(0, column - 3); x <= Math.min(cols - 1, column + 3); x++) {
        const id = y * cols + x;
        if (!grid[id]) continue;
        const candidate = point(id);
        const d = distance(p, candidate);
        if (d >= bestDistance || !segmentClear(p, candidate)) continue;
        best = id;
        bestDistance = d;
      }
    }
    return best;
  }

  /** Waypoints exclude the start and include the exact destination. */
  function route(start: LifePoint, end: LifePoint): LifePoint[] {
    if (segmentClear(start, end)) return [end];
    if (!clear(start) || !clear(end)) return [];
    const origin = snap(start);
    const goal = snap(end);
    if (origin < 0 || goal < 0) return [];

    const goalPoint = point(goal);
    const costs = new Float64Array(grid.length).fill(Infinity);
    const previous = new Int32Array(grid.length).fill(-1);
    const closed = new Uint8Array(grid.length);
    const queue = searchQueue();
    costs[origin] = 0;
    queue.push({ id: origin, score: distance(point(origin), goalPoint) });
    for (let entry = queue.pop(); entry; entry = queue.pop()) {
      const at = entry.id;
      if (closed[at]) continue;
      if (at === goal) {
        const path = [end];
        for (let id = goal; id !== -1; id = previous[id]) path.push(point(id));
        path.push(start);
        path.reverse();

        const waypoints: LifePoint[] = [];
        let index = 0;
        while (index < path.length - 1) {
          let next = path.length - 1;
          while (next > index + 1 && !segmentClear(path[index], path[next])) next--;
          waypoints.push(path[next]);
          index = next;
        }
        return waypoints;
      }
      closed[at] = 1;
      const p = point(at);
      for (const [dx, dy] of directions) {
        const column = at % cols + dx;
        const row = Math.floor(at / cols) + dy;
        if (column < 0 || column >= cols || row < 0 || row >= rows) continue;
        const id = row * cols + column;
        if (!grid[id] || closed[id]) continue;
        const q = point(id);
        const cost = costs[at] + (dx && dy ? step * Math.SQRT2 : step);
        if (cost >= costs[id] || !segmentClear(p, q)) continue;
        costs[id] = cost;
        previous[id] = at;
        queue.push({ id, score: cost + distance(q, goalPoint) });
      }
    }
    return [];
  }

  function move(p: LifePoint, delta: LifePoint): LifePoint {
    if (!clear(p) || !Number.isFinite(delta.x) || !Number.isFinite(delta.y)) return p;
    const steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.y) / 8));
    if (!Number.isFinite(steps)) return p;
    let next = p;
    for (let i = 0; i < steps; i++) {
      const x = next.x + delta.x / steps;
      const y = next.y + delta.y / steps;
      if (segmentClear(next, { x, y })) {
        next = { x, y };
      } else {
        const start = next;
        if (x !== next.x && segmentClear(next, { x, y: next.y })) next = { x, y: next.y };
        if (y !== next.y && segmentClear(next, { x: next.x, y })) next = { x: next.x, y };
        if (start === next) break;
      }
    }
    return next;
  }

  return { clear, segmentClear, nearest, route, move };
}

export type LifeWorldNavigation = ReturnType<typeof createWorldNavigation>;

export function findVenueApproachPoint(nav: LifeWorldNavigation, venue: LifeVenue) {
  return nav.nearest(venue.entrance, LIFE_VENUE_REACH);
}

/** Round corners and gently bow straight stretches where the body can still clear the scenery. */
export function flowingTrail(path: readonly LifePoint[], clear: LifeWorldNavigation["segmentClear"]): LifePoint[] {
  const points = path.filter((point, index) => index === 0 || distance(path[index - 1], point) > 0);
  const rounded = points.slice(0, 1);
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const cut = Math.min(44, distance(a, b) / 3, distance(b, c) / 3);
    const entry = lerp(b, a, cut / distance(a, b));
    const exit = lerp(b, c, cut / distance(b, c));
    const arc = [entry, ...[0.25, 0.5, 0.75].map(t => lerp(lerp(entry, b, t), lerp(b, exit, t), t)), exit];
    rounded.push(...(arc.every((point, j) => clear(j === 0 ? rounded[rounded.length - 1] : arc[j - 1], point)) ? arc : [b]));
  }
  if (points.length > 1) rounded.push(points[points.length - 1]);

  const result = rounded.slice(0, 1);
  for (let i = 1; i < rounded.length; i++) {
    const a = rounded[i - 1];
    const b = rounded[i];
    const length = distance(a, b);
    if (length <= 60) {
      result.push(b);
      continue;
    }
    const steps = Math.ceil(length / 12);
    const bend = Array.from({ length: steps - 1 }, (_, j) => {
      const t = (j + 1) / steps;
      const point = lerp(a, b, t);
      const drift = Math.sin(t * Math.PI) ** 2 * Math.min(24, length * 0.06);
      return { x: point.x - (b.y - a.y) / length * drift, y: point.y + (b.x - a.x) / length * drift };
    });
    bend.push(b);
    result.push(...(bend.every((point, j) => clear(j === 0 ? a : bend[j - 1], point)) ? bend : [b]));
  }
  return result;
}

/** Ground checks for reducer events need no A* grid. */
export function isWorldSegmentWalkable(pack: LifeWorldPack, from: LifePoint, to: LifePoint): boolean {
  return ground(pack).segmentClear(from, to);
}
