import type { ActivityFamily } from "../../../src/domains/learning-plan/model";
import { buildCandidates, type ActivityCandidate } from "./activity_catalog";
import {
  LEARNING_PLAN_MAX_PLANNED_ACTIVITIES,
  LEARNING_PLAN_POLICY_VERSION,
  SCORE_WEIGHTS,
  baseActivityCount,
  requiredFamilies,
} from "./policy";
import type { LearningPlanState } from "./state";
import { deriveLearningMeasures } from "../learner_state/snapshot";

export type PlannedActivity = ActivityCandidate & {
  selectionScore: number;
  slotKind?: "capability" | "supplemental";
};

function hash(value: string) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function score(candidate: ActivityCandidate, seed: string, explorationActivityId?: string) {
  const tie = (hash(`${seed}:${candidate.activityId}`) % 1000) / 1_000_000;
  return candidate.need * SCORE_WEIGHTS.need
    + candidate.urgency * SCORE_WEIGHTS.urgency
    + candidate.contextFit * SCORE_WEIGHTS.contextFit
    + candidate.levelFit * SCORE_WEIGHTS.levelFit
    + candidate.variety * SCORE_WEIGHTS.variety
    + candidate.continuity * SCORE_WEIGHTS.continuity
    + candidate.preferenceFit * SCORE_WEIGHTS.preferenceFit
    + candidate.coverageDebt * SCORE_WEIGHTS.coverageDebt
    + (candidate.activityId === explorationActivityId ? SCORE_WEIGHTS.exploration : 0)
    - (candidate.variety === 0 ? SCORE_WEIGHTS.repetitionPenalty : 0)
    + tie;
}

function select(candidates: PlannedActivity[], count: number, required: ActivityFamily[], coachActivityCount: number) {
  const selected: PlannedActivity[] = [];
  const used = new Set<string>();
  const familyCount = new Map<ActivityFamily, number>();
  const add = (candidate?: PlannedActivity) => {
    if (!candidate || used.has(candidate.activityId)) return;
    if ((familyCount.get(candidate.family) ?? 0) >= 2) return;
    selected.push(candidate);
    used.add(candidate.activityId);
    familyCount.set(candidate.family, (familyCount.get(candidate.family) ?? 0) + 1);
  };

  for (const family of required) {
    if (selected.length >= count) break;
    add(candidates.find((candidate) => candidate.family === family));
  }

  const coachCandidates = candidates.filter((candidate) => candidate.availability === "coach_window").sort((a, b) => {
    const priority = (candidate: PlannedActivity) => candidate.family === "production" || candidate.family === "repair" ? 1 : 0;
    return priority(b) - priority(a) || b.selectionScore - a.selectionScore;
  });
  for (const candidate of coachCandidates) {
    if (selected.length >= count) break;
    const selectedCoachCount = selected.filter((item) => item.availability === "coach_window").length;
    if (selectedCoachCount >= coachActivityCount) break;
    add(candidate);
  }
  for (const candidate of candidates) {
    if (selected.length >= count) break;
    add(candidate);
  }
  return selected;
}

export function planDailyActivities(input: LearningPlanState, options?: {
  cycle?: 0 | 1;
  existingActivityIds?: string[];
  coachWindow?: boolean;
  coachActivityCount?: number;
  replacementFamily?: ActivityFamily;
}) {
  const cycle = options?.cycle ?? 0;
  const learning = deriveLearningMeasures(input);
  const repairCoverageDue = (
    input.learningFocuses.length > 0
    || input.guidedLearningRecommendation?.retry === true
  )
    && (input.recentFamilyCompletions?.repair ?? 0) === 0;
  const shape = baseActivityCount({
    trainingRhythm: input.trainingRhythm,
    learning,
    previousDeepPulseCompleted: input.previousDeepPulseCompleted,
    activeDaysLast14: input.activeDaysLast14,
    averageCreditsPerActiveDay: input.averageCreditsPerActiveDay,
    fixedCommitmentCount: input.fixedCommitmentFamilies?.length,
    repairCoverageDue,
  });
  const requested = options?.replacementFamily
    ? 1
    : cycle === 0
      ? shape.count
      : Math.min(3, LEARNING_PLAN_MAX_PLANNED_ACTIVITIES - (options?.existingActivityIds?.length ?? 0));
  const existing = new Set(options?.existingActivityIds ?? []);
  const seed = `${input.userId}:${input.learningLanguage}:${input.localDate}:${cycle}:${LEARNING_PLAN_POLICY_VERSION}`;
  const rawCandidates = buildCandidates(input, {
    recovery: shape.recovery,
    excludedActivityIds: options?.existingActivityIds,
  })
    .filter((candidate) => !existing.has(candidate.activityId))
    .filter((candidate) => !options?.replacementFamily || candidate.family === options.replacementFamily)
    .filter((candidate) => options?.coachWindow !== false || candidate.availability === "anytime");
  const explorationActivityId = shape.recovery
    ? undefined
    : [...rawCandidates]
      .filter((candidate) => candidate.preferenceUncertainty >= 0.35)
      .sort((left, right) =>
        right.preferenceUncertainty - left.preferenceUncertainty
        || (hash(`${seed}:${left.activityId}:explore`) - hash(`${seed}:${right.activityId}:explore`)),
      )[0]?.activityId;
  const candidates = rawCandidates
    .map((candidate) => ({
      ...candidate,
      selectionScore: score(candidate, seed, explorationActivityId),
    }))
    .sort((a, b) => b.selectionScore - a.selectionScore);
  const required = cycle === 0 ? requiredFamilies({
    recovery: shape.recovery,
    fixedCommitmentFamilies: input.fixedCommitmentFamilies,
    recentFamilyCompletions: input.recentFamilyCompletions,
    repairCoverageDue,
  }) : [];
  const activities = select(
    candidates,
    Math.max(0, requested),
    required,
    options?.coachWindow === false ? 0 : options?.coachActivityCount ?? 0,
  ).map((activity) => ({
    ...activity,
    slotKind: cycle === 0 ? "capability" as const : "supplemental" as const,
  }));
  return {
    activities,
    recovery: shape.recovery,
    pulseConsolidation: shape.pulseConsolidation,
    requiredFamilies: required,
    explorationActivityId,
  };
}
