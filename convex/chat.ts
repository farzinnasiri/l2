import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { maybeUserId } from "./users";
import { requireCompletedLearningProfile } from "./learningProfiles";
import { conversationFocusRequestValidator, l2ExpressionValidator } from "./validators";
import { emitSuccess } from "./platform/observability/wide_events";
import { requireActiveCoachWindow } from "./domains/coach_access/access";
import { markCoachResultPersisted } from "./domains/coach_access/claims";
import { CONVERSATION_FOCUS_LIMITS } from "../src/domains/coaching/policy";
import {
  conversationFocusPreview,
  validateConversationFocus,
  withOpeningStatus,
} from "./domains/coaching/focus";
import {
  createGeneralCoachSession,
  requireOwnedGeneralConversation,
} from "./domains/coaching/sessions";
import { appendCoachTurn, getCoachTurnByClientId } from "./domains/coaching/turns";

const CHAT_LIMITS = {
  defaultMessageLimit: 60,
};

type ChatCtx = QueryCtx | MutationCtx;

async function requireOwnedChatSession(ctx: ChatCtx, sessionId: Id<"chatSessions">) {
  const owned = await requireOwnedGeneralConversation(ctx, sessionId);
  return { userId: owned.userId, session: owned.generalConversation };
}

export const getMostRecentSession = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await ctx.db
      .query("chatSessions")
      .withIndex("by_learningProfileId_and_updatedAt", (q) => q.eq("learningProfileId", learningProfile._id))
      .order("desc")
      .first();
  },
});

export const getSession = query({
  args: {
    sessionId: v.id("chatSessions"),
    learningProfileId: v.id("learningProfiles"),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile || learningProfile.userId !== userId) return null;
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.learningProfileId !== args.learningProfileId) return null;
    return session;
  },
});

export const listSessionHistory = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);

    const sessions = await ctx.db
      .query("coachSessions")
      .withIndex("by_learningProfileId_and_historyVisible_and_updatedAt", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("historyVisible", true),
      )
      .order("desc")
      .paginate(args.paginationOpts);

    return {
      ...sessions,
      page: await Promise.all(sessions.page.map(async (coachSession) => {
        const legacySession = coachSession.legacyChatSessionId
          ? await ctx.db.get(coachSession.legacyChatSessionId)
          : null;
        if (!legacySession || legacySession.learningProfileId !== learningProfile._id) return null;

        const reading = coachSession.readingLabSessionId
          ? await ctx.db.get(coachSession.readingLabSessionId)
          : null;
        const roleplay = coachSession.roleplaySessionId
          ? await ctx.db.get(coachSession.roleplaySessionId)
          : null;
        const guidedLearning = coachSession.guidedLearningSessionId
          ? await ctx.db.get(coachSession.guidedLearningSessionId)
          : null;
        return {
          coachSessionId: coachSession._id,
          mode: coachSession.mode,
          activityAt: coachSession.updatedAt,
          session: legacySession,
          conversationFocusPreview: await conversationFocusPreview(ctx, legacySession),
          readingLabSession: reading ? {
            _id: reading._id,
            title: reading.title,
            topic: reading.topic,
            format: reading.request.format,
            estimatedReadTime: reading.estimatedReadTime,
            createdAt: reading.createdAt,
          } : null,
          roleplaySession: roleplay ? {
            _id: roleplay._id,
            title: roleplay.scenario?.title,
            setting: roleplay.scenario?.setting,
            createdAt: roleplay.createdAt,
          } : null,
          guidedLearningSession: guidedLearning ? {
            _id: guidedLearning._id,
            targetLabel: guidedLearning.request.target.label,
            targetOutcome: guidedLearning.request.target.outcome,
            difficulty: guidedLearning.request.difficulty,
            status: guidedLearning.status,
            createdAt: guidedLearning.createdAt,
          } : null,
        };
      })).then((items) => items.filter((item) => item !== null)),
    };
  },
});

export const createSession = mutation({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const { generalConversationId } = await createGeneralCoachSession(ctx, learningProfile._id);
    await emitSuccess(ctx, "chat_session_create", String(userId), {
      "chat.session_id": String(generalConversationId),
    });
    return await ctx.db.get(generalConversationId);
  },
});

export const createFocusedSession = mutation({
  args: { learningProfileId: v.id("learningProfiles"), focus: conversationFocusRequestValidator },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    await requireActiveCoachWindow(ctx, userId, learningProfile._id);
    const focus = await validateConversationFocus(ctx, learningProfile, args.focus, "pending");
    const { generalConversationId } = await createGeneralCoachSession(ctx, learningProfile._id, focus);
    await emitSuccess(ctx, "chat_focus_attach", String(userId), {
      "chat.session_id": String(generalConversationId),
      "focus.kind": focus.kind,
      "focus.source": focus.source,
      "focus.language": focus.language,
      "focus.item_count": focus.kind === "terms" ? focus.termIds.length : 1,
      "focus.has_passage": focus.kind === "reading" && Boolean(focus.selectedText),
    });
    return await ctx.db.get(generalConversationId);
  },
});

export const setConversationFocus = mutation({
  args: { sessionId: v.id("chatSessions"), focus: conversationFocusRequestValidator },
  handler: async (ctx, args) => {
    const { userId, session } = await requireOwnedChatSession(ctx, args.sessionId);
    const learningProfile = await ctx.db.get(session.learningProfileId);
    if (!learningProfile || learningProfile.userId !== userId) throw new ConvexError("Learning profile not found");
    await requireActiveCoachWindow(ctx, userId, learningProfile._id);
    const focus = await validateConversationFocus(ctx, learningProfile, args.focus, "not_requested");
    await ctx.db.patch(session._id, { conversationFocus: focus, updatedAt: Date.now() });
    await emitSuccess(ctx, "chat_focus_attach", String(userId), {
      "chat.session_id": String(session._id),
      "focus.kind": focus.kind,
      "focus.source": focus.source,
      "focus.language": focus.language,
      "focus.item_count": focus.kind === "terms" ? focus.termIds.length : 1,
      "focus.has_passage": focus.kind === "reading" && Boolean(focus.selectedText),
      "focus.replaced": session.conversationFocus?.status === "active",
    });
    return await conversationFocusPreview(ctx, { ...session, conversationFocus: focus });
  },
});

export const removeConversationFocus = mutation({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const { userId, session } = await requireOwnedChatSession(ctx, args.sessionId);
    if (!session.conversationFocus) return null;
    const focus = { ...session.conversationFocus, status: "removed" as const, removedAt: Date.now() };
    await ctx.db.patch(session._id, { conversationFocus: focus, updatedAt: Date.now() });
    await emitSuccess(ctx, "chat_focus_remove", String(userId), {
      "chat.session_id": String(session._id),
      "focus.kind": focus.kind,
      "focus.source": focus.source,
    });
    return await conversationFocusPreview(ctx, { ...session, conversationFocus: focus });
  },
});

export const getConversationFocus = query({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const session = await ctx.db.get(args.sessionId);
    if (!session) return null;
    const learningProfile = await ctx.db.get(session.learningProfileId);
    if (!learningProfile || learningProfile.userId !== userId) return null;
    return await conversationFocusPreview(ctx, session);
  },
});

export const getSessionLearningProfile = internalQuery({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedChatSession(ctx, args.sessionId);
    const learningProfile = await ctx.db.get(session.learningProfileId);
    if (!learningProfile) throw new ConvexError("Learning profile not found");
    return learningProfile;
  },
});

export const resolveConversationFocus = internalQuery({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedChatSession(ctx, args.sessionId);
    const focus = session.conversationFocus;
    if (!focus || focus.status !== "active") return null;
    const messages = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", args.sessionId))
      .order("desc")
      .take(CHAT_LIMITS.defaultMessageLimit);
    const focusedTurnCount = messages.filter((message) => message.role === "user" && message.createdAt >= focus.attachedAt).length;
    if (focus.kind === "terms") {
      const terms = (await Promise.all(focus.termIds.map((id) => ctx.db.get(id))))
        .filter((term): term is Doc<"terms"> => Boolean(term && term.learningProfileId === session.learningProfileId && !term.isArchived));
      return { ...focus, terms, available: terms.length > 0, missingCount: focus.termIds.length - terms.length, focusedTurnCount };
    }
    const reading = await ctx.db.get(focus.readingId);
    return { ...focus, reading: reading && reading.learningProfileId === session.learningProfileId ? reading : null, available: Boolean(reading && reading.learningProfileId === session.learningProfileId), focusedTurnCount };
  },
});

export const appendFocusedOpening = internalMutation({
  args: {
    sessionId: v.id("chatSessions"),
    expectedAttachedAt: v.number(),
    expectedOpeningClaimedAt: v.optional(v.number()),
    content: v.string(),
    expression: v.optional(l2ExpressionValidator),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedChatSession(ctx, args.sessionId);
    const focus = session.conversationFocus;
    if (!focus || focus.attachedAt !== args.expectedAttachedAt) throw new ConvexError("FOCUS_CHANGED");
    if (args.expectedOpeningClaimedAt !== undefined && focus.openingClaimedAt !== args.expectedOpeningClaimedAt) throw new ConvexError("FOCUS_CHANGED");
    const existing = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", args.sessionId))
      .first();
    if (focus.openingStatus === "complete") {
      await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
        learningProfileId: session.learningProfileId,
        capabilities: ["conversation_focus"],
        accessKey: `focus:${session._id}:${args.expectedAttachedAt}`,
      });
      return existing;
    }
    if (existing) {
      await ctx.db.patch(session._id, { conversationFocus: withOpeningStatus(focus, "not_requested") });
      await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
        learningProfileId: session.learningProfileId,
        capabilities: ["conversation_focus"],
        accessKey: `focus:${session._id}:${args.expectedAttachedAt}`,
      });
      return existing;
    }
    const now = Date.now();
    const messageId = await ctx.db.insert("chatMessages", {
      sessionId: session._id,
      role: "assistant",
      content: args.content,
      expression: args.expression,
      sequence: 0,
      createdAt: now,
    });
    await ctx.db.patch(session._id, { conversationFocus: withOpeningStatus(focus, "complete"), updatedAt: now });
    if (session.coachSessionId) await ctx.db.patch(session.coachSessionId, { historyVisible: true, updatedAt: now });
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["conversation_focus"],
      accessKey: `focus:${session._id}:${args.expectedAttachedAt}`,
    });
    return await ctx.db.get(messageId);
  },
});

export const setFocusedOpeningFailed = internalMutation({
  args: { sessionId: v.id("chatSessions"), expectedAttachedAt: v.number(), expectedOpeningClaimedAt: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedChatSession(ctx, args.sessionId);
    const focus = session.conversationFocus;
    if (!focus || focus.attachedAt !== args.expectedAttachedAt || focus.openingStatus === "complete") return null;
    if (args.expectedOpeningClaimedAt !== undefined && focus.openingClaimedAt !== args.expectedOpeningClaimedAt) return null;
    await ctx.db.patch(session._id, { conversationFocus: withOpeningStatus(focus, "failed") });
    return null;
  },
});

export const claimFocusedOpening = internalMutation({
  args: { sessionId: v.id("chatSessions"), expectedAttachedAt: v.number() },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedChatSession(ctx, args.sessionId);
    const focus = session.conversationFocus;
    if (!focus || focus.attachedAt !== args.expectedAttachedAt || (focus.openingStatus !== "pending" && focus.openingStatus !== "failed")) return null;
    if (focus.openingClaimedAt && Date.now() - focus.openingClaimedAt < CONVERSATION_FOCUS_LIMITS.openingClaimLeaseMs) return null;
    const message = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", args.sessionId))
      .first();
    if (message) {
      await ctx.db.patch(session._id, { conversationFocus: withOpeningStatus(focus, "not_requested") });
      return null;
    }
    const claimedAt = Date.now();
    await ctx.db.patch(session._id, {
      conversationFocus: { ...focus, openingStatus: "pending", openingClaimedAt: claimedAt },
    });
    return claimedAt;
  },
});

export const dismissFocusedOpening = mutation({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedChatSession(ctx, args.sessionId);
    const focus = session.conversationFocus;
    if (!focus || focus.openingStatus === "complete") return null;
    await ctx.db.patch(session._id, { conversationFocus: withOpeningStatus(focus, "not_requested") });
    return null;
  },
});

export const listMessages = query({
  args: {
    sessionId: v.id("chatSessions"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return [];
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new ConvexError("Session not found");
    const learningProfile = await ctx.db.get(session.learningProfileId);
    if (!learningProfile || learningProfile.userId !== userId) throw new ConvexError("Session not found");
    const limit = Math.min(args.limit ?? CHAT_LIMITS.defaultMessageLimit, CHAT_LIMITS.defaultMessageLimit);
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", args.sessionId))
      .order("desc")
      .take(limit);
    return messages.reverse();
  },
});

export const getTurnByClientId = internalQuery({
  args: { sessionId: v.id("chatSessions"), clientTurnId: v.string() },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedChatSession(ctx, args.sessionId);
    return await getCoachTurnByClientId(ctx, session, args.clientTurnId);
  },
});

export const appendTurn = internalMutation({
  args: {
    sessionId: v.id("chatSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    userContent: v.string(),
    assistantContent: v.string(),
    assistantExpression: v.optional(l2ExpressionValidator),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedChatSession(ctx, args.sessionId);
    return await appendCoachTurn(ctx, session, {
      clientTurnId: args.clientTurnId,
      expectedTurnCount: args.expectedTurnCount,
      learnerContent: args.userContent,
      coachContent: args.assistantContent,
      coachExpression: args.assistantExpression,
      accessClaimId: args.coachAccessClaimId,
    });
  },
});
