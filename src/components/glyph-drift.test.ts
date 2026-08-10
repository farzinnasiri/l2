import { describe, expect, it } from "vitest";
import { isSettled, repulsionOffset, springStep, type SpringState } from "./glyph-drift";

const HOME = { x: 100, y: 100 };

describe("repulsionOffset", () => {
  it("ignores a pointer beyond the radius", () => {
    expect(repulsionOffset(HOME, { x: 400, y: 100 }, 200, 40)).toEqual({ x: 0, y: 0 });
  });

  it("pushes directly away from the pointer", () => {
    const offset = repulsionOffset(HOME, { x: 50, y: 100 }, 200, 40);
    expect(offset.x).toBeGreaterThan(0);
    expect(offset.y).toBeCloseTo(0);
  });

  it("pushes harder the closer the pointer gets", () => {
    const far = repulsionOffset(HOME, { x: 10, y: 100 }, 200, 40);
    const near = repulsionOffset(HOME, { x: 80, y: 100 }, 200, 40);
    expect(Math.hypot(near.x, near.y)).toBeGreaterThan(Math.hypot(far.x, far.y));
  });

  it("never displaces further than the configured strength", () => {
    for (let dx = -200; dx <= 200; dx += 5) {
      for (let dy = -200; dy <= 200; dy += 5) {
        const offset = repulsionOffset(HOME, { x: HOME.x + dx, y: HOME.y + dy }, 200, 40);
        expect(Math.hypot(offset.x, offset.y)).toBeLessThanOrEqual(40 + 1e-6);
      }
    }
  });

  it("stays finite when the pointer sits exactly on the glyph", () => {
    const offset = repulsionOffset(HOME, { ...HOME }, 200, 40);
    expect(Number.isFinite(offset.x)).toBe(true);
    expect(Number.isFinite(offset.y)).toBe(true);
  });
});

describe("springStep", () => {
  it("converges on its target without diverging", () => {
    let state: SpringState = { value: 0, velocity: 0 };
    for (let step = 0; step < 200; step += 1) state = springStep(state, 40, 0.14, 0.75);
    expect(state.value).toBeCloseTo(40, 1);
    expect(state.velocity).toBeCloseTo(0, 3);
  });

  it("returns home when the target drops back to zero", () => {
    let state: SpringState = { value: 40, velocity: 0 };
    for (let step = 0; step < 200; step += 1) state = springStep(state, 0, 0.14, 0.75);
    expect(state.value).toBeCloseTo(0, 1);
  });

  it("stays bounded from an extreme starting velocity", () => {
    let state: SpringState = { value: 0, velocity: 500 };
    for (let step = 0; step < 400; step += 1) state = springStep(state, 0, 0.14, 0.75);
    expect(Math.abs(state.value)).toBeLessThan(1);
  });
});

describe("isSettled", () => {
  it("is false while still travelling", () => {
    expect(isSettled({ value: 0, velocity: 5 }, 40, 0.05)).toBe(false);
  });

  it("is true once close and slow", () => {
    expect(isSettled({ value: 39.99, velocity: 0.001 }, 40, 0.05)).toBe(true);
  });
});
