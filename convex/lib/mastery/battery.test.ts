import { describe, expect, it } from "vitest";
import { calculateBattery } from "./battery";

const dates = Array.from({ length: 112 }, (_, index) => `day-${String(index).padStart(3, "0")}`);

describe("Mastery battery projection", () => {
  it("caps daily evidence at eight credits", () => {
    const result = calculateBattery([
      { date: dates[111], credits: 5 },
      { date: dates[111], credits: 5 },
    ], dates);
    expect(result.dailyCredits.at(-1)).toBe(8);
    expect(result.heatmap.at(-1)).toBe(4);
  });

  it("uses only the latest fourteen days for battery while retaining the full heatmap", () => {
    const result = calculateBattery([{ date: dates[0], credits: 8 }], dates);
    expect(result.battery).toBe(0);
    expect(result.heatmap).toHaveLength(112);
    expect(result.heatmap[0]).toBe(4);
  });

  it("weights recent activity more than older activity", () => {
    const recent = calculateBattery([{ date: dates[111], credits: 3 }], dates);
    const older = calculateBattery([{ date: dates[98], credits: 3 }], dates);
    expect(recent.battery).toBeGreaterThan(older.battery);
  });
});
