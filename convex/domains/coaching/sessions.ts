import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireUserId } from "../identity/interface";

type ReadCtx = QueryCtx | MutationCtx;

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
  if (coachSession.mode === "general" && (!generalConversation || generalConversation.learningProfileId !== learningProfile._id)) {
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

export function coachSessionView(coachSession: Doc<"coachSessions">) {
  return {
    id: coachSession._id,
    learningProfileId: coachSession.learningProfileId,
    mode: coachSession.mode,
    origin: coachSession.origin ?? "chat",
    status: coachSession.status ?? "active" as const,
    historyVisible: coachSession.historyVisible,
    turnCount: coachSession.turnCount,
    generalConversationId: coachSession.generalConversationId,
    readingLabSessionId: coachSession.readingLabSessionId,
    roleplaySessionId: coachSession.roleplaySessionId,
    guidedLearningSessionId: coachSession.guidedLearningSessionId,
    appointmentId: coachSession.appointmentOccurrenceId,
    accessLeaseExpiresAt: coachSession.accessLeaseExpiresAt,
    createdAt: coachSession.createdAt,
    updatedAt: coachSession.updatedAt,
    completedAt: coachSession.completedAt,
  };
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
