import type { Doc } from "../../../../convex/_generated/dataModel";
import type { CoachMessage, CoachSession } from "@/domains/coaching/model";

type CoachSessionView = {
  id: CoachSession["id"];
  learningProfileId: CoachSession["learningProfileId"];
  mode: CoachSession["mode"];
  status: CoachSession["status"];
  historyVisible: boolean;
  turnCount: number;
  generalConversationId?: CoachSession["generalConversationId"];
  readingLabSessionId?: CoachSession["readingLabSessionId"];
  roleplaySessionId?: CoachSession["roleplaySessionId"];
  guidedLearningSessionId?: CoachSession["guidedLearningSessionId"];
  sceneDescriptionSessionId?: CoachSession["sceneDescriptionSessionId"];
  speakingSessionId?: CoachSession["speakingSessionId"];
  appointmentId?: CoachSession["appointmentId"];
  accessLeaseExpiresAt?: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
};

export function coachSessionFromView(view: CoachSessionView): CoachSession {
  return {
    ...view,
    createdAt: new Date(view.createdAt),
    updatedAt: new Date(view.updatedAt),
    completedAt: view.completedAt === undefined ? undefined : new Date(view.completedAt),
  };
}

export function coachMessageFromDoc(doc: Doc<"chatMessages">): CoachMessage {
  return {
    id: doc._id,
    role: doc.role,
    content: doc.content,
    expression: doc.expression,
    createdAt: new Date(doc.createdAt),
  };
}
