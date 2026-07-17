import type { MasteryFamily } from "../../../src/types/mastery";
import { buildCandidates, type MasteryCandidate } from "./activity_catalog";
import {
  MASTERY_MAX_DAILY_MISSIONS,
  MASTERY_POLICY_VERSION,
  SCORE_WEIGHTS,
  baseMissionCount,
  requiredFamilies,
} from "./policy";
import type { MasteryState } from "./state";

export type PlannedMission = MasteryCandidate & { selectionScore: number };

function hash(value: string) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function score(candidate: MasteryCandidate, seed: string) {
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

function select(candidates: PlannedMission[], count: number, required: MasteryFamily[], coachMissionCount: number) {
  const selected: PlannedMission[] = [];
  const used = new Set<string>();
  const familyCount = new Map<MasteryFamily, number>();
  const add = (candidate?: PlannedMission) => {
    if (!candidate || used.has(candidate.activityId)) return;
    if ((familyCount.get(candidate.family) ?? 0) >= 2) return;
    selected.push(candidate);
    used.add(candidate.activityId);
    familyCount.set(candidate.family, (familyCount.get(candidate.family) ?? 0) + 1);
  };

  const coachCandidates = candidates.filter((candidate) => candidate.availability === "coach_window").sort((a, b) => {
    const priority = (candidate: PlannedMission) => candidate.family === "production" || candidate.family === "repair" ? 1 : 0;
    return priority(b) - priority(a) || b.selectionScore - a.selectionScore;
  });
  for (const candidate of coachCandidates.slice(0, coachMissionCount)) add(candidate);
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

export function planDailyMissions(input: MasteryState, options?: {
  cycle?: 0 | 1;
  existingActivityIds?: string[];
  coachWindow?: boolean;
  coachMissionCount?: number;
}) {
  const cycle = options?.cycle ?? 0;
  const shape = baseMissionCount({
    rhythm: input.rhythm,
    battery: input.battery,
    daysSinceActivity: input.daysSinceActivity,
    previousDeepPulseCompleted: input.previousDeepPulseCompleted,
  });
  const requested = cycle === 0 ? shape.count : Math.min(3, MASTERY_MAX_DAILY_MISSIONS - (options?.existingActivityIds?.length ?? 0));
  const existing = new Set(options?.existingActivityIds ?? []);
  const seed = `${input.userId}:${input.language}:${input.localDate}:${cycle}:${MASTERY_POLICY_VERSION}`;
  const candidates = buildCandidates(input, { recovery: shape.recovery })
    .filter((candidate) => !existing.has(candidate.activityId))
    .filter((candidate) => options?.coachWindow !== false || candidate.availability === "anytime")
    .map((candidate) => ({ ...candidate, selectionScore: score(candidate, seed) }))
    .sort((a, b) => b.selectionScore - a.selectionScore);
  const required = cycle === 0 ? requiredFamilies({ rhythm: input.rhythm, recovery: shape.recovery }) : [];
  return {
    missions: select(candidates, Math.max(0, requested), required, options?.coachWindow === false ? 0 : options?.coachMissionCount ?? 0),
    recovery: shape.recovery,
    pulseConsolidation: shape.pulseConsolidation,
  };
}

export function replacementMission(input: MasteryState, current: PlannedMission, existingActivityIds: string[]) {
  const candidates = planDailyMissions(input, { cycle: 1, existingActivityIds }).missions;
  return candidates.find((candidate) => candidate.family === current.family)
    ?? candidates.find((candidate) => candidate.family !== current.family)
    ?? null;
}
