import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";
import { l2ExpressionValidator } from "../../schemaValidators";
import { markCoachResultPersisted } from "../coach_access/claims";
import { CONVERSATION_FOCUS_LIMITS } from "../../../shared/coaching/policy";
import {
  withOpeningStatus,
} from "./focus";
import {
  requireOwnedGeneralConversation,
} from "./sessions";
import { appendCoachTurn, getCoachTurnByClientId } from "./turns";
import { planChangePlainText } from "../learning_plan/plan_changes";

const GENERAL_CONVERSATION_LIMITS = {
  defaultMessageLimit: 60,
};

type GeneralConversationCtx = QueryCtx | MutationCtx;

async function requireOwnedConversation(ctx: GeneralConversationCtx, generalConversationId: Id<"chatSessions">) {
  const owned = await requireOwnedGeneralConversation(ctx, generalConversationId);
  return { userId: owned.userId, conversation: owned.generalConversation };
}

const getLearningProfile = internalQuery({
  args: { generalConversationId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const { conversation } = await requireOwnedConversation(ctx, args.generalConversationId);
    const learningProfile = await ctx.db.get(conversation.learningProfileId);
    if (!learningProfile) throw new ConvexError("Learning profile not found");
    return learningProfile;
  },
});

const resolveConversationFocus = internalQuery({
  args: { generalConversationId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const { conversation } = await requireOwnedConversation(ctx, args.generalConversationId);
    const focus = conversation.conversationFocus;
    if (!focus || focus.status !== "active") return null;
    const messages = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", args.generalConversationId))
      .order("desc")
      .take(GENERAL_CONVERSATION_LIMITS.defaultMessageLimit);
    const focusedTurnCount = messages.filter((message) => message.role === "user" && message.createdAt >= focus.attachedAt).length;
    if (focus.kind === "terms") {
      const terms = (await Promise.all(focus.termIds.map((id) => ctx.db.get(id))))
        .filter((term): term is Doc<"terms"> => Boolean(term && term.learningProfileId === conversation.learningProfileId && !term.isArchived));
      return { ...focus, terms, available: terms.length > 0, missingCount: focus.termIds.length - terms.length, focusedTurnCount };
    }
    const reading = await ctx.db.get(focus.readingId);
    return { ...focus, reading: reading && reading.learningProfileId === conversation.learningProfileId ? reading : null, available: Boolean(reading && reading.learningProfileId === conversation.learningProfileId), focusedTurnCount };
  },
});

const appendFocusedOpening = internalMutation({
  args: {
    generalConversationId: v.id("chatSessions"),
    expectedAttachedAt: v.number(),
    expectedOpeningClaimedAt: v.optional(v.number()),
    content: v.string(),
    expression: v.optional(l2ExpressionValidator),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { conversation } = await requireOwnedConversation(ctx, args.generalConversationId);
    const focus = conversation.conversationFocus;
    if (!focus || focus.attachedAt !== args.expectedAttachedAt) throw new ConvexError("FOCUS_CHANGED");
    if (args.expectedOpeningClaimedAt !== undefined && focus.openingClaimedAt !== args.expectedOpeningClaimedAt) throw new ConvexError("FOCUS_CHANGED");
    const existing = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", args.generalConversationId))
      .first();
    if (focus.openingStatus === "complete") {
      await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
        learningProfileId: conversation.learningProfileId,
        capabilities: ["conversation_focus"],
        accessKey: `focus:${conversation._id}:${args.expectedAttachedAt}`,
      });
      return existing;
    }
    if (existing) {
      await ctx.db.patch(conversation._id, { conversationFocus: withOpeningStatus(focus, "not_requested") });
      await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
        learningProfileId: conversation.learningProfileId,
        capabilities: ["conversation_focus"],
        accessKey: `focus:${conversation._id}:${args.expectedAttachedAt}`,
      });
      return existing;
    }
    const now = Date.now();
    const messageId = await ctx.db.insert("chatMessages", {
      sessionId: conversation._id,
      role: "assistant",
      content: args.content,
      expression: args.expression,
      sequence: 0,
      createdAt: now,
    });
    await ctx.db.patch(conversation._id, { conversationFocus: withOpeningStatus(focus, "complete"), updatedAt: now });
    if (conversation.coachSessionId) await ctx.db.patch(conversation.coachSessionId, { historyVisible: true, updatedAt: now });
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: conversation.learningProfileId,
      capabilities: ["conversation_focus"],
      accessKey: `focus:${conversation._id}:${args.expectedAttachedAt}`,
    });
    return await ctx.db.get(messageId);
  },
});

const setFocusedOpeningFailed = internalMutation({
  args: { generalConversationId: v.id("chatSessions"), expectedAttachedAt: v.number(), expectedOpeningClaimedAt: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const { conversation } = await requireOwnedConversation(ctx, args.generalConversationId);
    const focus = conversation.conversationFocus;
    if (!focus || focus.attachedAt !== args.expectedAttachedAt || focus.openingStatus === "complete") return null;
    if (args.expectedOpeningClaimedAt !== undefined && focus.openingClaimedAt !== args.expectedOpeningClaimedAt) return null;
    await ctx.db.patch(conversation._id, { conversationFocus: withOpeningStatus(focus, "failed") });
    return null;
  },
});

const claimFocusedOpening = internalMutation({
  args: { generalConversationId: v.id("chatSessions"), expectedAttachedAt: v.number() },
  handler: async (ctx, args) => {
    const { conversation } = await requireOwnedConversation(ctx, args.generalConversationId);
    const focus = conversation.conversationFocus;
    if (!focus || focus.attachedAt !== args.expectedAttachedAt || (focus.openingStatus !== "pending" && focus.openingStatus !== "failed")) return null;
    if (focus.openingClaimedAt && Date.now() - focus.openingClaimedAt < CONVERSATION_FOCUS_LIMITS.openingClaimLeaseMs) return null;
    const message = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", args.generalConversationId))
      .first();
    if (message) {
      await ctx.db.patch(conversation._id, { conversationFocus: withOpeningStatus(focus, "not_requested") });
      return null;
    }
    const claimedAt = Date.now();
    await ctx.db.patch(conversation._id, {
      conversationFocus: { ...focus, openingStatus: "pending", openingClaimedAt: claimedAt },
    });
    return claimedAt;
  },
});

const listMessages = internalQuery({
  args: {
    generalConversationId: v.id("chatSessions"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireOwnedConversation(ctx, args.generalConversationId);
    const limit = Math.min(args.limit ?? GENERAL_CONVERSATION_LIMITS.defaultMessageLimit, GENERAL_CONVERSATION_LIMITS.defaultMessageLimit);
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", args.generalConversationId))
      .order("desc")
      .take(limit);
    const cards = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_ui_kind", (q) => q.eq("sessionId", args.generalConversationId).eq("ui.kind", "phrase_pack"))
      .order("desc")
      .take(12);
    const byId = new Map([...cards, ...messages].map((message) => [message._id, message]));
    const ordered = [...byId.values()].sort((left, right) => (left.sequence ?? left.createdAt) - (right.sequence ?? right.createdAt));
    return await Promise.all(ordered.map(async (message) => {
      const change = message.planChangeId ? await ctx.db.get(message.planChangeId) : null;
      return change ? { ...message, content: `${message.content}\n[${planChangePlainText(change)}]` } : message;
    }));
  },
});

const getTurnByClientId = internalQuery({
  args: { generalConversationId: v.id("chatSessions"), clientTurnId: v.string() },
  handler: async (ctx, args) => {
    const { conversation } = await requireOwnedConversation(ctx, args.generalConversationId);
    return await getCoachTurnByClientId(ctx, conversation, args.clientTurnId);
  },
});

const appendTurn = internalMutation({
  args: {
    generalConversationId: v.id("chatSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    userContent: v.string(),
    assistantContent: v.string(),
    assistantExpression: v.optional(l2ExpressionValidator),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { conversation } = await requireOwnedConversation(ctx, args.generalConversationId);
    return await appendCoachTurn(ctx, conversation, {
      clientTurnId: args.clientTurnId,
      expectedTurnCount: args.expectedTurnCount,
      learnerContent: args.userContent,
      coachContent: args.assistantContent,
      coachExpression: args.assistantExpression,
      accessClaimId: args.coachAccessClaimId,
    });
  },
});

export {
  getLearningProfile,
  resolveConversationFocus,
  appendFocusedOpening,
  setFocusedOpeningFailed,
  claimFocusedOpening,
  listMessages,
  getTurnByClientId,
  appendTurn,
};
