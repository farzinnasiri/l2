import type { Doc } from "../../../../convex/_generated/dataModel";
import type { CoachMessage, CoachMessageImage, CoachSession } from "@/domains/coaching/model";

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

type CoachMessageView = Doc<"chatMessages"> & { images?: CoachMessageImage[] };

export function coachMessageFromDoc(doc: CoachMessageView): CoachMessage {
  return {
    id: doc._id,
    role: doc.role,
    content: doc.content,
    images: doc.images,
    expression: doc.expression,
    ui: doc.ui,
    suggestions: doc.suggestions,
    clientTurnId: doc.clientTurnId,
    createdAt: new Date(doc.createdAt),
  };
}

export function shouldKeepLocalCoachMessages(
  prev: ReadonlyArray<{ id: string; isLoading?: boolean; clientTurnId?: string }>,
  incoming: ReadonlyArray<{ id: string; clientTurnId?: string }>,
  isDifferentSession: boolean,
) {
  const hasInFlightOptimisticReply = prev.some(
    (message) => message.id.startsWith("temp-") && message.isLoading,
  );
  if (hasInFlightOptimisticReply) {
    const pendingTurn = prev.find((message) => message.id.startsWith("temp-user-"));
    // Match the turn, not the list length: the server returns a rolling window.
    return !pendingTurn?.clientTurnId || !incoming.some(
      (message) => message.clientTurnId === pendingTurn.clientTurnId,
    );
  }
  const latestLocal = prev.at(-1);
  return !isDifferentSession && Boolean(latestLocal)
    && !incoming.some((message) => message.id === latestLocal!.id);
}
