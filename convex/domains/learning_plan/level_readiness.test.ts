import { describe, expect, it } from "vitest";
import { calculateLevelReadiness } from "./level_readiness";

describe("level readiness summary", () => {
  it("returns only the compact state Home needs", () => {
    expect(calculateLevelReadiness({
      proficiencyLevel: 3,
      activeTermCount: 110,
      masteredTermCount: 45,
      completedReadingCount: 12,
      activeDaysLast14: 5,
    })).toEqual({
      currentLevel: 3,
      nextLevel: 4,
      readiness: 52,
      isMaxLevel: false,
      assessmentReady: false,
    });
  });

  it("unlocks assessment only after every underlying target is met", () => {
    expect(calculateLevelReadiness({
      proficiencyLevel: 3,
      activeTermCount: 220,
      masteredTermCount: 90,
      completedReadingCount: 24,
      activeDaysLast14: 9,
    }).assessmentReady).toBe(true);
  });
});
