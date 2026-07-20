import { describe, expect, it } from "vitest";
import {
  dailyReadingLength,
  decideDailyDelivery,
} from "./delivery-policy";
import {
  planDeliveryInterests,
  resolveDeliveryInterests,
} from "./delivery-interests";

describe("daily reading delivery", () => {
  it("fills only available backlog capacity and blocks ineligible learners", () => {
    expect(decideDailyDelivery({
      onboardingCompleted: true,
      hasLearningProfile: true,
      proficiencyLevel: 6,
      unfinishedCount: 3,
    })).toEqual({ requestedCount: 2, reason: "ready" });
    expect(decideDailyDelivery({
      onboardingCompleted: false,
      hasLearningProfile: false,
      proficiencyLevel: 1,
      unfinishedCount: 0,
    }).reason).toBe("onboarding_incomplete");
    expect(decideDailyDelivery({
      onboardingCompleted: true,
      hasLearningProfile: true,
      proficiencyLevel: 3,
      unfinishedCount: 5,
    })).toEqual({ requestedCount: 0, reason: "backlog_full" });
  });

  it("chooses short readings for beginners and a longer mix for advanced learners", () => {
    expect(dailyReadingLength(1, 0)).toBe("short");
    expect(dailyReadingLength(6, 0)).toBe("medium");
    expect(dailyReadingLength(6, 1)).toBe("long");
  });

  it("uses precise learner interests before legacy profile areas", () => {
    expect(resolveDeliveryInterests(["formula_one", "physics"], ["news_events"]))
      .toEqual([
        { id: "formula_one", label: "Formula One", emoji: "🏎️", source: "interest" },
        { id: "physics", label: "Physics", emoji: "⚛️", source: "interest" },
      ]);
  });

  it("rotates interests by date while preferring unused choices", () => {
    const interests = ["formula_one", "physics", "geopolitics", "politics"];
    const first = planDeliveryInterests({
      interestIds: interests,
      legacyDomainIds: [],
      date: "1970-01-01",
      count: 2,
      recentInterestIds: ["formula_one"],
    });
    const second = planDeliveryInterests({
      interestIds: interests,
      legacyDomainIds: [],
      date: "1970-01-02",
      count: 2,
    });

    expect(first.map((interest) => interest.id)).toEqual(["physics", "geopolitics"]);
    expect(second.map((interest) => interest.id)).toEqual(["physics", "geopolitics"]);
  });
});
