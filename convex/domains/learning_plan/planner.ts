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

export type PlannedActivity = ActivityCandidate & { selectionScore: number };

function hash(value: string) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function score(candidate: ActivityCandidate, seed: string) {
  const tie = (hash(`${seed}:${candidate.activityId}`) % 1000) / 1_000_000;
  return candidate.need * SCORE_WEIGHTS.need
    + candidate.urgency * SCORE_WEIGHTS.urgency
    + candidate.goalFit * SCORE_WEIGHTS.goalFit
    + candidate.levelFit * SCORE_WEIGHTS.levelFit
    + candidate.variety * SCORE_WEIGHTS.variety
    + candidate.continuity * SCORE_WEIGHTS.continuity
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

  const coachCandidates = candidates.filter((candidate) => candidate.availability === "coach_window").sort((a, b) => {
    const priority = (candidate: PlannedActivity) => candidate.family === "production" || candidate.family === "repair" ? 1 : 0;
    return priority(b) - priority(a) || b.selectionScore - a.selectionScore;
  });
  for (const candidate of coachCandidates.slice(0, coachActivityCount)) add(candidate);
  for (const family of required) {
    if (selected.length >= count) break;
    add(candidates.find((candidate) => candidate.family === family));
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
}) {
  const cycle = options?.cycle ?? 0;
  const learning = deriveLearningMeasures(input);
  const shape = baseActivityCount({
    trainingRhythm: input.trainingRhythm,
    learning,
    previousDeepPulseCompleted: input.previousDeepPulseCompleted,
  });
  const requested = cycle === 0 ? shape.count : Math.min(3, LEARNING_PLAN_MAX_PLANNED_ACTIVITIES - (options?.existingActivityIds?.length ?? 0));
  const existing = new Set(options?.existingActivityIds ?? []);
  const seed = `${input.userId}:${input.learningLanguage}:${input.localDate}:${cycle}:${LEARNING_PLAN_POLICY_VERSION}`;
  const candidates = buildCandidates(input, {
    recovery: shape.recovery,
    excludedActivityIds: options?.existingActivityIds,
  })
    .filter((candidate) => !existing.has(candidate.activityId))
    .filter((candidate) => options?.coachWindow !== false || candidate.availability === "anytime")
    .map((candidate) => ({ ...candidate, selectionScore: score(candidate, seed) }))
    .sort((a, b) => b.selectionScore - a.selectionScore);
  const required = cycle === 0 ? requiredFamilies({ trainingRhythm: input.trainingRhythm, recovery: shape.recovery }) : [];
  return {
    activities: select(candidates, Math.max(0, requested), required, options?.coachWindow === false ? 0 : options?.coachActivityCount ?? 0),
    recovery: shape.recovery,
    pulseConsolidation: shape.pulseConsolidation,
  };
}

export function replacementActivity(input: LearningPlanState, current: PlannedActivity, existingActivityIds: string[]) {
  const candidates = planDailyActivities(input, { cycle: 1, existingActivityIds }).activities;
  return candidates.find((candidate) => candidate.family === current.family)
    ?? candidates.find((candidate) => candidate.family !== current.family)
    ?? null;
}
