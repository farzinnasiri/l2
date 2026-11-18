import type { WorldLandmark } from "../world";

const variation = (x: number, y: number) => { const n = Math.sin(x * 17.3 + y * 71.9) * 9713.7; return n - Math.floor(n); };

/** Irregular skyline blocks are authored by the city pack, never selected by the scene. */
export const italianSkyline: WorldLandmark[] = [
  ...Array.from({ length: 18 }, (_, row) => Array.from({ length: 21 }, (_, column): WorldLandmark | null => {
    const x = -35 + column * 7 + (variation(column, row) - 0.5) * 4;
    const y = -33 + row * 7 + (variation(row, column) - 0.5) * 4;
    if ((x > -9 && x < 87 && y > -9 && y < 76) || variation(row + 1, column) < 0.27 || (x > 44 && x < 59 && y > 29)) return null;
    return { id: `outer-${row}-${column}`, kind: "roofBlock", x, y, width: 3.4 + variation(column + 2, row) * 3, depth: 3 + variation(row + 2, column) * 2, height: 2.8 + variation(column, row + 3) * 5.5 };
  }).filter((p): p is WorldLandmark => p !== null)).flat(),
  ...[{ x: 5, y: -20, width: 8, depth: 8, height: 9 }, { x: -19, y: 22, width: 6, depth: 6, height: 7.5 }, { x: 47, y: -22, width: 7, depth: 7, height: 8 }].map((p, i): WorldLandmark => ({ ...p, id: `dome-${i}`, kind: "dome" })),
  ...[{ x: -12, y: 5, width: 2.4, depth: 2.4, height: 10 }, { x: 34, y: -16, width: 2.1, depth: 2.1, height: 11 }].map((p, i): WorldLandmark => ({ ...p, id: `campanile-${i}`, kind: "bellTower" })),
  ...[{ x: -25, y: -29, height: 20 }, { x: 62, y: -35, height: 24 }, { x: -32, y: 49, height: 18 }].map((p, i): WorldLandmark => ({ ...p, id: `skyline-infill-${i}`, kind: "slimTower", width: 2.6, depth: 3 })),
  ...[{ x: -8, y: 10 }, { x: -13, y: 32 }, { x: 17, y: -10 }, { x: 27, y: -12 }, { x: 39, y: -9 }, { x: 80, y: 30 }, { x: -9, y: 48 }, { x: 74, y: 76 }].map((p, i): WorldLandmark => ({ ...p, id: `skyline-pine-${i}`, kind: "umbrellaPine", width: 5, depth: 5, height: 5 })),
];
