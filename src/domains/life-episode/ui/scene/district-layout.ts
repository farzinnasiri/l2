import type { NeighborhoodWorld, WorldLandmark, WorldTransitRoute } from "../../world";

export type LandmarkPart = {
  shape: "box" | "column" | "foliage" | "dome" | "roof" | "arch";
  mode: "physical" | "light" | "hologram" | "aerial";
  p: [number, number, number]; s: [number, number, number]; r?: [number, number, number]; color: string;
};

/** Generic construction vocabulary; all placements, dimensions and city identity are pack data. */
export function landmarkParts(world: NeighborhoodWorld, l: WorldLandmark): LandmarkPart[] {
  const c = world.city.colors, parts: LandmarkPart[] = [];
  const { width: w, depth: d, height: h } = l;
  const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, shape: LandmarkPart["shape"] = "box", mode: LandmarkPart["mode"] = "physical", r?: LandmarkPart["r"]) => {
    parts.push({ shape, mode, p: [l.x - 0.5 + x, y, l.y - 0.5 + z], s: [sx, sy, sz], color, r });
  };
  const beam = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => add(x, y, z, sx, sy, sz, c.cream, "box", "light");
  const post = (x: number, z: number) => add(x, h / 2, z, 0.16, h, 0.16, c.stone);
  const planter = (x: number, y: number, z: number, sx: number, sz: number) => {
    add(x, y, z, sx, 0.3, sz, c.terracotta);
    for (let i = 0; i < 3; i++) add(x + (i - 1) * sx / 3, y + 0.35, z, sx / 2.5, 0.65, sz, i % 2 ? c.foliageLight : c.foliage, "foliage");
  };
  switch (l.kind) {
    case "transitStation":
      add(w / 2, 0.07, d * 0.65, w, 0.14, d * 0.6, c.stone);
      // Open central span lets the arriving train read from the street, even at a high orbit.
      for (const x of [w * 0.08, w * 0.92]) add(x, h, d / 2, w * 0.16, 0.16, d + 0.8, c.solar);
      for (const x of [0.5, w - 0.5]) for (const z of [0, d]) post(x, z);
      beam(w / 2, 0.17, d * 0.38, w, 0.045, 0.1);
      add(w - 2, h - 0.5, d - 0.2, 2.3, 0.65, 0.12, c.solar);
      for (let i = 0; i < 3; i++) beam(w - 2, h - 0.3 - i * 0.17, d - 0.12, 1.7 - i * 0.3, 0.045, 0.04);
      for (let i = 0; i < 3; i++) {
        const gate = w * 0.68 + i * 1.4;
        add(gate, 0.6, d - 0.2, 0.4, 1.2, 0.5, c.transit);
        beam(gate + 0.4, 0.8, d - 0.2, 0.5, 0.035, 0.06);
        beam(gate, 1.23, d - 0.2, 0.25, 0.04, 0.3);
      }
      break;
    case "ruinHologram": {
      add(w / 2, 0.12, d / 2, w + 1, 0.24, d + 1, c.stone);
      if (l.profile === "arch") {
        const radius = (w - 1) / 2, spring = h - radius;
        for (const x of [0.5, w - 0.5]) {
          add(x, spring * 0.35, d / 2, 0.9, spring * 0.7, d, c.stone);
          add(x, spring * 0.85, d / 2, 0.9, spring * 0.3, d, c.cream, "box", "hologram");
        }
        add(w / 2, spring, d / 2, w - 1, w - 1, d, c.cream, "arch", "hologram");
        add(w * 0.27, 0.45, d + 1, 0.8, 1.4, 0.8, c.stone, "column", "physical", [Math.PI / 2, 0, 0.25]);
        add(w / 2, h + 0.5, d / 2, w + 0.4, 0.6, d + 0.2, c.cream, "box", "hologram");
        break;
      }
      const columns = Math.max(3, Math.round(w / 2.4));
      for (let i = 0; i < columns; i++) for (const z of [0.4, d - 0.4]) {
        const x = 0.5 + i * (w - 1) / (columns - 1), stoneHeight = i < 2 ? h - 0.3 : h * (0.12 + (i % 3) * 0.18);
        add(x, stoneHeight / 2 + 0.25, z, 0.48, stoneHeight, 0.48, c.stone, "column");
        add(x, 0.35, z, 0.8, 0.18, 0.8, c.cream);
        add(x, (stoneHeight + 0.25 + h) / 2, z, 0.48, h - stoneHeight - 0.25, 0.48, c.cream, "column", "hologram");
        add(x, h, z, 0.85, 0.25, 0.85, c.cream, "box", "hologram");
        // Broken stone capitals and seams remain physical; there are no wire outlines.
        add(x + 0.03, stoneHeight + 0.2, z, 0.62, 0.18, 0.58, c.cream, "box", "physical", [0.08, 0.12, 0.1 * (i % 2 ? -1 : 1)]);
      }
      for (const z of [0.4, d - 0.4]) {
        add(w * 0.69, h + 0.35, z, w * 0.62, 0.5, 0.7, c.cream, "box", "hologram");
        add(w * 0.19, h + 0.35, z, w * 0.38, 0.5, 0.7, c.stone);
      }
      for (const x of [0.5, w - 0.5]) {
        for (const side of [-1, 1]) add(x, h + 1.1, d / 2 + side * d / 4, 0.7, 0.13, d / 2 + 0.4, c.cream, "box", "hologram", [side * -0.35, 0, 0]);
      }
      add(w * 0.35, 0.55, d + 0.45, 0.65, 1.8, 0.65, c.stone, "column", "physical", [Math.PI / 2, 0.2, 0.4]);
      add(w * 0.47, 0.29, d * 0.62, 1.8, 0.4, 0.7, c.stone, "box", "physical", [0, 0.35, 0.15]);
      break;
    }
    case "verticalGarden": {
      add(w / 2, h / 2, d / 2, w * 0.64, h, d * 0.64, c.cream);
      add(w / 2, h / 2, d * 0.84, w * 0.55, h - 1.5, 0.06, c.glass);
      const floors = Math.round(h / 2.5);
      for (let floor = 1; floor <= floors; floor++) {
        const y = floor * h / floors, shift = floor % 2 ? 0.2 : -0.2;
        add(w / 2 + shift, y, d / 2, w + 0.25, 0.18, d + 0.25, c.stone);
        planter(w / 2 + shift, y + 0.2, d, w - 0.5, 0.75);
        planter(0, y + 0.2, d / 2, 0.75, d - 0.5);
        planter(w, y + 0.2, d / 2, 0.75, d - 0.5);
        if (floor % 2 === 0) beam(w / 2, y - 0.3, d * 0.85, w * 0.55, 0.06, 0.06);
      }
      // A covered roof market as well as the ground-floor stalls.
      for (const x of [w * 0.25, w * 0.7]) {
        add(x, h + 0.8, d / 2, 2, 0.14, 2, c.solar);
        for (const z of [d / 2 - 0.8, d / 2 + 0.8]) add(x, h + 0.4, z, 0.06, 0.8, 0.06, c.iron);
        add(x, h + 0.25, d / 2, 1.6, 0.5, 0.7, c.wood);
      }
      for (const x of [0.8, w - 0.8]) {
        add(x, h + 1.4, 0.6, 0.08, 2.8, 0.08, c.iron);
        for (let i = 0; i < 3; i++) add(x, h + 2.7, 0.6, 0.08, 2.2, 0.08, c.transit, "box", "physical", [0, 0, i * Math.PI * 2 / 3]);
      }
      break;
    }
    case "solarPergola":
      for (const x of [0, w]) for (const z of [0, d]) post(x, z);
      for (let i = 0; i < Math.ceil(w / 1.5); i++) add((i + 0.5) * w / Math.ceil(w / 1.5), h, d / 2, w / Math.ceil(w / 1.5) - 0.06, 0.12, d, c.solar);
      beam(w / 2, h - 0.1, d, w, 0.04, 0.04);
      break;
    case "facadeGarden":
      for (let i = 0; i < 3; i++) planter(w / 2, 0.8 + i * (h - 0.8) / 3, d / 2, w * 0.85, d);
      break;
    case "lightBridge":
      if (world.river) add(w / 2, -0.22, d / 2, w, 0.5, d, c.stone);
      for (const z of [-0.3, d + 0.3]) {
        add(w / 2, h, z, w, 0.12, 0.12, c.stone);
        beam(w / 2, h + 0.08, z, w, 0.055, 0.055);
        for (let i = 0; i < 5; i++) add(i * w / 4, h / 2, z, 0.1, h, 0.1, c.iron);
        beam(w / 2, 0.09, z, w, 0.04, 0.1);
      }
      break;
    case "deliveryLockers":
      add(w / 2, h / 2, d / 2, w, h, d, c.transit);
      for (let i = 0; i < 6; i++) {
        add(w * (0.2 + (i % 3) * 0.3), h * (0.27 + Math.floor(i / 3) * 0.47), d + 0.01, w * 0.26, h * 0.4, 0.03, c.solar);
        beam(w * (0.2 + (i % 3) * 0.3), h * (0.27 + Math.floor(i / 3) * 0.47), d + 0.04, 0.09, 0.04, 0.02);
      }
      break;
    case "mistingArch":
      for (const x of [0, w]) post(x, 0);
      add(w / 2, h, 0, w, 0.15, 0.2, c.stone);
      for (let i = 0; i < 5; i++) add(w * (i + 0.5) / 5, h * 0.65, 0, 0.35, h * 0.6, 0.2, c.waterLight, "column", "hologram");
      break;
    case "chargingPole":
      add(0, h / 2, 0, w, h, d, c.transit);
      beam(0, h * 0.7, d / 2 + 0.02, w * 0.65, h * 0.35, 0.04);
      add(0.3, h * 0.35, 0, 0.35, 0.1, 0.06, c.iron);
      break;
    case "holoCross":
      beam(w / 2, h, d, w, w * 0.3, d);
      beam(w / 2, h, d, w * 0.3, w, d);
      break;
    case "laundry":
      add(w / 2, h, 0, w, 0.025, 0.025, c.iron);
      for (let i = 0; i < 4; i++) add(w * (i + 0.5) / 4, h - 0.45, 0, w / 5, 0.8, 0.035, [c.cream, c.terracotta, c.paper, c.solar][i]);
      break;
    case "umbrellaPine":
      add(w / 2, h * 0.43, d / 2, 0.32, h * 0.86, 0.32, c.wood, "column", "physical", [0, 0, 0.055]);
      for (const [x, z] of [[0.28, 0.4], [0.7, 0.45], [0.45, 0.65]]) add(w * x, h * 0.93, d * z, w * 0.78, h * 0.25, d * 0.76, c.foliageDark, "foliage");
      break;
    case "roofBlock":
      add(w / 2, h / 2, d / 2, w, h, d, [c.cream, c.stone, c.terracotta][Math.abs(Math.round(l.x + l.y)) % 3]);
      add(w / 2, h, d / 2, w + 0.3, 1.1, d + 0.3, c.terracotta, "roof");
      for (const x of [w * 0.2, w * 0.5, w * 0.8]) for (const y of [h * 0.3, h * 0.66]) add(x, y, d + 0.02, 0.27, 0.55, 0.035, c.glass);
      break;
    case "dome":
      add(w / 2, h * 0.27, d / 2, w * 0.8, h * 0.54, d * 0.8, c.stone);
      add(w / 2, h * 0.57, d / 2, w * 0.82, h * 0.16, d * 0.82, c.cream, "column");
      add(w / 2, h * 0.65, d / 2, w, h * 0.65, d, c.stone, "dome");
      add(w / 2, h * 0.98, d / 2, 0.35, 0.5, 0.35, c.cream, "column");
      break;
    case "bellTower":
      add(w / 2, h * 0.45, d / 2, w, h * 0.9, d, c.cream);
      for (let i = 1; i < 5; i++) add(w / 2, h * i / 5, d / 2, w + 0.15, 0.12, d + 0.15, c.terracotta);
      add(w / 2, h * 0.82, d + 0.02, w * 0.45, h * 0.12, 0.05, c.iron);
      add(w / 2, h * 0.95, d / 2, w + 0.3, h * 0.15, d + 0.3, c.terracotta, "roof");
      break;
    case "slimTower":
    case "infill": {
      add(w / 2, h / 2, d / 2, w, h, d, c.paper);
      const floors = Math.max(2, Math.round(h / 1.8));
      for (let i = 0; i < floors; i++) {
        const y = (i + 0.5) * h / floors;
        add(w / 2, y, d + 0.025, w * 0.92, h / floors * 0.52, 0.07, c.glass);
        add(w + 0.025, y, d / 2, 0.07, h / floors * 0.52, d * 0.92, c.glass);
        if (l.kind === "infill") beam(w / 2, y - h / floors * 0.33, d + 0.07, w * 0.9, 0.035, 0.03);
      }
      add(w / 2, h + 0.1, d / 2, w + 0.25, 0.2, d + 0.25, c.paper);
      break;
    }
    case "streetCorner":
      for (const x of [w * 0.3, w * 0.75]) {
        add(x, 0.55, d * 0.65, 0.75, 0.08, 0.75, c.wood, "column");
        add(x, 1.1, d * 0.65, 0.055, 2.2, 0.055, c.wood, "column");
        add(x, 2.25, d * 0.65, 2.3, 0.7, 2.3, c.cream, "roof");
        for (const z of [-0.55, 0.55]) add(x, 0.28, d * 0.65 + z, 0.35, 0.5, 0.35, c.foliageDark);
      }
      planter(0.3, 0.2, d * 0.5, 0.65, d * 0.85);
      add(w * 0.65, 0.62, 0.45, 1.6, 1.1, 1.1, c.transit);
      add(w * 0.65, 0.88, 1.02, 1.3, 0.45, 0.04, c.glass);
      beam(w * 0.65, 0.28, 1.03, 1.4, 0.045, 0.03);
      break;
  }
  return parts;
}

/** Ping-pong transit returns along its track; dwell is an actual stationary interval. */
export function transitPosition(route: WorldTransitRoute, seconds: number) {
  const lengths = route.points.slice(1).map((p, i) => Math.hypot(p.x - route.points[i].x, p.y - route.points[i].y, p.height - route.points[i].height));
  const total = lengths.reduce((a, b) => a + b, 0), travel = total / route.speed;
  const cycle = route.dwell + travel * 2;
  const time = ((seconds + (route.phase ?? 0)) % cycle + cycle) % cycle;
  const returning = time > route.dwell + travel;
  let remaining = time < route.dwell ? 0 : (returning ? cycle - time : time - route.dwell) * route.speed;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const a = route.points[i], b = route.points[i + 1], k = lengths[i] ? remaining / lengths[i] : 0;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, height: a.height + (b.height - a.height) * k, heading: Math.atan2(b.x - a.x, b.y - a.y) + (returning ? Math.PI : 0), pitch: -Math.atan2(b.height - a.height, Math.hypot(b.x - a.x, b.y - a.y)) * (returning ? -1 : 1), stopped: time < route.dwell };
    }
    remaining -= lengths[i];
  }
  return { ...route.points[0], heading: 0, pitch: 0, stopped: true };
}

export function vehicleParts(world: NeighborhoodWorld, route: WorldTransitRoute): LandmarkPart[] {
  const c = world.city.colors, parts: LandmarkPart[] = [];
  const box = (p: LandmarkPart["p"], s: LandmarkPart["s"], color: string, mode: LandmarkPart["mode"] = "physical") => parts.push({ p, s, color, mode, shape: "box" });
  if (route.kind === "maglev") {
    for (const z of [-2.4, 0, 2.4]) {
      box([0, 0.85, z], [1.55, 1.35, 2.25], c.transit);
      box([0, 1.05, z], [1.59, 0.6, 1.9], c.glass);
      box([0, 0.4, z], [1.62, 0.08, 2.1], c.cream, "light");
      box([0, 1.58, z], [1.4, 0.15, 2], c.transit);
    }
  } else if (route.kind === "solarBarge") {
    box([0, 0.18, 0], [2.2, 0.45, 4.8], c.wood);
    box([0, 0.6, -1], [1.2, 0.8, 1.3], c.transit);
    box([0, 1.25, 0], [2.4, 0.12, 4.5], c.solar);
    for (const z of [-1.8, -0.9, 0, 0.9, 1.8]) box([0, 1.32, z], [2.35, 0.025, 0.035], c.glass);
    box([0, 1.32, 0], [0.035, 0.025, 4.45], c.glass);
    for (const x of [-1, 1]) box([x, 0.8, 0], [0.08, 1.1, 3.8], c.iron);
    box([0, 0.3, 2.45], [1.7, 0.08, 0.06], c.cream, "light");
  } else if (route.kind === "airPod") {
    box([0, 0.3, 0], [1.8, 0.9, 3.8], c.transit);
    box([0, 0.45, 0.8], [1.86, 0.55, 1.5], c.glass);
    box([0, -0.15, 0], [1.9, 0.08, 3.2], c.cream, "light");
    for (const x of [-1.2, 1.2]) box([x, 0.1, -0.3], [0.9, 0.15, 1.6], c.solar);
  } else if (route.kind === "pod") {
    box([0, 0.65, 0], [1.25, 1.2, 2.1], c.transit);
    box([0, 0.9, 0.6], [1.3, 0.6, 0.6], c.glass);
    box([0, 0.22, 0], [1.35, 0.09, 2.1], c.cream, "light");
    box([0, 0.06, 0], [0.9, 0.12, 1.5], c.iron);
  } else if (route.kind === "drone") {
    box([0, 0.1, 0], [0.75, 0.25, 0.65], c.transit);
    box([0, -0.25, 0], [0.45, 0.4, 0.4], c.wood);
    for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
      box([x, 0.1, z], [0.5, 0.06, 0.12], c.iron);
      parts.push({ p: [x, 0.18, z], s: [0.5, 0.035, 0.5], shape: "column", mode: "physical", color: c.iron });
    }
    box([0, 0.12, 0.34], [0.4, 0.04, 0.02], c.cream, "light");
  } else {
    box([0, 0.1, 0], [0.5, 0.12, 0.9], c.solar);
    box([0, 0.16, 0], [0.55, 0.04, 0.95], c.cream, "light");
    box([0, 0.75, 0], [0.3, 0.5, 0.2], world.player.shirt);
    box([0, 1.17, 0], [0.33, 0.34, 0.33], world.player.skin);
    for (const x of [-0.1, 0.1]) box([x, 0.37, 0], [0.12, 0.4, 0.12], world.player.trousers);
  }
  return parts;
}
