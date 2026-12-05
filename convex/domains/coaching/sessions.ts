import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireUserId } from "../identity/interface";
import type { L2Actor } from "../learning_profile/actor";
import { latestReadingForConversation } from "../reading/lab_session";

type ReadCtx = QueryCtx | MutationCtx;

function usesGeneralConversationTurns(mode: Doc<"coachSessions">["mode"]) {
  return mode === "general" || mode === "reading_lab" || mode === "scene_description";
}

export async function requireOwnedGeneralConversation(
  ctx: ReadCtx,
  generalConversationId: Id<"chatSessions">,
) {
  const userId = await requireUserId(ctx);
  const generalConversation = await ctx.db.get(generalConversationId);
  if (!generalConversation) throw new ConvexError("Coach session not found");
  const learningProfile = await ctx.db.get(generalConversation.learningProfileId);
  if (!learningProfile || learningProfile.userId !== userId) {
    throw new ConvexError("Coach session not found");
  }
  return { userId, learningProfile, generalConversation };
}

export async function l2GeneralConversation(ctx: ReadCtx, actor: L2Actor, generalConversationId: Id<"chatSessions">) {
  const generalConversation = await ctx.db.get(generalConversationId);
  if (!generalConversation || generalConversation.learningProfileId !== actor.learningProfileId) {
    throw new ConvexError("Coach session not found");
  }
  return generalConversation;
}

export async function requireOwnedCoachSession(
  ctx: ReadCtx,
  coachSessionId: Id<"coachSessions">,
) {
  const userId = await requireUserId(ctx);
  const coachSession = await ctx.db.get(coachSessionId);
  if (!coachSession) throw new ConvexError("Coach session not found");
  const learningProfile = await ctx.db.get(coachSession.learningProfileId);
  if (!learningProfile || learningProfile.userId !== userId) {
    throw new ConvexError("Coach session not found");
  }
  const generalConversation = coachSession.generalConversationId
    ? await ctx.db.get(coachSession.generalConversationId)
    : null;
  if (usesGeneralConversationTurns(coachSession.mode)
    && (!generalConversation || generalConversation.learningProfileId !== learningProfile._id)) {
    throw new ConvexError("General conversation not found");
  }
  return { userId, learningProfile, coachSession, generalConversation };
}

export async function createGeneralCoachSession(
  ctx: MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  conversationFocus?: Doc<"chatSessions">["conversationFocus"],
  origin: "chat" | "surface" = "chat",
) {
  const now = Date.now();
  const generalConversationId = await ctx.db.insert("chatSessions", {
    learningProfileId,
    conversationFocus,
    turnCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  const coachSessionId = await ctx.db.insert("coachSessions", {
    learningProfileId,
    mode: "general",
    origin,
    historyVisible: false,
    generalConversationId: generalConversationId,
    status: "active",
    turnCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  await ctx.db.patch(generalConversationId, { coachSessionId });
  return { coachSessionId, generalConversationId };
}

export async function createSpeakingCoachSession(
  ctx: MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    speakingSessionId: Id<"speakingSessions">;
    now: number;
  },
) {
  return await ctx.db.insert("coachSessions", {
    learningProfileId: input.learningProfileId,
    mode: "speaking",
    origin: "chat",
    historyVisible: false,
    speakingSessionId: input.speakingSessionId,
    status: "active",
    turnCount: 0,
    createdAt: input.now,
    updatedAt: input.now,
  });
}

export async function markSpeakingCoachSessionStarted(
  ctx: MutationCtx,
  coachSessionId: Id<"coachSessions"> | undefined,
  now: number,
) {
  if (!coachSessionId) return;
  await ctx.db.patch(coachSessionId, { historyVisible: true, updatedAt: now });
}

export async function completeSpeakingCoachSession(
  ctx: MutationCtx,
  input: {
    coachSessionId?: Id<"coachSessions">;
    historyVisible: boolean;
    now: number;
  },
) {
  if (!input.coachSessionId) return;
  await ctx.db.patch(input.coachSessionId, {
    historyVisible: input.historyVisible,
    status: "completed",
    completedAt: input.now,
    updatedAt: input.now,
  });
}

export function coachSessionView(
  coachSession: Doc<"coachSessions">,
  generalConversation?: Doc<"chatSessions"> | null,
  latestReading?: Doc<"readingLabPieces"> | null,
) {
  if (usesGeneralConversationTurns(coachSession.mode)
    && (!generalConversation || generalConversation._id !== coachSession.generalConversationId)) {
    return null;
  }
  return {
    id: coachSession._id,
    learningProfileId: coachSession.learningProfileId,
    mode: coachSession.mode,
    origin: coachSession.origin ?? "chat",
    status: coachSession.status ?? "active" as const,
    historyVisible: coachSession.historyVisible,
    // Conversation-capable modes share one message stream. Its counter is the
    // concurrency token; a mode-specific session counter cannot represent it.
    turnCount: usesGeneralConversationTurns(coachSession.mode)
      ? generalConversation!.turnCount
      : coachSession.turnCount,
    generalConversationId: coachSession.generalConversationId,
    readingLabSessionId: latestReading?._id,
    roleplaySessionId: coachSession.roleplaySessionId,
    guidedLearningSessionId: coachSession.guidedLearningSessionId,
    sceneDescriptionSessionId: coachSession.sceneDescriptionSessionId,
    speakingSessionId: coachSession.speakingSessionId,
    accessLeaseExpiresAt: coachSession.accessLeaseExpiresAt,
    createdAt: coachSession.createdAt,
    updatedAt: coachSession.updatedAt,
    completedAt: coachSession.completedAt,
  };
}

export async function loadCoachSessionView(
  ctx: ReadCtx,
  coachSession: Doc<"coachSessions">,
) {
  if (!coachSession.generalConversationId) return coachSessionView(coachSession, null, null);
  const [generalConversation, latestReading] = await Promise.all([
    ctx.db.get(coachSession.generalConversationId),
    latestReadingForConversation(ctx, coachSession.generalConversationId),
  ]);
  return coachSessionView(coachSession, generalConversation, latestReading);
}

export async function coachSessionForGeneralConversation(
  ctx: ReadCtx,
  generalConversationId: Id<"chatSessions">,
) {
  const generalConversation = await ctx.db.get(generalConversationId);
  if (!generalConversation) return null;
  if (generalConversation.coachSessionId) return await ctx.db.get(generalConversation.coachSessionId);
  return await ctx.db.query("coachSessions")
    .withIndex("by_generalConversationId_and_mode", (q) => q
      .eq("generalConversationId", generalConversationId)
      .eq("mode", "general"))
    .unique();
}
