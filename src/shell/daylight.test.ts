import { describe, expect, it } from "vitest";
import { daylightAt, daylightVariables, millisecondsToNextHour } from "./daylight";

describe("daylightAt", () => {
  it("keeps the light flat and cool through the night", () => {
    expect(daylightAt(2).elevation).toBe(0);
    expect(daylightAt(23).elevation).toBe(0);
    expect(daylightAt(4).x).toBe(0);
  });

  it("peaks at solar noon", () => {
    const noon = daylightAt(13);
    expect(noon.elevation).toBeGreaterThan(daylightAt(9).elevation);
    expect(noon.elevation).toBeGreaterThan(daylightAt(18).elevation);
  });

  it("is warmest at the ends of the day and neutral at the top", () => {
    expect(daylightAt(7).warmth).toBeGreaterThan(daylightAt(13).warmth);
    expect(daylightAt(19).warmth).toBeGreaterThan(daylightAt(13).warmth);
  });

  it("travels east to west", () => {
    expect(daylightAt(7).x).toBeLessThan(0);
    expect(daylightAt(19).x).toBeGreaterThan(0);
  });

  it("stays within the ranges the CSS assumes", () => {
    for (let hour = 0; hour < 24; hour += 0.25) {
      const { elevation, warmth, x } = daylightAt(hour);
      expect(elevation).toBeGreaterThanOrEqual(0);
      expect(elevation).toBeLessThanOrEqual(1);
      expect(warmth).toBeGreaterThanOrEqual(0);
      expect(warmth).toBeLessThanOrEqual(1);
      expect(x).toBeGreaterThanOrEqual(-1);
      expect(x).toBeLessThanOrEqual(1);
    }
  });
});

describe("daylightVariables", () => {
  it("emits every custom property the stylesheets read", () => {
    const variables = daylightVariables(daylightAt(12));
    expect(Object.keys(variables).sort()).toEqual([
      "--daylight-elevation",
      "--daylight-tint",
      "--daylight-warmth",
      "--daylight-x",
    ]);
  });
});

describe("millisecondsToNextHour", () => {
  it("counts down to the top of the next hour", () => {
    expect(millisecondsToNextHour(new Date(2026, 0, 1, 9, 30, 0))).toBe(30 * 60_000);
    expect(millisecondsToNextHour(new Date(2026, 0, 1, 9, 59, 30))).toBe(30_000);
  });
});
