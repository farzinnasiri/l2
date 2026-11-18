import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { italianNeighborhood } from "../../packs/italian-neighborhood";
import { clearCompanionPoint, conversationFrame, placeBeside, type ScreenBounds } from "./scene-framing";

const world = italianNeighborhood.world;
describe("conversation framing", () => {
  it("keeps both faces separated and visible for the market, colleague and home courier", () => {
    for (const [role, place] of [["merchant", "market"], ["colleague", "restaurant"], ["courier", "home"]] as const) {
      const p = italianNeighborhood.places.find(p => p.id === place)!.entrance;
      const npc = world.residents.find(n => n.role === role)!;
      for (const [width, height] of [[1440, 900], [390, 844]]) {
        const frame = conversationFrame(p, npc, width / height, world);
        const camera = new PerspectiveCamera(frame.fov, width / height, 0.5, 300);
        camera.setViewOffset(width, height, frame.horizontalShift * width, 0, width, height);
        camera.position.set(frame.eye.x, frame.eye.y, frame.eye.z);
        camera.lookAt(frame.target.x, frame.target.y, frame.target.z); camera.updateMatrixWorld();
        const learner = new Vector3(p.x, 0.88, p.y).project(camera), speaker = new Vector3(npc.x, 0.88, npc.y).project(camera);
        expect(Math.abs(learner.x - speaker.x) * width / 2, `${role} ${width}`).toBeGreaterThan(60);
        expect(Math.abs(speaker.x)).toBeLessThan(0.9);
        expect(Math.abs(learner.x)).toBeLessThan(0.9);
        expect(frame.angle).toBeGreaterThan(0); expect(frame.angle).toBeLessThan(Math.PI / 2);
      }
    }
  });
  it("pushes the companion clear of a stall, its awning and a house", () => {
    for (const b of world.buildings.filter(b => b.kind === "stall" || b.id === "home")) {
      for (const point of [{ x: b.x + b.width / 2, y: b.y + b.depth / 2 }, { x: b.x + 0.2, y: b.y + b.depth + 0.1 }]) {
        const at = clearCompanionPoint(world, point);
        const inside = at.x > b.x - 0.98 && at.x < b.x + b.width - 0.02 && at.y > b.y - 0.98 && at.y < b.y + b.depth + (b.awning ? 0.58 : -0.02);
        expect(inside).toBe(false);
      }
    }
  });
});

describe("projected spatial UI", () => {
  const overlaps = (a: ScreenBounds, b: ScreenBounds) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  it("keeps the wrist panel beside both people and L2, within desktop and phone safe areas", () => {
    for (const width of [390, 1440]) {
      const viewport = { left: 12, right: width - 12, top: 92, bottom: 700 };
      const player = { left: 55, right: 115, top: 350, bottom: 490 };
      const npc = { left: 15, right: 50, top: 280, bottom: 370 };
      const companion = { left: 15, right: 51, top: 400, bottom: 436 };
      const panel = placeBeside({ x: 95, y: 200 }, width === 390 ? 240 : 340, 260, [player, npc, companion], viewport);
      expect([player, npc, companion].some(b => overlaps(panel, b))).toBe(false);
      expect(panel.left).toBeGreaterThanOrEqual(viewport.left);
      expect(panel.right).toBeLessThanOrEqual(viewport.right);
      expect(panel.top).toBeGreaterThanOrEqual(viewport.top);
      expect(panel.bottom).toBeLessThanOrEqual(viewport.bottom);
    }
  });
  it("moves L2 to a free side when its shoulder projection meets a person or speech bubble", () => {
    const player = { left: 140, right: 210, top: 300, bottom: 480 };
    const npc = { left: 260, right: 340, top: 300, bottom: 450 };
    const bubble = { left: 170, right: 378, top: 130, bottom: 290 };
    const face = placeBeside({ x: 200, y: 280 }, 56, 56, [player, npc, bubble], { left: 12, right: 378, top: 92, bottom: 600 });
    expect([player, npc, bubble].some(b => overlaps(face, b))).toBe(false);
  });
});
