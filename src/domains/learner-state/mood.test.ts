import { describe, expect, it } from "vitest";
import { dailyMoodQuestion, timeGreeting } from "./mood";

describe("daily mood check-in copy", () => {
  it("uses the learner's first name and remains stable for the local day", () => {
    const input = {
      learnerName: "John Smith",
      learningProfileId: "profile-1",
      localDate: "2026-08-28",
      localHour: 9,
    };
    const question = dailyMoodQuestion(input);
    expect(question).toContain("John");
    expect(dailyMoodQuestion(input)).toBe(question);
  });

  it("rotates across ten natural questions without requiring a name", () => {
    const questions = new Set(Array.from({ length: 100 }, (_, index) => dailyMoodQuestion({
      learningProfileId: `profile-${index}`,
      localDate: "2026-08-28",
      localHour: 14,
    })));
    expect(questions.size).toBe(10);
    expect([...questions].join(" ")).not.toContain("you,");
  });

  it("never presents an account email as the learner's name", () => {
    const question = dailyMoodQuestion({
      learnerName: "test@example.com",
      learningProfileId: "profile-1",
      localDate: "2026-08-28",
      localHour: 9,
    });
    expect(question).not.toContain("@");
    expect(question).not.toContain("test");
  });

  it("uses the local time of day", () => {
    expect(timeGreeting(8)).toBe("Good morning");
    expect(timeGreeting(13)).toBe("Good afternoon");
    expect(timeGreeting(21)).toBe("Good evening");
  });
});
