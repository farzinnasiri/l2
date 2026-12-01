import { describe, expect, it } from "vitest";
import { countOrthographicWords } from "./model";
import { ALL_AUTHORED_CHALLENGES } from "./packs";
import { ITALIAN_EVERYDAY_200_PILOT } from "./packs/italian-everyday-200";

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
        for (const entry of step.entries) {
          expect(entry.alternateCueText.trim(), entry.itemKey).not.toBe("");
          expect(entry.alternateCueText, entry.itemKey).not.toBe(entry.cueText);
        }
      }
    }
  });

  it("keeps the pilot at two sets of ten phrases with 2–4 words per exemplar", () => {
    expect(ITALIAN_EVERYDAY_200_PILOT.steps.map((step) => step.entries.length)).toEqual([10, 10]);
    for (const step of ITALIAN_EVERYDAY_200_PILOT.steps) {
      for (const entry of step.entries) {
        expect(entry.responseExemplars.length, entry.itemKey).toBeGreaterThan(1);
        for (const phrase of entry.responseExemplars) {
          expect(countOrthographicWords(phrase), phrase).toBeGreaterThanOrEqual(2);
          expect(countOrthographicWords(phrase), phrase).toBeLessThanOrEqual(4);
        }
      }
    }
  });
});

it.each([
  ["Non c'è male", 3],
  ["Ho sonno", 2],
  ["Può ripetere, per favore?", 4],
  ["  Sono\tun po’ stanca.  ", 4],
  ["…", 0],
])("counts orthographic words in %j", (phrase, words) => {
  expect(countOrthographicWords(phrase)).toBe(words);
});
