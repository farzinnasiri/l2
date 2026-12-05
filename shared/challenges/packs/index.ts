import { isRoleplayStep, type AuthoredChallenge } from "../model";
import { ITALIAN_BAR_RESTAURANT } from "./italian_bar_restaurant";
import { ITALIAN_ERRANDS } from "./italian_errands";
import { ITALIAN_EVERYDAY_STATES } from "./italian_everyday_states";
import { ITALIAN_GETTING_AROUND } from "./italian_getting_around";
import { ITALIAN_MAKING_FRIENDS } from "./italian_making_friends";
import { ITALIAN_YOUR_DAY } from "./italian_your_day";
import { ITALIAN_GRAMMAR_BASICS, ITALIAN_GRAMMAR_EVERYDAY, ITALIAN_OPINIONS, ITALIAN_PAST_TENSE } from "./italian_grammar";
import { ITALIAN_EVERYDAY_VERBS, ITALIAN_NEWS_WEEK, ITALIAN_SCENE_WEEK, ITALIAN_SPEAK_DAILY } from "./italian_practice_challenges";

/** In list order: the easiest way back in first, then each category from its easiest. */
export const ALL_AUTHORED_CHALLENGES: readonly AuthoredChallenge[] = [
  ITALIAN_YOUR_DAY,
  ITALIAN_BAR_RESTAURANT,
  ITALIAN_EVERYDAY_STATES,
  ITALIAN_GETTING_AROUND,
  ITALIAN_MAKING_FRIENDS,
  ITALIAN_ERRANDS,
  ITALIAN_GRAMMAR_BASICS,
  ITALIAN_GRAMMAR_EVERYDAY,
  ITALIAN_PAST_TENSE,
  ITALIAN_OPINIONS,
  ITALIAN_SCENE_WEEK,
  ITALIAN_SPEAK_DAILY,
  ITALIAN_EVERYDAY_VERBS,
  ITALIAN_NEWS_WEEK,
];

export function authoredChallengesForLanguage(language: string) {
  return ALL_AUTHORED_CHALLENGES.filter((challenge) => challenge.language === language);
}

export function authoredChallengeByKey(challengeKey: string, edition?: number) {
  const editions = ALL_AUTHORED_CHALLENGES.filter((challenge) => challenge.challengeKey === challengeKey);
  if (edition !== undefined) return editions.find((challenge) => challenge.edition === edition);
  return editions.reduce<AuthoredChallenge | undefined>((latest, challenge) =>
    !latest || challenge.edition > latest.edition ? challenge : latest, undefined);
}

export function authoredChallengeStep(challengeKey: string, stepKey: string) {
  return authoredChallengeByKey(challengeKey)?.steps.find((step) => step.stepKey === stepKey);
}

export function authoredOutcomeByKey(outcomeKey: string) {
  for (const challenge of ALL_AUTHORED_CHALLENGES) {
    const step = challenge.steps.filter(isRoleplayStep).find((step) => step.outcomeKey === outcomeKey);
    if (step) return { challenge, step };
  }
  return undefined;
}
