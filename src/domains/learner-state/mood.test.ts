import { describe, expect, it } from "vitest";
import { dailyMoodQuestion, timeGreeting } from "./mood";

describe("daily mood check-in boundaries", () => {
  it("sanitizes account identities and uses the learner's local time", () => {
    const question = dailyMoodQuestion({
      learnerName: "test@example.com",
      learningProfileId: "profile-1",
      localDate: "2026-08-28",
      localHour: 9,
    });
    expect(question).not.toContain("@");
    expect(question).not.toContain("test");
    expect([8, 13, 21].map(timeGreeting)).toEqual([
      "Good morning",
      "Good afternoon",
      "Good evening",
    ]);
  });
});
