import type { FunctionReturnType } from "convex/server";
import type { api } from "@backend/_generated/api";

export type LearningActivityLaunch = FunctionReturnType<typeof api.domains.learning_plan.interface.openActivity>;

export type CoachLearningActivityLaunch = Extract<
  LearningActivityLaunch,
  { kind: "reading_lab" | "roleplay" | "guided_learning" | "scene_description" | "speaking" }
>;

export type LearningActivityEntryDecision =
  | { kind: "wait"; resolvedActivityId: string | null }
  | { kind: "idle"; resolvedActivityId: null }
  | { kind: "handled"; resolvedActivityId: string }
  | { kind: "open"; resolvedActivityId: string };

export function learningActivityEntryDecision(input: {
  requestedActivityId: string | null;
  resolvedActivityId: string | null;
  loading: boolean;
}): LearningActivityEntryDecision {
  if (input.loading) {
    return { kind: "wait", resolvedActivityId: input.resolvedActivityId };
  }
  if (!input.requestedActivityId) {
    return { kind: "idle", resolvedActivityId: null };
  }
  if (input.requestedActivityId === input.resolvedActivityId) {
    return { kind: "handled", resolvedActivityId: input.resolvedActivityId };
  }
  return { kind: "open", resolvedActivityId: input.requestedActivityId };
}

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
