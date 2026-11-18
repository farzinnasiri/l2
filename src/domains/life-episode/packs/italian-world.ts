import { walkingPath, walkable, type NeighborhoodWorld } from "../world";
import { italianDistricts, italianLandmarks, italianTransitRoutes, districtBuildings, districtProps, districtWalkers } from "./italian-districts";
import { italianSkyline } from "./italian-skyline";

const tiles = Array.from({ length: 64 }, () => Array.from({ length: 78 }, () => "."));
function pave(x: number, y: number, width: number, depth: number, tile = "=") {
  for (let row = y; row < y + depth; row++) for (let column = x; column < x + width; column++) tiles[row][column] = tile;
}
pave(0, 10, 34, 4); pave(13, 0, 4, 26); pave(5, 5, 24, 2); pave(5, 20, 24, 2);
pave(5, 5, 2, 17); pave(27, 5, 2, 17); pave(10, 7, 12, 12, ":");
// Continuous streets connect the old square, station, lanes, park and both riverbanks.
pave(9, 6, 3, 4); pave(0, 10, 78, 4); pave(13, 20, 4, 44);
pave(27, 20, 3, 42); pave(34, 10, 4, 54); pave(3, 29, 75, 3);
pave(3, 40, 75, 4); pave(3, 55, 75, 3); pave(72, 10, 4, 54);
pave(38, 5, 20, 10, ":"); pave(34, 22, 44, 10, ":");
pave(7, 34, 22, 17, ":"); pave(58, 34, 16, 17, ":");
pave(44, 32, 4, 32); pave(55, 32, 4, 32);
pave(48, 0, 7, 64, "~");
// The channel runs through the whole city; crossings retain the connected street graph.
pave(48, 7, 7, 7, ":"); pave(48, 29, 7, 3);
pave(44, 40, 15, 4); pave(44, 55, 15, 3);
// Stone square, rather than scattered grass cells; the fountain basin is not walkable.
pave(4, 6, 25, 16, ":"); pave(15, 12, 3, 3, "~");

/** A larger neighborhood is more rows and placed pieces, not a new background painting. */
export const italianWorld: NeighborhoodWorld = {
  city: {
    name: "Roma",
    architecture: { roofStyle: "pitched", shutters: "#355c45", groundFloor: 1.8, shopFloor: 1.8, upperFloor: 1.4 },
    colors: { grass: "#8eaa72", grassAlt: "#86a16a", paving: "#dcc5a3", warmPaving: "#e8d8bc", stone: "#dcc5a3", cream: "#f1e5cf", iron: "#244f56", wood: "#936b49", terracotta: "#b9654a", flower: "#d95d8c", foliage: "#75904f", foliageLight: "#8fa66a", foliageDark: "#355c45", glass: "#6caeb9", water: "#76b5bd", waterLight: "#afd1ce", fruit: "#f5d33f", produce: "#c84b38", yellow: "#f2c84b", orange: "#ec8b2e", paper: "#f1e5cf", soil: "#6b4f36", solar: "#244f56", transit: "#f1e5cf", sky: "#8bc7ed", horizon: "#c2dde7", sun: "#fff1d8", sunset: "#ffd49a" },
    transit: null,
    drone: null,
    landmark: null,
  },
  // The kit supplies all planting; plain paved cells retire the old cone-grass scatter.
  tiles: tiles.map(row => row.map(tile => tile === "." ? "=" : tile).join("")), spawn: { x: 9, y: 8 },
  districts: italianDistricts, landmarks: italianLandmarks, transitRoutes: italianTransitRoutes,
  skyline: italianSkyline,
  river: { x: 48, y: -120, width: 7, depth: 332, waterLevel: -2.6, wallHeight: 2.8, lowerWalkwayWidth: 0.85, stairsAt: 50 },
  player: { model: "player", skin: "#e0b48c", hair: "#3b2f27", shirt: "#3f78c8", trousers: "#2f3e52", backpack: "#ec8b2e" },
  buildings: [
    ...districtBuildings,
    { id: "home", kind: "house", x: 7, y: 2, width: 4, depth: 4, floors: 3, wall: "#ebbd6e", roof: "#c4643f", sign: "Casa", rooftopGarden: true, solarRoof: true, lightBands: true, place: "home" },
    { id: "florist", kind: "shop", x: 1, y: 6, width: 3, depth: 3, floors: 2, wall: "#f0d8c6", roof: "#c97752", sign: "Fiori", awning: "#5f9470" },
    { id: "market", kind: "stall", x: 7, y: 18, width: 3, depth: 2, floors: 1, wall: "#936b49", roof: "#db816a", sign: "Rita", awning: "#db816a", place: "market" },
    { id: "restaurant", kind: "restaurant", x: 21, y: 4, width: 5, depth: 4, floors: 2, wall: "#eba47c", roof: "#b9553b", sign: "Da Nino", hologram: true, rooftopGarden: true, solarRoof: true, awning: "#b23a32", place: "restaurant" },
    { id: "kiosk", kind: "kiosk", x: 22, y: 16, width: 3, depth: 2, floors: 1, wall: "#4f7d6a", roof: "#3d6655", sign: "Edicola", place: "kiosk" },
    { id: "bakery", kind: "shop", x: 18, y: 0, width: 4, depth: 3, floors: 2, wall: "#f2da9f", roof: "#c4673f", sign: "Pane", awning: "#c48a3a" },
    { id: "apartments", kind: "house", x: 30, y: 5, width: 3, depth: 4, floors: 3, wall: "#dc8a6c", roof: "#a8513a" },
    { id: "cafe", kind: "shop", x: 18, y: 22, width: 4, depth: 3, floors: 2, wall: "#f3cdb0", roof: "#bf6a45", sign: "Caffè", hologram: true, rooftopGarden: true, awning: "#2f6f73" },
    { id: "studio", kind: "house", x: 8, y: 22, width: 3, depth: 3, floors: 2, wall: "#e9d1a0", roof: "#b8613f" },
  ],
  props: [
    ...districtProps,
    { kind: "fountain", x: 16, y: 13, blocks: true },
    { kind: "tree", x: 11, y: 10, blocks: true }, { kind: "lemonTree", x: 20, y: 16, blocks: true },
    { kind: "tree", x: 3, y: 3, blocks: true }, { kind: "tree", x: 30, y: 19, blocks: true },
    { kind: "lemonTree", x: 24, y: 22, blocks: true }, { kind: "tree", x: 2, y: 14, blocks: true },
    { kind: "lemonTree", x: 11, y: 17, blocks: true }, { kind: "lemonTree", x: 20, y: 8, blocks: true },
    { kind: "tree", x: 25, y: 1, blocks: true }, { kind: "tree", x: 31, y: 13, blocks: true }, { kind: "tree", x: 12, y: 24, blocks: true },
    { kind: "tree", x: 3, y: 24, blocks: true }, { kind: "tree", x: 32, y: 16, blocks: true },
    { kind: "cypress", x: 0, y: 1, blocks: true }, { kind: "cypress", x: 0, y: 3, blocks: true }, { kind: "cypress", x: 33, y: 1, blocks: true },
    { kind: "cypress", x: 33, y: 3, blocks: true }, { kind: "cypress", x: 31, y: 24, blocks: true }, { kind: "cypress", x: 33, y: 24, blocks: true },
    { kind: "cypress", x: 16, y: 24, blocks: true }, { kind: "cypress", x: 4, y: 9, blocks: true },
    { kind: "planter", x: 8, y: 7 }, { kind: "planter", x: 22, y: 9 }, { kind: "planter", x: 26, y: 9 },
    { kind: "flowerbed", x: 2, y: 10 }, { kind: "flowerbed", x: 30, y: 10 }, { kind: "flowerbed", x: 25, y: 15 },
    { kind: "bench", x: 12, y: 16 }, { kind: "bench", x: 19, y: 10, turn: 1 }, { kind: "bench", x: 23, y: 19 },
    { kind: "lamp", x: 6, y: 10 }, { kind: "lamp", x: 27, y: 14 }, { kind: "lamp", x: 16, y: 20 }, { kind: "lamp", x: 13, y: 9 },
    { kind: "cafeTable", x: 21, y: 9 }, { kind: "cafeTable", x: 26.6, y: 8 }, { kind: "cafeTable", x: 19, y: 25.2 }, { kind: "cafeTable", x: 21.4, y: 25.4 },
    { kind: "vespa", x: 17.6, y: 6.4, turn: 1 }, { kind: "crates", x: 10.2, y: 15.4 }, { kind: "crates", x: 6.3, y: 15.2 },
    { kind: "pigeons", x: 14.2, y: 15.6 }, { kind: "pigeons", x: 18.4, y: 12.2 },
  ],
  walkers: [
    ...districtWalkers,
    { id: "bruno", speed: 1.1, look: { model: "bruno", skin: "#d9b08f", hair: "#d8d4cc", shirt: "#8a6d52", trousers: "#5b5547", hat: "#6e6150", hairStyle: "short" },
      route: [{ x: 6, y: 10 }, { x: 27, y: 10 }, { x: 27, y: 21 }, { x: 12, y: 21 }, { x: 12, y: 10 }],
      lines: [{ text: "Che bella giornata!", translation: "What a lovely day!" }, { text: "Buongiorno a tutti!", translation: "Good morning, everyone!" }, { text: "Oggi fa caldo, eh?", translation: "It's hot today, huh?" }] },
    { id: "giulia", speed: 1.6, look: { model: "giulia", skin: "#c99a74", hair: "#2a2320", shirt: "#d0646a", trousers: "#384451", hairStyle: "bun" },
      route: [{ x: 28, y: 7 }, { x: 28, y: 21 }],
      lines: [{ text: "Scusi, permesso!", translation: "Excuse me, coming through!" }, { text: "Sono in ritardo!", translation: "I'm late!" }] },
    { id: "marco", speed: 1.25, look: { model: "headphones", skin: "#b9875f", hair: "#4a3628", shirt: "#e1c35f", trousers: "#3e4c5c", hairStyle: "short" },
      route: [{ x: 5, y: 11 }, { x: 27, y: 11 }],
      lines: [{ text: "Ciao! A dopo!", translation: "Hi! See you later!" }, { text: "Dove ho messo le chiavi?", translation: "Where did I put my keys?" }, { text: "Un caffè al volo?", translation: "A quick coffee?" }] },
  ],
  residents: [
    { role: "merchant", x: 8, y: 18.5, visible: "always" },
    { role: "host", x: 22.2, y: 8.1, visible: "always" },
    { role: "colleague", x: 24.4, y: 8.7, visible: "companyAccepted" },
    { role: "courier", x: 9.3, y: 6.1, visible: "parcelHome" },
  ],
};

/** Visual placements belong to the Rome pack, independently of the generic world kinds. */
export type ItalianKitInstance = { asset: string; x: number; y: number; height?: number; scale?: number | [number, number, number]; turn?: number; pitch?: number };
export const italianBuildingTurns: Record<string, number> = { market: Math.PI };

// Half-width 1.25 and depth 2.5 in the approach direction, leaving the counter behind the anchor.
export const italianConversationApproaches = [
  { x: 10, y: 7, dx: 0, dy: 1 }, { x: 8, y: 17, dx: 0, dy: -1 }, { x: 15, y: 15, dx: 0, dy: 1 },
  { x: 23, y: 18, dx: 0, dy: 1 }, { x: 23, y: 9, dx: 0, dy: 1 },
  { x: 43, y: 12, dx: 0, dy: 1 }, { x: 35, y: 25, dx: 1, dy: 0 },
  { x: 38, y: 29, dx: 1, dy: 0 }, { x: 46, y: 39, dx: 0, dy: 1 },
  { x: 18, y: 42, dx: 0, dy: 1 }, { x: 66, y: 43, dx: 1, dy: 0 },
];
export function inItalianConversationApproach(p: { x: number; y: number }, padding = 0) {
  return italianConversationApproaches.some(a => {
    const x = p.x - a.x, y = p.y - a.y;
    const along = x * a.dx + y * a.dy, across = x * -a.dy + y * a.dx;
    return along >= -0.2 - padding && along <= 2.5 + padding && Math.abs(across) <= 1.25 + padding;
  });
}

// Physical props and entire walker segments yield to conversation approaches.
italianWorld.props = italianWorld.props.filter(p => !["pigeons", "vespa", "crates"].includes(p.kind) && !inItalianConversationApproach(p, .7));
const walkerWorld: NeighborhoodWorld = { ...italianWorld, tiles: italianWorld.tiles.map((row, y) => [...row].map((tile, x) => inItalianConversationApproach({ x, y }, .5) ? "~" : tile).join("")) };
italianWorld.walkers = italianWorld.walkers.map(walker => {
  const stops = walker.route.map(p => {
    const nearby = Array.from({ length: 81 }, (_, i) => ({ x: Math.round(p.x) + i % 9 - 4, y: Math.round(p.y) + Math.floor(i / 9) - 4 }));
    return nearby.filter(p => walkable(walkerWorld, p)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  }).filter((p): p is { x: number; y: number } => Boolean(p));
  const path = stops.flatMap((p, i) => walkingPath(walkerWorld, stops[(i + stops.length - 1) % stops.length], p));
  // Keep only turns; walkers traverse straight segments without per-frame pathfinding.
  const route = path.filter((p, i) => {
    const before = path[(i + path.length - 1) % path.length], after = path[(i + 1) % path.length];
    const ax = p.x - before.x, ay = p.y - before.y, bx = after.x - p.x, by = after.y - p.y;
    return ax * by !== ay * bx || ax * bx + ay * by <= 0;
  });
  return { ...walker, route };
});

export const italianKitInstances: ItalianKitInstance[] = [
  { asset: "fountain", x: 16, y: 13 }, { asset: "paving-rosette", x: 11.8, y: 12 },
  ...[8, 12.5, 17].map(y => ({ asset: "arcade", x: 3.5, y, turn: Math.PI / 2 })),
  ...[8, 12.5, 17].map(y => ({ asset: "ivy-module", x: 3.9, y, height: 2.6, turn: Math.PI / 2 })),
  { asset: "domed-church", x: 10, y: -8, scale: 1.4 },
  { asset: "column-monument", x: 24, y: -4, scale: 1.35 },
  { asset: "glass-tower", x: 38, y: -12, scale: 1.2 },
  { asset: "glass-tower", x: 65.5, y: 38, scale: 1.65 },
  { asset: "forum-ruin", x: 13.5, y: 37, scale: 2.2 },
  { asset: "forum-hologram", x: 13.5, y: 37, scale: 2.2 },
  { asset: "arcade", x: 24.5, y: 47, scale: [1.2, 1.7, 2] },
  { asset: "ivy-module", x: 24.5, y: 46.5, height: 4.4, scale: 1.5 },
  ...[10.5, 30, 41.5, 56].map((y, i) => ({ asset: "bridge", x: 51, y, height: -.07, scale: [7 / 6.6, 1, (i === 0 ? 7 : i === 1 ? 3 : i === 2 ? 4 : 3) / 2.7] as [number, number, number] })),
  ...Array.from({ length: 16 }, (_, i) => ({ asset: "monorail-track", x: -16 + i * 6, y: -9, height: 6, turn: Math.PI / 2 })),
  ...Array.from({ length: 9 }, (_, i) => ({ asset: "monorail-pylon", x: -16 + i * 12, y: -9, scale: [1, 1.2, 1] as [number, number, number] })),
  ...italianTransitRoutes.filter(r => r.id === "linea-cielo").flatMap(route => route.points.slice(1).flatMap((b, i) => {
    const a = route.points[i], dx = b.x - a.x, dy = b.y - a.y, rise = b.height - a.height;
    const horizontal = Math.hypot(dx, dy), length = Math.hypot(horizontal, rise);
    return [
      { asset: "monorail-track", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, height: (a.height + b.height) / 2, scale: [1, 1, length / 6] as [number, number, number], turn: Math.atan2(dx, dy), pitch: -Math.atan2(rise, horizontal) },
      ...[a, b].filter(p => p.height > 1).map(p => ({ asset: "monorail-pylon", x: p.x, y: p.y, scale: [1, p.height / 5, 1] as [number, number, number] })),
    ];
  })),
  ...[34, 42, 50, 60].flatMap(y => [{ asset: "plane-tree", x: 44, y, scale: 1.1 }, { asset: "umbrella-pine", x: 57, y, scale: 1.2 }]),
  ...[34, 38, 42, 46, 50, 54, 58, 62].flatMap(y => [{ asset: "flower-planter", x: 47, y }, { asset: "flower-planter", x: 55, y }]).filter(p => !inItalianConversationApproach(p, .8)),
  ...[{ x: 5, y: 5 }, { x: 27, y: 14 }, { x: 4, y: 23 }, { x: 25, y: 2 }, { x: 8, y: 33 }, { x: 28, y: 48 }].map(p => ({ asset: "umbrella-pine", ...p, scale: 1.2 })),
  ...[{ x: 6, y: 8 }, { x: 5, y: 12 }, { x: 12, y: 19 }, { x: 21, y: 17 }, { x: 26, y: 15 }, { x: 20, y: 3 }].map(p => ({ asset: "flower-planter", ...p })).filter(p => !inItalianConversationApproach(p, .8)),
  { asset: "holo-sign", x: 21.5, y: 25.65, height: 1.3 },
  { asset: "holo-sign", x: 25, y: 7.6, height: 1.7 },
  ...[32, 52, 60].map(y => ({ asset: "charging-pole", x: 44, y })),
  ...italianSkyline.filter(p => p.kind === "roofBlock").filter((_, i) => i % 2 === 0).flatMap(p => [
    { asset: "palazzo-base", x: p.x + p.width / 2, y: p.y + p.depth / 2, scale: [p.width / 3.6, 1, p.depth / 2.8] as [number, number, number] },
    { asset: "palazzo-floor", x: p.x + p.width / 2, y: p.y + p.depth / 2, height: 1.8, scale: [p.width / 3.6, 1.5, p.depth / 2.8] as [number, number, number] },
    { asset: "palazzo-roof", x: p.x + p.width / 2, y: p.y + p.depth / 2, height: 3.9, scale: [p.width / 3.6, 1, p.depth / 2.8] as [number, number, number] },
  ]),
];
