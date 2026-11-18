import { describe, expect, it } from "vitest";
import { advancePosition, screenDirection, distance, districtAt, placeAt, walkingPath, walkable } from "./world";
import { italianNeighborhood } from "./packs/italian-neighborhood";
import { transitPosition } from "./ui/scene/district-layout";

const world = italianNeighborhood.world;

describe("walking through a neighborhood", () => {
  it("reaches every errand on foot without crossing buildings or water", () => {
    let from = world.spawn;
    for (const place of italianNeighborhood.places) {
      const route = walkingPath(world, from, place.entrance);
      expect(route.length, place.name).toBeGreaterThan(0);
      let current = from;
      for (const next of route) {
        expect(walkable(world, next)).toBe(true);
        expect(distance(current, next)).toBeLessThanOrEqual(1.01);
        current = advancePosition(world, current, { x: next.x - current.x, y: next.y - current.y });
        expect(distance(current, next)).toBeLessThan(.01);
      }
      expect(distance(current, place.entrance)).toBeLessThan(.01);
      from = current;
    }
    for (const district of world.districts) {
      expect(districtAt(world, district.arrival)?.id).toBe(district.id);
      expect(walkingPath(world, world.spawn, district.arrival).at(-1)).toEqual(district.arrival);
    }
    for (const place of italianNeighborhood.places) expect(placeAt(italianNeighborhood.places, place.entrance)).toBe(place.id);
  });

  it("keeps keyboard and joystick directions aligned as the camera turns", () => {
    const right = screenDirection(1, 0, Math.PI / 2);
    const forward = screenDirection(0, -1, Math.PI / 2);
    expect(right.x).toBeCloseTo(1); expect(right.y).toBeCloseTo(0);
    expect(forward.x).toBeCloseTo(0); expect(forward.y).toBeCloseTo(-1);
    const diagonal = screenDirection(1, -1, 1.17);
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1);
    expect(screenDirection(0, 0, 1.17)).toEqual({ x: 0, y: 0 });
  });

  it("stops at buildings and water even when a frame asks for a large movement", () => {
    const houseWall = advancePosition(world, { x: 8, y: 8 }, { x: 0, y: -10 });
    expect(houseWall.y).toBeGreaterThan(5.5);
    expect(houseWall.y).toBeLessThan(6);
    const canal = { ...world, tiles: world.tiles.map((row, y) => y >= 18 && y < 22 ? row.slice(0, 1) + "~~~" + row.slice(4) : row) };
    const shore = advancePosition(canal, { x: 2, y: 17 }, { x: 0, y: 10 });
    expect(shore.y).toBeLessThan(17.5);
    const edge = advancePosition(world, { x: 0, y: 0 }, { x: -10, y: -10 });
    expect(edge.x).toBeGreaterThan(-.5);
    expect(edge.y).toBeGreaterThan(-.5);
    expect(walkingPath(world, world.spawn, { x: 8, y: 3 })).toEqual([]);
    expect(walkingPath(world, world.spawn, { x: 66, y: 38 })).toEqual([]);
    expect(walkingPath(world, { x: 66, y: 38 }, world.spawn)).toEqual([]);
  });

  it("walks into newly added terrain without changing the movement engine", () => {
    const larger = { ...world, tiles: [...world.tiles, ...Array.from({ length: 8 }, () => "=".repeat(world.tiles[0].length))] };
    const destination = { x: 15, y: world.tiles.length + 4 };
    expect(walkingPath(world, world.spawn, destination)).toEqual([]);
    const route = walkingPath(larger, world.spawn, destination);
    expect(route.at(-1)).toEqual(destination);
  });

  it("stops the train at its platform, returns continuously, and floats barges safely below the bridge decks", () => {
    const train = world.transitRoutes.find(r => r.kind === "maglev")!;
    const length = train.points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - train.points[i].x, p.y - train.points[i].y, p.height - train.points[i].height), 0);
    const cycle = train.dwell + 2 * length / train.speed;
    for (const seconds of [0, train.dwell - 0.01, cycle + 1]) expect(transitPosition(train, seconds)).toMatchObject({ ...train.points[0], stopped: true });
    const departing = transitPosition(train, train.dwell + 3);
    expect(departing.x).toBeGreaterThan(train.points[0].x);
    expect(departing.height).toBeGreaterThan(train.points[0].height);
    const returning = transitPosition(train, cycle - 0.01);
    expect(distance(returning, train.points[0])).toBeLessThan(0.05);
    for (const barge of world.transitRoutes.filter(r => r.kind === "solarBarge")) for (let seconds = 0; seconds < 80; seconds += 0.5) {
      const point = transitPosition(barge, seconds);
      const river = world.river!;
      expect(point.x - 1.2).toBeGreaterThan(river.x - 0.5 + river.lowerWalkwayWidth);
      expect(point.x + 1.2).toBeLessThan(river.x - 0.5 + river.width);
      expect(point.y - 2.4).toBeGreaterThan(river.y - 0.5);
      expect(point.y + 2.4).toBeLessThan(river.y - 0.5 + river.depth);
      expect(point.height).toBe(river.waterLevel);
      expect(point.height + 1.4).toBeLessThan(-0.5);
    }
  });
});

// The scene consumes the same mapping as navigation, without importing a default city.
describe("a city supplied by another language pack", () => {
  it("maps buildings, signs and a resident and reaches their entrance in a second city", async () => {
    const { berlinFixture } = await import("./packs/berlin.fixture");
    const { sceneLayout } = await import("./world");
    const layout = sceneLayout(berlinFixture);
    expect(layout.buildings).toHaveLength(3);
    for (const { building, height, signAnchor } of layout.buildings) {
      expect(height).toBeGreaterThan(0);
      expect(signAnchor.y).toBeGreaterThan(height);
      expect(signAnchor.x).toBeGreaterThanOrEqual(building.x);
    }
    const resident = layout.residents[0];
    expect(resident.anchor.x).toBe(resident.x);
    expect(resident.anchor.z).toBe(resident.y);
    expect(resident.anchor.y).toBeGreaterThan(1.1);
    const route = walkingPath(berlinFixture, berlinFixture.spawn, resident);
    expect(route.at(-1)).toEqual({ x: resident.x, y: resident.y });
    expect(route.every(point => walkable(berlinFixture, point))).toBe(true);
    const district = berlinFixture.districts[0];
    expect(districtAt(berlinFixture, resident)?.id).toBe(district.id);
    expect(walkingPath(berlinFixture, berlinFixture.spawn, district.arrival).at(-1)).toEqual(district.arrival);
    const { landmarkParts, transitPosition } = await import("./ui/scene/district-layout");
    expect(landmarkParts(berlinFixture, berlinFixture.landmarks[0]).every(p => p.p.every(Number.isFinite))).toBe(true);
    expect(transitPosition(berlinFixture.transitRoutes[0], 1)).toMatchObject({ ...berlinFixture.transitRoutes[0].points[0], stopped: true });
  });
});
