import { describe, expect, it } from "vitest";
import { dailyExposureTarget, effectiveExposureMinutes } from "./exposure";

describe("exposure time without an understanding estimate", () => {
  it("records time without assigning comprehension-based credit", () => {
    expect(effectiveExposureMinutes(20)).toBe(0);
    expect(effectiveExposureMinutes(20, 2)).toBe(12);
  });

  it("gives learners starting from zero a beginner exposure goal", () => {
    const context = { trainingRhythm: "flow" as const, languageBattery: 70, daysSinceActivity: 0 };
    expect(dailyExposureTarget({ ...context, proficiencyLevel: 0 })).toEqual({
      targetEffectiveMinutes: 8,
      suggestedMinutes: 20,
    });
  });
});
