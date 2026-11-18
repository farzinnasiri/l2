import type { WorldBuilding, WorldDistrict, WorldLandmark, WorldProp, WorldTransitRoute, WorldWalker } from "../world";

export const italianDistricts: WorldDistrict[] = [
  { id: "piazzetta", name: "Piazzetta", bounds: { x: 0, y: 0, width: 34, depth: 27 }, arrival: { x: 15, y: 15 } },
  { id: "stazione", name: "Stazione", bounds: { x: 34, y: 0, width: 44, depth: 22 }, arrival: { x: 43, y: 12 } },
  { id: "vicoli", name: "Vicoli", bounds: { x: 34, y: 22, width: 44, depth: 10 }, arrival: { x: 38, y: 29 } },
  { id: "foro", name: "Foro", bounds: { x: 0, y: 27, width: 34, depth: 37 }, arrival: { x: 18, y: 42 } },
  { id: "lungotevere", name: "Lungotevere", bounds: { x: 34, y: 32, width: 24, depth: 32 }, arrival: { x: 46, y: 39 } },
  { id: "torre-verde", name: "Torre verde", bounds: { x: 58, y: 32, width: 20, depth: 32 }, arrival: { x: 66, y: 43 } },
];

export const italianLandmarks: WorldLandmark[] = [
  { id: "terminal", kind: "transitStation", x: 38, y: 7, width: 15, depth: 6, height: 3.5 },
  { id: "reconstructed-temple", kind: "ruinHologram", profile: "temple", x: 8, y: 35, width: 12, depth: 5, height: 6.8 },
  { id: "reconstructed-arch", kind: "ruinHologram", profile: "arch", x: 22, y: 46, width: 6, depth: 3, height: 5.2 },
  { id: "garden-tower", kind: "verticalGarden", x: 62, y: 35, width: 8, depth: 7, height: 22, blocks: true },
  { id: "river-bridge", kind: "lightBridge", x: 47, y: 40, width: 9, depth: 4, height: 1.2 },
  { id: "south-bridge", kind: "lightBridge", x: 47, y: 55, width: 9, depth: 3, height: 1.2 },
  { id: "station-solar", kind: "solarPergola", x: 56, y: 14, width: 8, depth: 4, height: 3.2 },
  { id: "river-solar", kind: "solarPergola", x: 39, y: 48, width: 6, depth: 4, height: 3 },
  { id: "square-solar", kind: "solarPergola", x: 25, y: 23, width: 5, depth: 3, height: 3 },
  { id: "pharmacy-cross", kind: "holoCross", x: 34, y: 23, width: 1.5, depth: 0.1, height: 3.5 },
  { id: "casa-infill", kind: "infill", x: 11, y: 1, width: 2, depth: 3, height: 5.4, blocks: true },
  { id: "station-infill", kind: "infill", x: 61, y: 2, width: 4, depth: 3, height: 7.2, blocks: true },
  { id: "river-infill", kind: "infill", x: 59, y: 51, width: 4, depth: 4, height: 6, blocks: true },
  // The parked pod and parasols sit beside Rita's stall, outside its +x/+z talk-camera fan.
  ...[{ x: 0, y: 18, width: 5, depth: 4 }, { x: 58, y: 18, width: 6, depth: 4 }, { x: 39, y: 51, width: 5, depth: 4 }, { x: 8, y: 49, width: 5, depth: 4 }, { x: 69, y: 49, width: 5, depth: 4 }, { x: 43, y: 30, width: 5, depth: 3 }].map((p, i): WorldLandmark => ({ id: `angolo-${i}`, kind: "streetCorner", ...p, height: 3.6 })),
  ...[{ x: 3, y: 19 }, { x: 58, y: 18 }, { x: 39, y: 51 }, { x: 8, y: 49 }, { x: 70, y: 50 }, { x: 43, y: 31 }].map((p, i): WorldLandmark => ({ id: `pino-${i}`, kind: "umbrellaPine", ...p, width: 4.5, depth: 4.5, height: 4.2 })),
  { id: "spawn-mist", kind: "mistingArch", x: 5, y: 11, width: 3.5, depth: 0.2, height: 3.2 },
  { id: "spawn-charge", kind: "chargingPole", x: 5, y: 8.5, width: 0.42, depth: 0.42, height: 1.6 },
  ...[{ x: 7, y: 6 }, { x: 39, y: 27 }, { x: 55, y: 27 }].map((p, i): WorldLandmark => ({ id: `living-facade-${i}`, kind: "facadeGarden", ...p, width: 4, depth: 0.4, height: 3 })),
  ...[{ x: 3, y: 5 }, { x: 29, y: 24 }, { x: 60, y: 26 }, { x: 72, y: 45 }].map((p, i): WorldLandmark => ({ id: `lockers-${i}`, kind: "deliveryLockers", ...p, width: 1.8, depth: 0.45, height: 1.7 })),
  ...[{ x: 36, y: 35 }, { x: 45, y: 45 }, { x: 16, y: 52 }].map((p, i): WorldLandmark => ({ id: `mist-${i}`, kind: "mistingArch", ...p, width: 3, depth: 0.2, height: 3.2 })),
  ...[{ x: 26, y: 11 }, { x: 55, y: 17 }, { x: 44, y: 38 }, { x: 71, y: 47 }, { x: 40, y: 22 }].map((p, i): WorldLandmark => ({ id: `charge-${i}`, kind: "chargingPole", ...p, width: 0.35, depth: 0.35, height: 1.7 })),
  ...[40, 49, 59, 68].map((x, i): WorldLandmark => ({ id: `laundry-${i}`, kind: "laundry", x, y: 27, width: 5, depth: 0.1, height: 3.2 })),
];

const authoredTransitRoutes: WorldTransitRoute[] = [
  { id: "linea-cielo", kind: "maglev", points: [{ x: 45, y: 9, height: 0.25 }, { x: 55, y: 9, height: 0.25 }, { x: 69, y: 9, height: 6 }, { x: 87, y: 9, height: 6 }], speed: 4, dwell: 12 },
  { id: "skyline-express", kind: "maglev", points: [{ x: -16, y: -9, height: 6 }, { x: 76, y: -9, height: 6 }], speed: 4, dwell: 0, visibility: "sky" },
  { id: "skyline-return", kind: "maglev", points: [{ x: -16, y: -9, height: 6 }, { x: 76, y: -9, height: 6 }], speed: 4, dwell: 0, phase: 23, visibility: "sky" },
  { id: "tevere-nord", kind: "solarBarge", points: [{ x: 51.5, y: 35, height: -2.6 }, { x: 51.5, y: 51, height: -2.6 }], speed: 0.8, dwell: 5 },
  { id: "tevere-sud", kind: "solarBarge", points: [{ x: 52, y: 74, height: -2.6 }, { x: 52, y: 47, height: -2.6 }], speed: 0.65, dwell: 3, phase: 4 },
  { id: "navetta", kind: "pod", points: [{ x: 40, y: 13, height: 0 }, { x: 73, y: 13, height: 0 }, { x: 73, y: 20, height: 0 }, { x: 40, y: 20, height: 0 }], speed: 1.7, dwell: 6 },
  { id: "consegne-piazza", kind: "drone", points: [{ x: 11, y: 6, height: 5.5 }, { x: 29, y: 12, height: 6.5 }, { x: 35, y: 24, height: 4 }], speed: 2.4, dwell: 6 },
  { id: "consegne-torre", kind: "drone", points: [{ x: 68, y: 42, height: 4 }, { x: 65, y: 25, height: 6 }, { x: 43, y: 10, height: 5 }], speed: 2.2, dwell: 7, phase: 8 },
  { id: "tavola-fiume", kind: "eboard", points: [{ x: 45, y: 34, height: 0 }, { x: 45, y: 54, height: 0 }], speed: 2, dwell: 3 },
  { id: "piazza-pod", kind: "pod", points: [{ x: 3, y: 12, height: 0 }, { x: 28, y: 12, height: 0 }], speed: 1.5, dwell: 2, phase: 5 },
  { id: "tavola-piazza", kind: "eboard", points: [{ x: 14, y: 7, height: 0 }, { x: 14, y: 23, height: 0 }], speed: 1.3, dwell: 2, phase: 3 },
  ...[0, 1, 2].flatMap(lane => [0, 1].map((drone): WorldTransitRoute => ({ id: `drone-corsia-${lane}-${drone}`, kind: "drone", points: [{ x: -7, y: -1 + lane * 7, height: 6 + lane * 0.7 }, { x: 40, y: -1 + lane * 7, height: 6 + lane * 0.7 }], speed: 2.4, dwell: 0, phase: drone * 12 + lane * 5, visibility: "sky", guide: drone === 0 }))),
  { id: "aeronavetta", kind: "airPod", points: [{ x: -10, y: -4, height: 8 }, { x: 55, y: -4, height: 8 }], speed: 2.8, dwell: 0, phase: 9, visibility: "sky", guide: true },
];

// A few readable vehicles carry the future layer without filling every sky lane.
export const italianTransitRoutes = authoredTransitRoutes.filter(route => ["linea-cielo", "skyline-express", "tevere-nord", "navetta", "consegne-piazza", "aeronavetta"].includes(route.id));

const houses: WorldBuilding[] = [
  [2, 28, 4, 4], [20, 27, 4, 3], [3, 47, 4, 5], [21, 58, 4, 4], [8, 58, 4, 4],
  [39, 1, 4, 4], [57, 1, 4, 4], [66, 1, 4, 4], [67, 16, 4, 4],
  [39, 23, 4, 4], [55, 23, 4, 4], [65, 23, 4, 4], [73, 23, 4, 4],
  [38, 45, 4, 3], [38, 59, 4, 4], [60, 58, 4, 4], [67, 58, 4, 4],
].map(([x, y, width, depth], i) => ({ id: `district-house-${i}`, kind: "house", x, y, width, depth, floors: 2 + i % 2, wall: ["#e9c48b", "#e4ae89", "#edcfaa", "#d99c7e"][i % 4], roof: ["#c97752", "#b8613f", "#c4643f"][i % 3], rooftopGarden: i % 3 === 0 }));
export const districtBuildings: WorldBuilding[] = [
  ...houses,
  { id: "pharmacy", kind: "shop", place: "pharmacy", x: 31, y: 22, width: 4, depth: 3, floors: 3, wall: "#e8d2ae", roof: "#bd6b4b", sign: "Farmacia", hologram: true, awning: "#426548" },
  { id: "bar-vicoli", kind: "shop", place: "cafe", x: 35, y: 26, width: 3, depth: 3, floors: 3, wall: "#e7b379", roof: "#b96542", sign: "Bar Aurora", hologram: true, awning: "#4f7d6a" },
  { id: "station-desk", kind: "kiosk", place: "station", x: 39, y: 15, width: 4, depth: 2, floors: 1, wall: "#d7c39a", roof: "#174d59", sign: "Biglietti", hologram: true },
  { id: "river-desk", kind: "kiosk", place: "river", x: 41, y: 36, width: 3, depth: 2, floors: 1, wall: "#d7c39a", roof: "#174d59", sign: "Imbarco solare", hologram: true },
  { id: "forum-desk", kind: "kiosk", place: "forum", x: 20, y: 34, width: 3, depth: 2, floors: 1, wall: "#d7c39a", roof: "#779342", sign: "Memoria viva", hologram: true },
  { id: "tower-market", kind: "stall", place: "tower", x: 60, y: 45, width: 5, depth: 3, floors: 1, wall: "#976a42", roof: "#174d59", sign: "Mercato pensile", solarCanopy: true, awning: "#779342" },
];

export const districtProps: WorldProp[] = [
  // Plane trees, umbrella pines and edge planters along the river are authored in the kit placements.
  ...[{ x: 4, y: 36 }, { x: 4, y: 42 }, { x: 30, y: 36 }, { x: 30, y: 48 }, { x: 25, y: 53 }, { x: 8, y: 53 }, { x: 59, y: 37 }, { x: 74, y: 35 }, { x: 74, y: 49 }].map(p => ({ kind: "cypress" as const, ...p, blocks: true })),
  ...[{ x: 45, y: 36 }, { x: 56, y: 48 }, { x: 17, y: 45 }, { x: 24, y: 37 }, { x: 60, y: 50 }, { x: 53, y: 16 }].map(p => ({ kind: "bench" as const, ...p })),
  ...[{ x: 36, y: 31 }, { x: 41, y: 32 }, { x: 42, y: 28 }].map(p => ({ kind: "cafeTable" as const, ...p })),
  ...[{ x: 40, y: 28 }, { x: 51, y: 28 }, { x: 64, y: 28 }].map(p => ({ kind: "vespa" as const, ...p, turn: 1 })),
  ...[{ x: 37, y: 18 }, { x: 64, y: 17 }, { x: 46, y: 47 }, { x: 56, y: 37 }, { x: 10, y: 33 }, { x: 29, y: 55 }, { x: 70, y: 44 }].map(p => ({ kind: "lamp" as const, ...p })),
];

export const districtWalkers: WorldWalker[] = [
  { id: "pendolare", speed: 1.35, rhythm: { walkSeconds: 25, restSeconds: 12 }, look: { model: "businesswoman", skin: "#bd937b", hair: "#403630", shirt: "#657a96", trousers: "#45454d", backpack: "#976a42" }, route: [{ x: 43, y: 12 }, { x: 54, y: 12 }, { x: 54, y: 18 }, { x: 43, y: 18 }], lines: [{ text: "Il prossimo arriva tra poco.", translation: "The next one will be here soon." }] },
  { id: "passeggiata", speed: 0.9, rhythm: { walkSeconds: 45, restSeconds: 8 }, look: { model: "bruno", skin: "#d9b08f", hair: "#d8d4cc", shirt: "#cc986e", trousers: "#5b5547", hat: "#6e6150" }, route: [{ x: 46, y: 34 }, { x: 46, y: 54 }], lines: [{ text: "Guarda, una barca solare!", translation: "Look, a solar boat!" }] },
  { id: "archeologa", speed: 1.1, rhythm: { walkSeconds: 25, restSeconds: 18 }, look: { model: "giulia", skin: "#c99a74", hair: "#2a2320", shirt: "#779342", trousers: "#384451", hairStyle: "bun" }, route: [{ x: 9, y: 42 }, { x: 26, y: 42 }, { x: 26, y: 44 }, { x: 9, y: 44 }], lines: [{ text: "Così appariva duemila anni fa.", translation: "This is how it looked two thousand years ago." }] },
  { id: "giardiniere", speed: 1, rhythm: { walkSeconds: 30, restSeconds: 15 }, look: { model: "headphones", skin: "#b9875f", hair: "#4a3628", shirt: "#8ca66a", trousers: "#3e4c5c" }, route: [{ x: 66, y: 43 }, { x: 73, y: 43 }, { x: 73, y: 53 }, { x: 66, y: 53 }], lines: [{ text: "Il mercato è anche sul tetto.", translation: "There is a market on the roof too." }] },
  { id: "vicina", speed: 1.2, rhythm: { walkSeconds: 20, restSeconds: 10 }, look: { model: "chiara", skin: "#e3b896", hair: "#7a4a2c", shirt: "#b47c85", trousers: "#38404d", hairStyle: "long" }, route: [{ x: 38, y: 29 }, { x: 70, y: 29 }], lines: [{ text: "Ci vediamo al bar?", translation: "Shall we meet at the café?" }] },
];
