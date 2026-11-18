import type { CastId, Place } from "./model";

export type WorldPoint = { x: number; y: number };
export type WorldBounds = WorldPoint & { width: number; depth: number };
export type WorldDistrict = { id: string; name: string; bounds: WorldBounds; arrival: WorldPoint };
/** Authored silhouettes. Repeated detail is assembled into instanced batches by the renderer. */
export type WorldLandmark = WorldBounds & {
  id: string;
  kind: "transitStation" | "ruinHologram" | "verticalGarden" | "facadeGarden" | "solarPergola" | "lightBridge" | "deliveryLockers" | "mistingArch" | "chargingPole" | "holoCross" | "laundry" | "roofBlock" | "dome" | "bellTower" | "umbrellaPine" | "slimTower" | "infill" | "streetCorner";
  height: number;
  turn?: number;
  blocks?: boolean;
  profile?: "temple" | "arch";
  sign?: string;
};
export type WorldTransitRoute = {
  id: string; kind: "maglev" | "solarBarge" | "pod" | "drone" | "eboard" | "airPod";
  points: (WorldPoint & { height: number })[];
  speed: number;
  /** Seconds spent at the first route point on each return. */
  dwell: number;
  phase?: number;
  visibility?: "sky";
  guide?: boolean;
};
export type CharacterModelId = "player" | "rita" | "davide" | "chiara" | "bruno" | "giulia" | "nino" | "leo" | "ada" | "elena" | "headphones" | "businesswoman";
export type CharacterLook = { model?: CharacterModelId; skin: string; hair: string; shirt: string; trousers: string; apron?: string; hat?: string; backpack?: string; hairStyle?: "short" | "bun" | "long" | "bald" };
export type WorldBuilding = WorldPoint & {
  id: string; kind: "house" | "shop" | "stall" | "kiosk" | "restaurant";
  width: number; depth: number; floors: number; wall: string; roof: string;
  sign?: string; hologram?: boolean; solarCanopy?: boolean; rooftopGarden?: boolean; solarRoof?: boolean; lightBands?: boolean; awning?: string; place?: Place;
};
export type WorldProp = WorldPoint & {
  kind: "tree" | "lemonTree" | "cypress" | "planter" | "bench" | "fountain" | "lamp" | "cafeTable" | "vespa" | "crates" | "pigeons" | "flowerbed";
  blocks?: boolean;
  scale?: number;
  /** Quarter turns clockwise, seen from above. */
  turn?: number;
};
/** Passers-by who loop a route and sometimes say something in the target language. */
export type WorldWalker = { id: string; look: CharacterLook; route: WorldPoint[]; speed: number; rhythm?: { walkSeconds: number; restSeconds: number }; lines: { text: string; translation: string }[] };
export type CityTheme = {
  name: string;
  architecture: { roofStyle: "pitched" | "flat"; shutters: string; groundFloor: number; shopFloor: number; upperFloor: number };
  colors: { grass: string; grassAlt: string; paving: string; warmPaving: string; stone: string; cream: string; iron: string; wood: string; terracotta: string; flower: string; foliage: string; foliageLight: string; foliageDark: string; glass: string; water: string; waterLight: string; fruit: string; produce: string; yellow: string; orange: string; paper: string; soil: string; solar: string; transit: string; sky: string; horizon: string; sun: string; sunset: string };
  transit: { kind: "rail" | "tram"; from: WorldPoint; to: WorldPoint; height: number } | null;
  drone: (WorldPoint & { height: number }) | null;
  landmark: (WorldPoint & { kind: "dome" | "tower"; color: string; scale: number }) | null;
};
export type NeighborhoodWorld = {
  city: CityTheme;
  /** . grass, = paving, : warm paving, ~ water. Rows define the expandable world bounds. */
  tiles: string[];
  districts: WorldDistrict[];
  landmarks: WorldLandmark[];
  skyline?: WorldLandmark[];
  river?: WorldBounds & { waterLevel: number; wallHeight: number; lowerWalkwayWidth: number; stairsAt?: number };
  transitRoutes: WorldTransitRoute[];
  spawn: WorldPoint;
  buildings: WorldBuilding[];
  props: WorldProp[];
  residents: (WorldPoint & { role: CastId; talkDistance?: number; visible: "always" | "parcelHome" | "companyAccepted" })[];
  walkers: WorldWalker[];
  player: CharacterLook;
};

export const TILE_WIDTH = 64;
export const TILE_HEIGHT = 32;
export const PLAYER_RADIUS = 0.22;
export function project(point: WorldPoint): WorldPoint { return { x: (point.x - point.y) * TILE_WIDTH / 2, y: (point.x + point.y) * TILE_HEIGHT / 2 }; }
export function unproject(point: WorldPoint): WorldPoint { return { x: point.x / TILE_WIDTH + point.y / TILE_HEIGHT, y: point.y / TILE_HEIGHT - point.x / TILE_WIDTH }; }
export function distance(a: WorldPoint, b: WorldPoint) { return Math.hypot(a.x - b.x, a.y - b.y); }

const collisionGrids = new WeakMap<NeighborhoodWorld, Uint8Array>();
function collisionGrid(world: NeighborhoodWorld) {
  const cached = collisionGrids.get(world);
  if (cached) return cached;
  const width = world.tiles[0].length;
  const grid = new Uint8Array(width * world.tiles.length);
  world.tiles.forEach((row, y) => [...row].forEach((tile, x) => { grid[y * width + x] = tile === "~" ? 0 : 1; }));
  for (const b of [...world.buildings, ...world.landmarks.filter(l => l.blocks)]) for (let y = Math.ceil(b.y); y < b.y + b.depth; y++) for (let x = Math.ceil(b.x); x < b.x + b.width; x++) {
    if (y >= 0 && y < world.tiles.length && x >= 0 && x < width) grid[y * width + x] = 0;
  }
  for (const p of world.props) if (p.blocks) grid[Math.round(p.y) * width + Math.round(p.x)] = 0;
  collisionGrids.set(world, grid);
  return grid;
}

export function walkable(world: NeighborhoodWorld, point: WorldPoint) {
  const x = Math.round(point.x), y = Math.round(point.y);
  return x >= 0 && y >= 0 && y < world.tiles.length && x < world.tiles[0].length && collisionGrid(world)[y * world.tiles[0].length + x] === 1;
}

export function districtAt(world: NeighborhoodWorld, point: WorldPoint) {
  return world.districts.find(({ bounds: b }) => point.x >= b.x - 0.5 && point.x < b.x + b.width - 0.5 && point.y >= b.y - 0.5 && point.y < b.y + b.depth - 0.5) ?? null;
}

export function placeAt(places: { id: Place; entrance: WorldPoint }[], point: WorldPoint, radius = 1.7): Place | null {
  return places.map(place => ({ id: place.id, distance: distance(place.entrance, point) })).filter(place => place.distance < radius).sort((a, b) => a.distance - b.distance)[0]?.id ?? null;
}

function canStand(world: NeighborhoodWorld, point: WorldPoint) {
  return [-1, 1].every(dx => [-1, 1].every(dy => walkable(world, { x: point.x + dx * PLAYER_RADIUS, y: point.y + dy * PLAYER_RADIUS })));
}

/** Small substeps prevent tunnelling through a building after a slow frame. Sliding keeps controls forgiving. */
export function advancePosition(world: NeighborhoodWorld, current: WorldPoint, delta: WorldPoint): WorldPoint {
  const steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.y) / 0.15));
  let point = { ...current };
  for (let i = 0; i < steps; i++) {
    const nextX = { x: point.x + delta.x / steps, y: point.y };
    if (canStand(world, nextX)) point = nextX;
    const nextY = { x: point.x, y: point.y + delta.y / steps };
    if (canStand(world, nextY)) point = nextY;
  }
  return point;
}

/** A* prefers authored streets over grass. Four-way steps cannot cut through building corners. */
export function walkingPath(world: NeighborhoodWorld, from: WorldPoint, to: WorldPoint): WorldPoint[] {
  const start = { x: Math.round(from.x), y: Math.round(from.y) }, goal = { x: Math.round(to.x), y: Math.round(to.y) };
  if (!walkable(world, start) || !walkable(world, goal)) return [];
  const key = (p: WorldPoint) => `${p.x},${p.y}`;
  const heuristic = (point: WorldPoint) => Math.abs(point.x - goal.x) + Math.abs(point.y - goal.y);
  const open = new Map([[key(start), start]]), cost = new Map([[key(start), 0]]), previous = new Map<string, WorldPoint | null>([[key(start), null]]);
  while (open.size) {
    let point = start, best = Infinity;
    for (const [id, candidate] of open) {
      const score = cost.get(id)! + heuristic(candidate);
      if (score < best) { point = candidate; best = score; }
    }
    open.delete(key(point));
    if (key(point) === key(goal)) {
      const route: WorldPoint[] = [];
      let step: WorldPoint | null = point;
      while (step) { route.push(step); step = previous.get(key(step)) ?? null; }
      return route.reverse().slice(1);
    }
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const next = { x: point.x + dx, y: point.y + dy };
      if (!walkable(world, next)) continue;
      const stepCost = world.tiles[next.y][next.x] === "." ? 4 : 1;
      const nextCost = cost.get(key(point))! + stepCost;
      if (nextCost < (cost.get(key(next)) ?? Infinity)) { cost.set(key(next), nextCost); previous.set(key(next), point); open.set(key(next), next); }
    }
  }
  return [];
}

/** Keyboard and joystick intent follows the current camera heading. */
export function screenDirection(horizontal: number, vertical: number, cameraAngle: number): WorldPoint {
  const x = Math.sin(cameraAngle) * horizontal + Math.cos(cameraAngle) * vertical;
  const y = -Math.cos(cameraAngle) * horizontal + Math.sin(cameraAngle) * vertical;
  const length = Math.hypot(x, y);
  return length ? { x: x / length, y: y / length } : { x: 0, y: 0 };
}

/** Shared scene mapping also exercised by the second-city fixture. No city-specific defaults. */
export function sceneLayout(world: NeighborhoodWorld) {
  return {
    center: { x: (world.tiles[0].length - 1) / 2, y: (world.tiles.length - 1) / 2 },
    buildings: world.buildings.map(building => {
      const a = world.city.architecture;
      const height = building.kind === "stall" ? 2.35 : building.kind === "kiosk" ? 1.85
        : (building.kind === "house" ? a.groundFloor : a.shopFloor) + (building.floors - 1) * a.upperFloor + 0.25;
      return { building, height, signAnchor: { x: building.x - 0.5 + building.width / 2, y: height + 0.45, z: building.y - 0.5 + building.depth } };
    }),
    residents: world.residents.map(resident => ({ ...resident, anchor: { x: resident.x, y: 1.15, z: resident.y } })),
  };
}
