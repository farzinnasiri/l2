import type { LearningActivityLaunch } from "@/domains/learning-plan/model";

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
