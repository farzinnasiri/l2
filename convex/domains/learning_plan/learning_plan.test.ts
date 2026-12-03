import { describe, expect, it } from "vitest";
import { calculateLanguageBattery } from "../learner_state/battery";
import { buildCandidates } from "./activity_catalog";
import { planDailyActivities } from "./planner";
import { activityPreference } from "./preferences";
import type { LearningPlanState } from "./state";

const dates = Array.from(
  { length: 112 },
  (_, index) => `day-${String(index).padStart(3, "0")}`,
);

function learningPlanState(
  overrides: Partial<LearningPlanState> = {},
): LearningPlanState {
  return {
    userId: "user-1",
    learningLanguage: "it",
    localDate: "2026-07-11",
    timeZone: "Europe/Rome",
    proficiencyLevel: 2,
    desiredLanguageSelf: { contexts: ["work"], qualities: ["precise"] },
    interestAreas: ["work_office"],
    trainingRhythm: "flow",
    exposureChannels: ["l2_only"],
    languageBattery: 65,
    dailyActivityCredits: [0, 0, 1, 0, 2, 0, 0, 2, 0, 3, 0, 2, 0, 3],
    heatmap: [],
    daysSinceActivity: 1,
    activeDaysLast14: 5,
    lastMeaningfulActivityAt: Date.UTC(2026, 6, 10),
    totalTermCount: 20,
    activeTermCount: 12,
    masteredTermCount: 4,
    overdueTerms: 8,
    freshTerms: 6,
    hardTerms: 4,
    completedReadingCount: 2,
    unreadReadings: [{ id: "reading-1", title: "At the office", topic: "work" }],
    consumedReadingCount: 1,
    reviewedRoleplayCount: 1,
    daysSinceInput: 2,
    daysSinceProduction: 4,
    learningFocuses: [],
    recentActivityIds: [],
    previousDeepPulseCompleted: false,
    outsideInput: {
      durationMinutes: 0,
      effectiveMinutes: 0,
      targetEffectiveMinutes: 10,
      suggestedMinutes: 25,
      entryCount: 0,
    },
    ...overrides,
  };
}

describe("learning plan", () => {
  it("projects bounded evidence into the recent battery and full heatmap", () => {
    const result = calculateLanguageBattery([
      { date: dates[0], credits: 8 },
      { date: dates[111], credits: 5 },
      { date: dates[111], credits: 5 },
    ], dates);

    expect(result.dailyCredits.at(-1)).toBe(8);
    expect(result.heatmap).toHaveLength(112);
    expect(result.heatmap[0]).toBe(4);
    expect(result.languageBattery).toBeGreaterThan(0);
  });

  it("weights recent evidence more than equally sized old evidence", () => {
    const recent = calculateLanguageBattery([{ date: dates[111], credits: 3 }], dates);
    const old = calculateLanguageBattery([{ date: dates[98], credits: 3 }], dates);
    expect(recent.languageBattery).toBeGreaterThan(old.languageBattery);
  });

  it("is deterministic and covers retrieval, input, and production", () => {
    const first = planDailyActivities(learningPlanState());
    const second = planDailyActivities(learningPlanState());
    expect(first).toEqual(second);
    expect(new Set(first.activities.map((activity) => activity.family))).toEqual(
      new Set(["retrieval", "input", "production"]),
    );
  });

  it("varies planned roleplay situations across days", () => {
    const roleplays = Array.from({ length: 8 }, (_, index) => {
      const candidates = buildCandidates(learningPlanState({
        localDate: `2026-07-${String(11 + index).padStart(2, "0")}`,
        recentActivityIds: [],
      }), { recovery: false });
      const activity = candidates.find((candidate) => candidate.launch.kind === "roleplay");
      expect(activity?.launch.kind).toBe("roleplay");
      if (!activity || activity.launch.kind !== "roleplay") {
        throw new Error("Expected a planned roleplay activity.");
      }
      return activity;
    });

    expect(new Set(roleplays.map((activity) => activity.activityId)).size).toBeGreaterThan(1);
    expect(new Set(roleplays.map((activity) => activity.launch.kind === "roleplay" && activity.launch.situation)).size)
      .toBeGreaterThan(1);
  });

  it("can choose scene description or roleplay for production practice", () => {
    const productionKinds = new Set(
      Array.from({ length: 24 }, (_, index) => planDailyActivities(learningPlanState({
        localDate: `2026-08-${String(index + 1).padStart(2, "0")}`,
        recentActivityIds: [],
      })).activities.find((activity) => activity.family === "production")?.launch.kind),
    );

    expect(productionKinds).toContain("roleplay");
    expect(productionKinds).toContain("scene_description");
  });

  it("uses desired life contexts and proficiency to distinguish candidates", () => {
    const candidates = buildCandidates(learningPlanState({
      desiredLanguageSelf: { contexts: ["culture"], qualities: ["curious"] },
      proficiencyLevel: 5,
    }), { recovery: false });
    const practice = candidates.find((candidate) => candidate.launch.kind === "practice");
    const readingLab = candidates.find((candidate) => candidate.launch.kind === "reading_lab");

    expect(readingLab?.contextFit).toBeGreaterThan(practice?.contextFit ?? 0);
    expect(readingLab?.levelFit).toBeGreaterThan(practice?.levelFit ?? 0);
  });

  it("uses a small recovery plan and prescribes capture for an empty library", () => {
    const result = planDailyActivities(learningPlanState({
      daysSinceActivity: null,
      totalTermCount: 0,
      overdueTerms: 0,
      hardTerms: 0,
      freshTerms: 0,
    }));
    expect(result.recovery).toBe(true);
    expect(result.activities).toHaveLength(2);
    expect(result.activities.some((activity) => activity.activityId === "capture_first_term")).toBe(true);
  });

  it("lets a fixed retrieval commitment satisfy that capability", () => {
    const result = planDailyActivities(learningPlanState({
      fixedCommitmentFamilies: ["retrieval"],
    }));

    expect(result.activities).toHaveLength(2);
    expect(new Set(result.activities.map((activity) => activity.family))).toEqual(
      new Set(["input", "production"]),
    );
  });

  it("does not treat low-frequency high-depth practice as shallow disengagement", () => {
    const result = planDailyActivities(learningPlanState({
      languageBattery: 30,
      daysSinceActivity: 3,
      activeDaysLast14: 2,
      averageCreditsPerActiveDay: 7,
    }));

    expect(result.recovery).toBe(false);
  });

  it("uses learned format preference within a required capability", () => {
    const result = planDailyActivities(learningPlanState({
      activityPreferences: {
        "production:roleplay": { affinity: 0.9, confidence: 0.9, uncertainty: 0.1 },
        "production:scene_description": { affinity: -0.9, confidence: 0.9, uncertainty: 0.1 },
      },
    }));

    expect(result.activities.find((activity) => activity.family === "production")?.launch.kind)
      .toBe("roleplay");
  });

  it("lets an inactive format preference decay without another interaction", () => {
    const now = Date.UTC(2026, 7, 16);
    const preference = activityPreference({
      positive: 8,
      negative: 0,
      updatedAt: now - 240 * 86_400_000,
    }, now);

    expect(preference.affinity).toBeLessThan(0.25);
    expect(preference.uncertainty).toBeGreaterThan(0.5);
  });

  it("keeps a learned format preference when its capability was covered recently", () => {
    const result = planDailyActivities(learningPlanState({
      recentActivityKeys: ["production:roleplay"],
      activityPreferences: {
        "production:roleplay": { affinity: 0.9, confidence: 0.9, uncertainty: 0.1 },
        "production:scene_description": { affinity: -0.9, confidence: 0.9, uncertainty: 0.1 },
      },
    }));

    expect(result.activities.find((activity) => activity.family === "production")?.launch.kind)
      .toBe("roleplay");
  });

  it("adds repair when an active focus has not been covered recently", () => {
    const result = planDailyActivities(learningPlanState({
      fixedCommitmentFamilies: ["retrieval"],
      learningFocuses: [{ id: "focus-1", title: "Repair agreement", detail: "Agreement", count: 3 }],
      recentFamilyCompletions: { retrieval: 3, input: 2, production: 2, repair: 0 },
    }));

    expect(result.activities).toHaveLength(3);
    expect(new Set(result.activities.map((activity) => activity.family))).toEqual(
      new Set(["input", "production", "repair"]),
    );
  });

  it("turns the next curriculum step into an exact Learn with L2 activity", () => {
    const result = planDailyActivities(learningPlanState({
      guidedLearningRecommendation: {
        track: "essentials",
        target: {
          id: "it.a2.future-plans",
          categoryId: "language_essentials",
          label: "Future plans",
          outcome: "State intentions, predictions, and arrangements.",
          strategy: "systems",
        },
        selection: {
          mode: "lesson",
          topicId: "it.a2.future-plans",
          practiceSlotId: null,
        },
        retry: false,
        continuity: false,
        lastEngagedAt: 0,
      },
    }));
    const activity = result.activities.find((item) =>
      item.launch.kind === "guided_learning"
      && item.launch.selection?.topicId === "it.a2.future-plans"
    );
    expect(activity).toMatchObject({
      family: "input",
      title: "Learn: Future plans",
      reasonCode: "guided_learning_next_essential",
      launch: {
        kind: "guided_learning",
        selection: {
          mode: "lesson",
          topicId: "it.a2.future-plans",
          practiceSlotId: null,
        },
      },
    });
  });

  it("makes failed Learn with L2 practice a required repair", () => {
    const result = planDailyActivities(learningPlanState({
      guidedLearningRecommendation: {
        track: "communication",
        target: {
          id: "it.communication.repair.repeat.l2",
          categoryId: "repair",
          label: "Ask for repetition",
          outcome: "Recover when you miss a word or sentence.",
          strategy: "communication",
        },
        selection: {
          mode: "practice",
          topicId: "it.communication.repair.repeat.l2",
          practiceSlotId: null,
          familyId: "repair",
          targetId: "repeat",
        },
        retry: true,
        continuity: false,
        lastEngagedAt: 100,
      },
      recentFamilyCompletions: { retrieval: 1, input: 1, production: 1, repair: 0 },
    }));
    expect(result.activities).toContainEqual(expect.objectContaining({
      family: "repair",
      title: "Continue: Ask for repetition",
      reasonCode: "guided_learning_retry",
    }));
  });

  it("does not repeat existing activities or exceed the daily limit", () => {
    const plannedRoleplayId = planDailyActivities(learningPlanState()).activities
      .find((activity) => activity.family === "production")?.activityId;
    expect(plannedRoleplayId).toBeDefined();
    const existing = [
      "practice_overdue",
      "digest_unread",
      plannedRoleplayId!,
      "practice_hardest",
      "reading_goal_domain",
      "practice_newest",
    ];
    const extra = planDailyActivities(learningPlanState({
      learningFocuses: [{ id: "focus-1", title: "Repair agreement", detail: "Agreement", count: 3 }],
    }), { cycle: 1, existingActivityIds: existing }).activities;

    expect(existing.length + extra.length).toBeLessThanOrEqual(8);
    expect(extra.every((activity) => !existing.includes(activity.activityId))).toBe(true);
    expect(extra.some((activity) => activity.family === "production")).toBe(true);
  });

  it("selects a same-family replacement instead of truncating it from the candidate set", () => {
    const replacement = planDailyActivities(learningPlanState(), {
      cycle: 1,
      existingActivityIds: ["digest_unread"],
      coachWindow: true,
      coachActivityCount: 1,
      replacementFamily: "input",
    }).activities;

    expect(replacement).toHaveLength(1);
    expect(replacement[0]).toMatchObject({
      activityId: "reading_goal_domain",
      family: "input",
    });
  });
});
