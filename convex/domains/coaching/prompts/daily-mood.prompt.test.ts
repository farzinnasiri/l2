import { describe, expect, it } from "vitest";
import { buildDailyMoodPrompt, dailyMoodLearnerName } from "./daily-mood.prompt";

describe("daily mood prompt", () => {
  it("omits neutral context", () => {
    expect(buildDailyMoodPrompt(undefined, "John Smith")).toBeUndefined();
    expect(buildDailyMoodPrompt("okay", "John Smith")).toBeUndefined();
  });

  it("keeps account emails out of the learner name", () => {
    expect(dailyMoodLearnerName("test@example.com")).toBe("The learner");
    expect(dailyMoodLearnerName(" John Smith ")).toBe("John");
  });
});
