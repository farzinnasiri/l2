import type { Doc } from "../../_generated/dataModel";
import type { ActivityFamily } from "../../../src/domains/learning-plan/model";

export const EVERYDAY_1000_ACTIVITY_ID = "everyday_1000_daily";

export type ActivityEvidenceLaunchKind =
  | "catch_up"
  | "challenge_exam"
  | "practice"
  | "reading"
  | "reading_lab"
  | "roleplay"
  | "guided_learning"
  | "scene_description"
  | "capture"
  | "exposure"
  | "speaking";

export type ActivityEvidenceSourceKind =
  | "catch_up_session"
  | "practice_session"
  | "reading"
  | "reading_lab_session"
  | "roleplay_session"
  | "guided_learning_session"
  | "scene_description_session"
  | "term"
  | "exposure_entry"
  | "speaking_session"
  | "life_session";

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
    case "catch_up": return "Catch up with L2";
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
  }
}
