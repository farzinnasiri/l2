import type { RoleplayLaunchSpec } from "../../../src/domains/roleplay/model";
import { planRoleplaySituation } from "../../../src/domains/roleplay/surprise-situations";

export type PlannedRoleplayLaunch = {
  activityId: string;
  title: string;
  detail: string;
  launch: RoleplayLaunchSpec;
};

export function buildPlannedRoleplayLaunch(input: {
  seed: string;
  interestAreaIds: readonly string[];
  excludedActivityIds: readonly string[];
  difficulty: RoleplayLaunchSpec["difficulty"];
  pressure: RoleplayLaunchSpec["pressure"];
  castMode: RoleplayLaunchSpec["castMode"];
}): PlannedRoleplayLaunch {
  const plannedSituation = planRoleplaySituation({
    seed: input.seed,
    interestAreaIds: input.interestAreaIds,
    excludedKeys: input.excludedActivityIds
      .filter((activityId) => activityId.startsWith("roleplay_"))
      .map((activityId) => activityId.slice("roleplay_".length)),
  });

  return {
    activityId: `roleplay_${plannedSituation.key}`,
    title: plannedSituation.title,
    detail: plannedSituation.detail,
    launch: {
      situation: plannedSituation.situation,
      difficulty: input.difficulty,
      pressure: input.pressure,
      castMode: input.castMode,
    },
  };
}
