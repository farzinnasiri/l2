import { COMMUNICATION_FAMILIES } from "../guided-learning/communication-catalog";
import { normalizeTermLabel } from "../vocabulary/labels";
import type { AuthoredChallenge } from "./model";
import { lockInPartMinutes, lockInStepParts, orderedChallengeSteps } from "./lock-in";

/** Limits every Challenge keeps, authored or made with L2. */
export const CHALLENGE_LIMITS = {
  minDays: 3,
  maxDays: 21,
  maxSteps: 8,
  maxPhrasesPerStep: 10,
  maxPhrases: 32,
  libraryLabel: 24,
} as const;

export function learnTargetExists(learn: { familyId: string; targetId: string }) {
  return COMMUNICATION_FAMILIES.some((family) =>
    family.id === learn.familyId && family.targets.some((target) => target.id === learn.targetId));
}

/** What's wrong with a Challenge, in plain words. Empty when it's usable. */
export function challengeProblems(challenge: AuthoredChallenge): string[] {
  const problems: string[] = [];
  const steps = orderedChallengeSteps(challenge);
  if (!challenge.title.trim()) problems.push("missing title");
  if (!challenge.outcome.trim()) problems.push("missing outcome");
  if (challenge.days < CHALLENGE_LIMITS.minDays || challenge.days > CHALLENGE_LIMITS.maxDays) problems.push("days out of range");
  if (steps.length < 2 || steps.length > CHALLENGE_LIMITS.maxSteps) problems.push("step count out of range");
  if (challenge.days < steps.length) problems.push("more steps than days");
  if (steps.filter((step) => step.finalTest).length !== 1 || !steps.at(-1)?.finalTest) problems.push("needs one final test, last");
  if (normalizeTermLabel(challenge.libraryLabel) !== challenge.libraryLabel
    || challenge.libraryLabel.length > CHALLENGE_LIMITS.libraryLabel) problems.push("invalid library label");
  if (steps.flatMap((step) => step.phrases).length > CHALLENGE_LIMITS.maxPhrases) problems.push("too many phrases");
  if (new Set(steps.map((step) => step.stepKey)).size !== steps.length) problems.push("duplicate step keys");
  // The promised minutes are what a full day's block actually adds up to.
  const fullDay = Math.max(0, ...steps.filter((step) => !step.finalTest).map((step) =>
    lockInStepParts(step, { lightDay: false }).reduce((total, part) => total + lockInPartMinutes(step, part), 0)));
  if (fullDay !== challenge.dailyMinutes) problems.push(`dailyMinutes should be ${fullDay}`);
  for (const step of steps) {
    if (!step.title.trim() || !step.roleplaySeed.situation.trim()) problems.push(`${step.stepKey}: missing title or situation`);
    if (!step.roleplaySeed.briefGoals.length) problems.push(`${step.stepKey}: no goals`);
    if (step.phrases.length > CHALLENGE_LIMITS.maxPhrasesPerStep) problems.push(`${step.stepKey}: too many phrases`);
    if (!step.finalTest && !step.phrases.length) problems.push(`${step.stepKey}: no phrases`);
    if (step.learn && !learnTargetExists(step.learn)) problems.push(`${step.stepKey}: unknown lesson`);
  }
  return problems;
}
