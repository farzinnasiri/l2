import type { FunctionReturnType } from "convex/server";
import type { api } from "@backend/_generated/api";

export type LearningActivityLaunch = FunctionReturnType<typeof api.domains.learning_plan.interface.openActivity>;

export type CoachLearningActivityLaunch = Extract<
  LearningActivityLaunch,
  { kind: "reading_lab" | "roleplay" | "guided_learning" | "scene_description" | "speaking" }
>;

export function resolveCoachLearningActivityEntry(
  launch: LearningActivityLaunch,
): CoachLearningActivityLaunch | null {
  if (
    launch.kind !== "reading_lab"
    && launch.kind !== "roleplay"
    && launch.kind !== "guided_learning"
    && launch.kind !== "scene_description"
    && launch.kind !== "speaking"
  ) {
    return null;
  }

  return launch;
}
