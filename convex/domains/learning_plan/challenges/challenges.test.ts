import { describe, expect, it } from "vitest";
import { effectiveLockInStatus, lockInDay, lockInDaysLeft, lockInEndsOn, lockInStepParts, orderedChallengeSteps } from "../../../../shared/challenges/lock_in";
import { ALL_AUTHORED_CHALLENGES } from "../../../../shared/challenges/packs";
import { challengeProblems } from "../../../../shared/challenges/validate";
import { normalizeTermLabel } from "../../../../shared/vocabulary/labels";
import { findLanguageEssentialTopic } from "../../guided_learning/essentials_catalog";
import { isFinalStep, isRoleplayStep } from "../../../../shared/challenges/model";

describe("authored Challenges", () => {
  it("gives each challenge, step, and outcome a unique key", () => {
    const steps = ALL_AUTHORED_CHALLENGES.flatMap((challenge) => challenge.steps);
    const challengeKeys = ALL_AUTHORED_CHALLENGES.map((challenge) => challenge.challengeKey);
    const stepKeys = steps.map((step) => step.stepKey);
    const outcomeKeys = steps.filter(isRoleplayStep).map((step) => step.outcomeKey);
    expect(new Set(challengeKeys).size).toBe(challengeKeys.length);
    expect(new Set(stepKeys).size).toBe(stepKeys.length);
    expect(new Set(outcomeKeys).size).toBe(outcomeKeys.length);
  });

  it("gives each step goals, a counterpart follow-up, and a changed version to revisit", () => {
    for (const challenge of ALL_AUTHORED_CHALLENGES) {
      for (const step of challenge.steps.filter(isRoleplayStep)) {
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
      expect(steps.filter(isFinalStep), challenge.challengeKey).toHaveLength(1);
      expect(isFinalStep(steps.at(-1)!), challenge.challengeKey).toBe(true);
      expect(challenge.days, challenge.challengeKey).toBeGreaterThanOrEqual(steps.length);
      // Phrases are saved to the Library in one batch when the lock-in starts.
      expect(steps.flatMap((step) => step.phrases).length, challenge.challengeKey).toBeLessThanOrEqual(32);
      expect(normalizeTermLabel(challenge.libraryLabel), challenge.challengeKey).toBe(challenge.libraryLabel);
      for (const step of steps.filter((item) => !isFinalStep(item))) {
        expect(step.phrases.length, step.stepKey).toBeGreaterThan(0);
        // Roleplay steps teach a communication target; prep steps bring their own session.
        if (isRoleplayStep(step)) expect(step.learn, step.stepKey).toBeDefined();
      }
      expect(challenge.finale?.title.trim(), challenge.challengeKey).toBeTruthy();
      expect(challengeProblems(challenge), challenge.challengeKey).toEqual([]);
    }
  });
});

describe("prep Challenges", () => {
  const prep = ALL_AUTHORED_CHALLENGES.filter((challenge) => challenge.steps.some((step) => step.kind === "exam"));

  it("label every authored Challenge with a category", () => {
    expect(prep.length).toBeGreaterThanOrEqual(8);
    for (const challenge of prep) expect(challenge.category, challenge.challengeKey).not.toBe("roleplay");
    expect(new Set(prep.map((challenge) => challenge.category))).toEqual(new Set(["grammar", "describe", "speaking", "words", "reading"]));
  });

  it("point grammar steps at real Learn with L2 chapters", () => {
    for (const step of prep.flatMap((challenge) => challenge.steps)) {
      if (step.kind === "prep" && step.session?.kind === "grammar") {
        expect(findLanguageEssentialTopic(step.session.topicId), step.stepKey).toBeDefined();
      }
    }
  });

  it("build a day from phrases and the session, and end with one exam talk", () => {
    const grammar = ALL_AUTHORED_CHALLENGES.find((challenge) => challenge.challengeKey === "it_grammar_basics")!;
    const steps = orderedChallengeSteps(grammar);
    expect(lockInStepParts(steps[0], { lightDay: false })).toEqual(["words", "session"]);
    expect(lockInStepParts(steps.at(-1)!, { lightDay: false })).toEqual(["exam"]);
    const verbs = ALL_AUTHORED_CHALLENGES.find((challenge) => challenge.challengeKey === "it_everyday_verbs")!;
    expect(lockInStepParts(verbs.steps[0], { lightDay: true })).toEqual(["words"]);
  });

  it("give every exam checks and an opening, and keep phrases out of it", () => {
    for (const step of prep.flatMap((challenge) => challenge.steps)) {
      if (step.kind !== "exam") continue;
      expect(step.exam.checks.length, step.stepKey).toBeGreaterThanOrEqual(3);
      expect(step.exam.opening.trim(), step.stepKey).not.toBe("");
      expect(step.phrases, step.stepKey).toEqual([]);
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
