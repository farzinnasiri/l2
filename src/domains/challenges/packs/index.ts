import type { AuthoredChallenge } from "../model";
import { ITALIAN_BAR_RESTAURANT } from "./italian-bar-restaurant";
import { ITALIAN_EVERYDAY_200_PILOT } from "./italian-everyday-200";
import { ITALIAN_EVERYDAY_STATES } from "./italian-everyday-states";

export const ALL_AUTHORED_CHALLENGES: readonly AuthoredChallenge[] = [
  ITALIAN_BAR_RESTAURANT,
  ITALIAN_EVERYDAY_STATES,
  ITALIAN_EVERYDAY_200_PILOT,
];

export function authoredChallengesForLanguage(language: string) {
  return ALL_AUTHORED_CHALLENGES.filter((challenge) => challenge.language === language);
}

export function authoredChallengeByKey(challengeKey: string) {
  return ALL_AUTHORED_CHALLENGES.find((challenge) => challenge.challengeKey === challengeKey);
}

export function authoredChallengeStep(challengeKey: string, stepKey: string) {
  return authoredChallengeByKey(challengeKey)?.steps.find((step) => step.stepKey === stepKey);
}

export function authoredOutcomeByKey(outcomeKey: string) {
  for (const challenge of ALL_AUTHORED_CHALLENGES) {
    const step = challenge.steps.find((step) => step.outcomeKey === outcomeKey);
    if (step) return { challenge, step };
  }
  return undefined;
}
