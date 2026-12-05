import { COMMUNICATION_FAMILIES } from "../../../../shared/guided-learning/communication_catalog";
import { normalizeTermLabel } from "../../../../shared/vocabulary/labels";
import { isFinalStep, isRoleplayStep, type AuthoredChallenge } from "./model";
import { lockInPartMinutes, lockInStepParts, orderedChallengeSteps } from "./lock_in";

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
  const last = steps.at(-1);
  if (steps.filter(isFinalStep).length !== 1 || !last || !isFinalStep(last)) problems.push("needs one final test, last");
  // Prep steps are judged only by the exam; roleplay steps only by roleplays.
  const prepChallenge = steps.some((step) => step.kind === "prep" || step.kind === "exam");
  if (prepChallenge && (steps.some(isRoleplayStep) || last?.kind !== "exam")) problems.push("prep steps end in an exam and don't mix with roleplays");
  if (normalizeTermLabel(challenge.libraryLabel) !== challenge.libraryLabel
    || challenge.libraryLabel.length > CHALLENGE_LIMITS.libraryLabel) problems.push("invalid library label");
  if (steps.flatMap((step) => step.phrases).length > CHALLENGE_LIMITS.maxPhrases) problems.push("too many phrases");
  if (new Set(steps.map((step) => step.stepKey)).size !== steps.length) problems.push("duplicate step keys");
  // The promised minutes are what a full day's block actually adds up to.
  const fullDay = Math.max(0, ...steps.filter((step) => !isFinalStep(step)).map((step) =>
    lockInStepParts(step, { lightDay: false }).reduce((total, part) => total + lockInPartMinutes(step, part), 0)));
  if (fullDay !== challenge.dailyMinutes) problems.push(`dailyMinutes should be ${fullDay}`);
  for (const step of steps) {
    if (!step.title.trim()) problems.push(`${step.stepKey}: missing title`);
    if (isRoleplayStep(step)) {
      if (!step.roleplaySeed.situation.trim()) problems.push(`${step.stepKey}: missing situation`);
      if (!step.roleplaySeed.briefGoals.length) problems.push(`${step.stepKey}: no goals`);
      if (!step.finalTest && !step.phrases.length) problems.push(`${step.stepKey}: no phrases`);
    } else if (step.kind === "prep") {
      if (!step.session && !step.phrases.length) problems.push(`${step.stepKey}: nothing to do`);
    } else if (!step.exam.checks.length || !step.exam.opening.trim() || step.phrases.length) {
      problems.push(`${step.stepKey}: an exam needs checks and an opening, and no phrases`);
    }
    if (step.phrases.length > CHALLENGE_LIMITS.maxPhrasesPerStep) problems.push(`${step.stepKey}: too many phrases`);
    if (step.learn && !learnTargetExists(step.learn)) problems.push(`${step.stepKey}: unknown lesson`);
  }
  return problems;
}
