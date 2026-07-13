import { describe, expect, it } from "vitest";
import { planDailyMissions } from "./planner";
import type { MasteryState } from "./state";

function state(overrides: Partial<MasteryState> = {}): MasteryState {
  return {
    userId: "user-1",
    language: "it",
    localDate: "2026-07-11",
    timeZone: "Europe/Rome",
    proficiency: 2,
    learningGoals: [2],
    domains: ["work_office"],
    rhythm: "flow",
    exposureChannels: ["l2_only"],
    battery: 65,
    heatmap: [],
    daysSinceActivity: 1,
    activeDaysLast14: 5,
    termCount: 20,
    activeVocabulary: 12,
    masteredPhrases: 4,
    overdueTerms: 8,
    freshTerms: 6,
    hardTerms: 4,
    completedPieces: 2,
    unreadDigests: [{ id: "digest-1", title: "At the office", topic: "work" }],
    consumedReadingCount: 1,
    reviewedRoleplayCount: 1,
    daysSinceInput: 2,
    daysSinceProduction: 4,
    recurringActions: [],
    recentActivityIds: [],
    previousDeepPulseCompleted: false,
    ...overrides,
  };
}

describe("Mastery planner", () => {
  it.each([
    ["flow", 3],
    ["immersion", 5],
    ["pulse", 4],
  ] as const)("creates the %s base shape", (rhythm, count) => {
    expect(planDailyMissions(state({ rhythm })).missions).toHaveLength(count);
  });

  it("uses recovery after inactivity and includes accessible input", () => {
    const result = planDailyMissions(state({ daysSinceActivity: 3, battery: 80 }));
    expect(result.recovery).toBe(true);
    expect(result.missions).toHaveLength(2);
    expect(result.missions.some((mission) => mission.family === "input")).toBe(true);
  });

  it("alternates a completed pulse deep day into consolidation", () => {
    const result = planDailyMissions(state({ rhythm: "pulse", previousDeepPulseCompleted: true }));
    expect(result.pulseConsolidation).toBe(true);
    expect(result.missions).toHaveLength(2);
  });

  it("preserves retrieval, input, and production coverage when eligible", () => {
    const families = new Set(planDailyMissions(state()).missions.map((mission) => mission.family));
    expect(families).toEqual(new Set(["retrieval", "input", "production"]));
  });

  it("is deterministic for the same learner day", () => {
    expect(planDailyMissions(state())).toEqual(planDailyMissions(state()));
  });

  it("never repeats existing activities or exceeds eight total", () => {
    const existing = ["practice_overdue", "digest_unread", "roleplay_goal_domain", "practice_hardest", "reading_goal_domain", "practice_newest"];
    const extra = planDailyMissions(state({ recurringActions: [{ id: "x", title: "Repair agreement", detail: "Agreement", count: 3 }] }), { cycle: 1, existingActivityIds: existing }).missions;
    expect(existing.length + extra.length).toBeLessThanOrEqual(8);
    expect(extra.every((mission) => !existing.includes(mission.activityId))).toBe(true);
  });

  it("prescribes capture rather than retrieval for an empty library", () => {
    const result = planDailyMissions(state({ termCount: 0, overdueTerms: 0, hardTerms: 0, freshTerms: 0, daysSinceActivity: null }));
    expect(result.missions.some((mission) => mission.activityId === "capture_first_term")).toBe(true);
  });
});
