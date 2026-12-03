import { describe, expect, it } from "vitest";
import { effectiveLockInStatus, lockInDay, lockInDaysLeft, lockInEndsOn, lockInStepParts, orderedChallengeSteps } from "./lock-in";
import { ALL_AUTHORED_CHALLENGES } from "./packs";
import { challengeProblems } from "./validate";
import { normalizeTermLabel } from "../vocabulary/labels";

describe("authored Challenges", () => {
  it("gives each challenge, step, and outcome a unique key", () => {
    const steps = ALL_AUTHORED_CHALLENGES.flatMap((challenge) => challenge.steps);
    const challengeKeys = ALL_AUTHORED_CHALLENGES.map((challenge) => challenge.challengeKey);
    const stepKeys = steps.map((step) => step.stepKey);
    const outcomeKeys = steps.map((step) => step.outcomeKey);
    expect(new Set(challengeKeys).size).toBe(challengeKeys.length);
    expect(new Set(stepKeys).size).toBe(stepKeys.length);
    expect(new Set(outcomeKeys).size).toBe(outcomeKeys.length);
  });

  it("gives each step goals, a counterpart follow-up, and a changed version to revisit", () => {
    for (const challenge of ALL_AUTHORED_CHALLENGES) {
      for (const step of challenge.steps) {
        expect(step.variantKey.trim(), step.stepKey).not.toBe("");
        expect(step.alternateVariantKey.trim(), step.stepKey).not.toBe("");
        expect(step.alternateVariantKey, step.stepKey).not.toBe(step.variantKey);
        expect(step.roleplaySeed.requiredFollowUp.trim(), step.stepKey).not.toBe("");
        expect(step.roleplaySeed.briefGoals.length, step.stepKey).toBeGreaterThan(0);
        for (const goal of step.roleplaySeed.briefGoals) expect(goal.trim(), step.stepKey).not.toBe("");
        for (const entry of step.entries ?? []) {
          expect(entry.alternateCueText.trim(), entry.itemKey).not.toBe("");
          expect(entry.alternateCueText, entry.itemKey).not.toBe(entry.cueText);
        }
      }
    }
  });

  it("ends each lock-in with one final test and fits every step before the deadline", () => {
    for (const challenge of ALL_AUTHORED_CHALLENGES) {
      const steps = orderedChallengeSteps(challenge);
      expect(steps.filter((step) => step.finalTest), challenge.challengeKey).toHaveLength(1);
      expect(steps.at(-1)?.finalTest, challenge.challengeKey).toBe(true);
      expect(challenge.days, challenge.challengeKey).toBeGreaterThanOrEqual(steps.length);
      // Phrases are saved to the Library in one batch when the lock-in starts.
      expect(steps.flatMap((step) => step.phrases).length, challenge.challengeKey).toBeLessThanOrEqual(32);
      expect(normalizeTermLabel(challenge.libraryLabel), challenge.challengeKey).toBe(challenge.libraryLabel);
      for (const step of steps.filter((item) => !item.finalTest)) {
        expect(step.phrases.length, step.stepKey).toBeGreaterThan(0);
        expect(step.learn, step.stepKey).toBeDefined();
      }
      expect(challenge.finale?.title.trim(), challenge.challengeKey).toBeTruthy();
      expect(challengeProblems(challenge), challenge.challengeKey).toEqual([]);
    }
  });
});

describe("lock-in calendar", () => {
  it("counts the start day as day 1 and expires only after the last day", () => {
    const endsOn = lockInEndsOn("2026-12-28", 7);
    expect(endsOn).toBe("2027-01-03");
    expect(lockInDay("2026-12-28", "2027-01-03")).toBe(7);
    expect(lockInDaysLeft(endsOn, "2027-01-03")).toBe(1);
    expect(effectiveLockInStatus("active", endsOn, "2027-01-03")).toBe("active");
    expect(effectiveLockInStatus("active", endsOn, "2027-01-04")).toBe("expired");
    expect(lockInDaysLeft(endsOn, "2027-01-04")).toBe(0);
    expect(effectiveLockInStatus("completed", endsOn, "2027-01-04")).toBe("completed");
  });

  it("drops Learn on a light day and keeps the final test to one roleplay", () => {
    const [first] = orderedChallengeSteps(ALL_AUTHORED_CHALLENGES[0]);
    const final = orderedChallengeSteps(ALL_AUTHORED_CHALLENGES[0]).at(-1)!;
    expect(lockInStepParts(first, { lightDay: false })).toEqual(["words", "learn", "roleplay"]);
    expect(lockInStepParts(first, { lightDay: true })).toEqual(["words", "roleplay"]);
    expect(lockInStepParts(final, { lightDay: false })).toEqual(["roleplay"]);
  });
});
