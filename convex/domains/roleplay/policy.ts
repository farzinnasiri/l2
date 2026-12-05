import type { RoleplayStatus } from "../../../shared/roleplay/model";

const ROLEPLAY_TRANSITIONS: Record<RoleplayStatus, readonly RoleplayStatus[]> = {
  draft: ["ready", "failed"],
  ready: ["active", "failed"],
  active: ["completed"],
  completed: [],
  failed: [],
};

export function canTransitionRoleplay(from: RoleplayStatus, to: RoleplayStatus) {
  return ROLEPLAY_TRANSITIONS[from].includes(to);
}

export function calculateRoleplayReviewScore(criteria: Array<{ score: number }>) {
  if (criteria.length !== 3) throw new Error("A roleplay review requires exactly three criteria");
  const scores = criteria.map(({ score }) => {
    if (!Number.isFinite(score) || score < 0 || score > 10) throw new Error("Invalid roleplay criterion score");
    return score;
  });
  return Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10;
}
