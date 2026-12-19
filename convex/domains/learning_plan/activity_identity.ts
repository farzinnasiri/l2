import type { Infer } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { activityEvidenceLaunchKindValidator, activityEvidenceSourceKindValidator } from "../../schemaValidators";
import type { ActivityFamily } from "./model";

export const EVERYDAY_1000_ACTIVITY_ID = "everyday_1000_daily";

export type ActivityEvidenceLaunchKind = Infer<typeof activityEvidenceLaunchKindValidator>;
export type ActivityEvidenceSourceKind = Infer<typeof activityEvidenceSourceKindValidator>;

export function evidenceLaunchKind(
  launch: Doc<"masteryMissions">["launch"],
): ActivityEvidenceLaunchKind {
  return launch.kind === "digest" ? "reading" : launch.kind;
}

export function learningActivityKey(
  family: ActivityFamily,
  launchKind: Doc<"activityEvidence">["launchKind"],
) {
  return `${family}:${launchKind}`;
}

export function learningActivityLabel(kind: Doc<"activityEvidence">["launchKind"]) {
  switch (kind) {
    case "challenge_exam": return "Exam with L2";
    case "practice": return "Practice";
    case "reading": return "Reading";
    case "reading_lab": return "Reading Lab";
    case "roleplay": return "Roleplay";
    case "guided_learning": return "Learn with L2";
    case "scene_description": return "Scene Description";
    case "capture": return "Term capture";
    case "exposure": return "Italian in your day";
    case "speaking": return "Speak with L2";
    case "life": return "L2 Life";
    case "zone": return "In the Zone";
  }
}
