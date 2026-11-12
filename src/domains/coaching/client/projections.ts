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

type RenderIdentity = { id: string; role: string; clientTurnId?: string; renderKey?: string };

/**
 * Carries each message's render key from the local list into the persisted
 * list, so an optimistic bubble keeps its React identity when the server copy
 * arrives. Matching is by persisted id first, then by the turn's client id and
 * role; the learner message and its first coach reply share that client id.
 */
export function withStableRenderKeys<T extends RenderIdentity>(
  prev: ReadonlyArray<RenderIdentity>,
  next: ReadonlyArray<T>,
): T[] {
  const byId = new Map<string, string>();
  const byTurn = new Map<string, string>();
  for (const message of prev) {
    if (!message.renderKey) continue;
    byId.set(message.id, message.renderKey);
    if (message.clientTurnId) byTurn.set(`${message.clientTurnId}:${message.role}`, message.renderKey);
  }
  const used = new Set<string>();
  return next.map((message) => {
    const candidate = byId.get(message.id)
      ?? (message.clientTurnId ? byTurn.get(`${message.clientTurnId}:${message.role}`) : undefined);
    const renderKey = candidate && !used.has(candidate) ? candidate : message.id;
    used.add(renderKey);
    return renderKey === message.renderKey ? message : { ...message, renderKey };
  });
}
