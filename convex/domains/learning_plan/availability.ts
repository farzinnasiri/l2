import type { Doc } from "../../_generated/dataModel";
import type { ActivityEvidenceLaunchKind } from "./activity_identity";

export function activityEvidenceAvailability(kind: ActivityEvidenceLaunchKind) {
  return kind === "catch_up"
    || kind === "practice"
    || kind === "reading"
    || kind === "capture"
    || kind === "exposure"
    ? "anytime" as const
    : "coach_window" as const;
}

export function learningActivityAvailability(
  activity: Pick<Doc<"masteryMissions">, "availability" | "launch">,
) {
  if (activity.availability) return activity.availability;
  return activityEvidenceAvailability(
    activity.launch.kind === "digest" ? "reading" : activity.launch.kind,
  );
}
