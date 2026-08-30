import { describe, expect, it } from "vitest";
import { buildDailyMoodPrompt } from "./daily-mood.prompt";

describe("daily mood prompt", () => {
  it("leaves the established L2 behavior untouched in the middle", () => {
    expect(buildDailyMoodPrompt(undefined, "John Smith")).toBeUndefined();
    expect(buildDailyMoodPrompt("okay", "John Smith")).toBeUndefined();
  });

  it("quietly lowers pressure and complexity on a very low day", () => {
    const prompt = buildDailyMoodPrompt("very_low", "John Smith");
    expect(prompt).toMatch(/^John is not in a good mood today\./);
    expect(prompt).toContain("Do not say this back to John");
    expect(prompt).toContain("more concise than usual");
    expect(prompt).toContain("Do not push for more effort");
    expect(prompt).not.toContain("learner posture");
  });

  it("quietly gives L2 more expressive range on a high-energy day", () => {
    const prompt = buildDailyMoodPrompt("very_good", "John Smith");
    expect(prompt).toMatch(/^John is in a great mood and full of energy today\./);
    expect(prompt).toContain("more play, expression, curiosity, and momentum");
    expect(prompt).toContain("invite stronger production");
    expect(prompt).toContain("never stack questions");
  });

  it("does not inject an account email as a personal name", () => {
    expect(buildDailyMoodPrompt("low", "test@example.com")).toMatch(/^The learner is feeling/);
  });
});
