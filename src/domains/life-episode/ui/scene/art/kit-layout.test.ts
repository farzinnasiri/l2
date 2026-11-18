import { describe, expect, it } from "vitest";
import { italianWorld, inItalianConversationApproach } from "../../../packs/italian-world";
import { italianNeighborhood } from "../../../packs/italian-neighborhood";
import { walkable, walkingPath } from "../../../world";

describe("the Roman square's conversation approaches", () => {
  it("lets the learner approach Rita from the piazza while she stays behind her counter", () => {
    const stall = italianWorld.buildings.find(b => b.place === "market")!;
    const rita = italianWorld.residents.find(r => r.role === "merchant")!;
    const spot = italianNeighborhood.places.find(p => p.id === "market")!.entrance;
    const center = { x: stall.x - .5 + stall.width / 2, y: stall.y - .5 + stall.depth / 2 };
    const counterFront = center.y - .62;
    expect(spot.y).toBeLessThan(counterFront);
    expect(rita.y).toBeGreaterThan(counterFront);
    expect(rita.x).toBe(center.x);
    expect(walkable(italianWorld, spot)).toBe(true);
    expect(walkingPath(italianWorld, italianWorld.spawn, spot).at(-1)).toEqual(spot);
    expect(walkable(italianWorld, { x: 16, y: 13 })).toBe(false);
  });

  it("keeps props and complete walker segments outside every conversation approach", () => {
    for (const prop of italianWorld.props) expect(inItalianConversationApproach(prop, .7), `${prop.kind} ${prop.x},${prop.y}`).toBe(false);
    for (const walker of italianWorld.walkers) {
      expect(walker.route.length, walker.id).toBeGreaterThan(1);
      walker.route.forEach((a, i) => {
        const b = walker.route[(i + 1) % walker.route.length];
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 5);
        for (let step = 0; step <= steps; step++) {
          const p = { x: a.x + (b.x - a.x) * step / steps, y: a.y + (b.y - a.y) * step / steps };
          expect(inItalianConversationApproach(p), walker.id).toBe(false);
          expect(walkable(italianWorld, p), `${walker.id}: ${JSON.stringify(p)} between ${JSON.stringify(a)} and ${JSON.stringify(b)}`).toBe(true);
        }
      });
    }
  });
});
