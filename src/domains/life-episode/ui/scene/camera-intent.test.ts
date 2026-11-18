import { describe, expect, it } from "vitest";
import { ORBIT, cameraIntent, isGroundTap, orbit, recenterOrbit, releaseOrbit, settleOrbit, zoomOrbit } from "./camera-intent";

describe("world camera input", () => {
  it("accepts a short single-pointer tap and rejects drags, holds and pinches", () => {
    expect(isGroundTap(4, 180, 1)).toBe(true);
    expect(isGroundTap(7, 180, 1)).toBe(false);
    expect(isGroundTap(0, 301, 1)).toBe(false);
    expect(isGroundTap(0, 100, 2)).toBe(false);
  });

  it("turns freely, clamps tilt and zoom, and never lets the camera reach the player", () => {
    const intent = cameraIntent();
    orbit(intent, 2000, 2000, 10);
    expect(intent.angleGoal).toBeLessThan(-Math.PI * 2);
    expect(intent.pitchGoal).toBe(ORBIT.maxPitch);
    zoomOrbit(intent, 100, 10); expect(intent.distanceGoal).toBe(ORBIT.maxDistance);
    zoomOrbit(intent, 0.001, 10); expect(intent.distanceGoal).toBe(ORBIT.minDistance);
    expect(ORBIT.minDistance).toBeGreaterThanOrEqual(5);
  });

  it("eases rendered values toward goals at any frame rate", () => {
    const at60 = cameraIntent(), at120 = cameraIntent();
    orbit(at60, -200, 0, 0); orbit(at120, -200, 0, 0);
    for (let i = 0; i < 30; i++) settleOrbit(at60, 1 / 60, false);
    for (let i = 0; i < 60; i++) settleOrbit(at120, 1 / 120, false);
    expect(at60.angle).toBeCloseTo(at120.angle, 4);
    expect(Math.abs(at60.angle - at60.angleGoal)).toBeLessThan(0.01);
    const reduced = cameraIntent(); orbit(reduced, -200, 0, 0); settleOrbit(reduced, 1 / 60, true);
    expect(reduced.angle).toBe(reduced.angleGoal);
  });

  it("glides briefly after a flick and stops; reduced motion stops at once", () => {
    const intent = cameraIntent();
    intent.dragging = true;
    for (let i = 0; i < 5; i++) orbit(intent, -20, 0, i / 60, 1 / 60);
    releaseOrbit(intent, false);
    const released = intent.angleGoal;
    for (let i = 0; i < 120; i++) settleOrbit(intent, 1 / 60, false);
    expect(intent.angleGoal).toBeGreaterThan(released);
    expect(intent.spin).toBe(0);
    const reduced = cameraIntent(); reduced.dragging = true;
    orbit(reduced, -20, 0, 0, 1 / 60); releaseOrbit(reduced, true);
    expect(reduced.spin).toBe(0);
  });

  it("recenters behind the player only after walking without touching the camera", () => {
    const intent = cameraIntent();
    intent.heading = Math.PI / 2; intent.walking = true; intent.walkingSince = 10;
    const angle = intent.angleGoal;
    recenterOrbit(intent, 10.8, 0.1, false); expect(intent.angleGoal).toBe(angle);
    intent.dragging = true;
    recenterOrbit(intent, 12, 0.1, false); expect(intent.angleGoal).toBe(angle);
    intent.dragging = false;
    recenterOrbit(intent, 12, 0.1, false); expect(intent.angleGoal).not.toBe(angle);
    recenterOrbit(intent, 12, 0.1, true);
    expect(Math.cos(intent.angleGoal)).toBeCloseTo(-1);
  });
});
