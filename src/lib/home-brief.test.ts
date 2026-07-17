import { describe, expect, it } from "vitest";
import { buildHomeBrief, selectHomeGreeting, type HomeBriefInput } from "@/lib/home-brief";

function input(overrides: Partial<HomeBriefInput> = {}): HomeBriefInput {
  return {
    firstName: "Farzin",
    languageLabel: "Italian",
    battery: 60,
    todayActivity: { reviewedTerms: 0, capturedTerms: 0, completedPieces: 0 },
    daysSinceActivity: 1,
    termCount: 20,
    activeVocabulary: 10,
    completedPieces: 2,
    unreadDelivered: 0,
    localDateKey: "2026-07-17",
    localDay: 5,
    localHour: 14,
    ...overrides,
  };
}

describe("home greeting", () => {
  it("is stable for the same learner context", () => {
    const context = input();
    expect(selectHomeGreeting(context)).toBe(selectHomeGreeting(context));
  });

  it("uses a pure greeting instead of an action prompt", () => {
    const headline = buildHomeBrief(input()).headline;
    expect(headline).not.toMatch(/start|review|open|phrase|next step/i);
  });

  it("adapts late-night greetings to the moment", () => {
    const headline = selectHomeGreeting(input({ localHour: 23, localDateKey: "2026-07-18", localDay: 2 }));
    expect(headline).toMatch(/night owl|late-night/i);
  });

  it("works without a learner name", () => {
    expect(selectHomeGreeting(input({ firstName: null }))).not.toContain("null");
  });
});
