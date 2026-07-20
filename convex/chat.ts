import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { maybeUserId, requireUserId } from "./users";
import { requireCompletedLearningProfile } from "./learningProfiles";
import { conversationFocusRequestValidator, l2ExpressionValidator } from "./validators";
import { emitSuccess } from "./lib/observability";
import { CONVERSATION_FOCUS_LIMITS } from "../src/constants/conversation-focus";
import type { ConversationFocusRequest } from "../src/types/conversation-focus";
import { requireActiveCoachWindow } from "./lib/coachAvailability/access";
import { markCoachResultPersisted } from "./lib/coachAvailability/claims";

const CHAT_LIMITS = {
  maxTurnsPerSession: 30,
  defaultMessageLimit: 60,
};

type ChatCtx = QueryCtx | MutationCtx;

async function requireOwnedChatSession(ctx: ChatCtx, sessionId: Id<"chatSessions">) {
  const userId = await requireUserId(ctx);
  const session = await ctx.db.get(sessionId);
  if (!session) throw new ConvexError("Session not found");
  const learningProfile = await ctx.db.get(session.learningProfileId);
  if (!learningProfile || learningProfile.userId !== userId) throw new ConvexError("Session not found");
  return { userId, session };
}

function withOpeningStatus(
  focus: NonNullable<Doc<"chatSessions">["conversationFocus"]>,
  openingStatus: "not_requested" | "complete" | "failed",
) {
  const next = { ...focus };
  delete next.openingClaimedAt;
  return { ...next, openingStatus };
}

function normalizeSourceText(value: string) {
  return value.trim().replace(/\s+/g, " ").normalize("NFC");
}

async function validatedFocus(
  ctx: ChatCtx,
  learningProfile: Doc<"learningProfiles">,
  request: ConversationFocusRequest,
  openingStatus: "not_requested" | "pending",
) {
  const attachedAt = Date.now();
  if (request.kind === "terms") {
    const uniqueIds = [...new Set(request.termIds)];
    if (uniqueIds.length < 1 || uniqueIds.length > CONVERSATION_FOCUS_LIMITS.maxTerms || uniqueIds.length !== request.termIds.length) {
      throw new ConvexError("Choose between 1 and 5 unique terms");
    }
    const terms = await Promise.all(uniqueIds.map((id) => ctx.db.get(id)));
    if (terms.some((term) => !term || term.isArchived || term.learningProfileId !== learningProfile._id)) {
      throw new ConvexError("One or more terms are unavailable");
    }
    return {
      kind: "terms" as const,
      status: "active" as const,
      source: request.source,
      language: learningProfile.language,
      termIds: uniqueIds,
      termLabels: terms.map((term) => term!.term),
      attachedAt,
      openingStatus,
    };
  }

  const reading = await ctx.db.get(request.readingId);
  if (!reading || reading.learningProfileId !== learningProfile._id || reading.isDeleted) {
    throw new ConvexError("Reading is unavailable");
  }
  const hasSelectedText = request.selectedText !== undefined;
  const hasContext = request.contextSentence !== undefined;
  if (hasSelectedText !== hasContext) throw new ConvexError("A passage requires its sentence context");
  let selectedText: string | undefined;
  let contextSentence: string | undefined;
  if (hasSelectedText && hasContext) {
    selectedText = normalizeSourceText(request.selectedText!);
    contextSentence = normalizeSourceText(request.contextSentence!);
    const wordCount = selectedText.split(/\s+/).filter(Boolean).length;
    if (!selectedText || wordCount > CONVERSATION_FOCUS_LIMITS.maxSelectedPassageWords || selectedText.length > CONVERSATION_FOCUS_LIMITS.maxSelectedPassageChars) {
      throw new ConvexError("Select up to 5 words");
    }
    if (!contextSentence || contextSentence.length > CONVERSATION_FOCUS_LIMITS.maxPassageContextChars || !contextSentence.includes(selectedText)) {
      throw new ConvexError("The selected passage context is invalid");
    }
    const sourceText = normalizeSourceText(reading.paragraphs.map((paragraph) => paragraph.text).join(" "));
    if (!sourceText.includes(contextSentence)) throw new ConvexError("The selected passage is not in this reading");
  }
  return {
    kind: "reading" as const,
    status: "active" as const,
    source: request.source,
    language: learningProfile.language,
    readingId: request.readingId,
    title: reading.title,
    origin: reading.origin ?? "daily" as const,
    selectedText,
    contextSentence,
    attachedAt,
    openingStatus,
  };
}

async function insertGeneralSession(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, conversationFocus?: Doc<"chatSessions">["conversationFocus"]) {
  const now = Date.now();
  const id = await ctx.db.insert("chatSessions", {
    learningProfileId,
    conversationFocus,
    turnCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  const coachSessionId = await ctx.db.insert("coachSessions", {
    learningProfileId,
    mode: "general",
    historyVisible: false,
    legacyChatSessionId: id,
    turnCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  await ctx.db.patch(id, { coachSessionId });
  return { id, coachSessionId };
}

async function focusPreview(ctx: ChatCtx, session: Doc<"chatSessions">) {
  const focus = session.conversationFocus;
  if (!focus) return null;
  if (focus.kind === "terms") {
    const terms = (await Promise.all(focus.termIds.map((id) => ctx.db.get(id))))
      .filter((term): term is Doc<"terms"> => Boolean(term && term.learningProfileId === session.learningProfileId && !term.isArchived));
    return {
      kind: "terms" as const,
      status: focus.status,
      source: focus.source,
      language: focus.language,
      attachedAt: focus.attachedAt,
      openingStatus: focus.openingStatus,
      terms: terms.map((term) => ({ id: term._id, term: term.term, translations: term.meanings.slice(0, 5).map((meaning) => meaning.translation) })),
      labels: focus.termLabels,
      missingCount: focus.termIds.length - terms.length,
      available: terms.length > 0,
    };
  }
  const reading = await ctx.db.get(focus.readingId);
  const available = Boolean(reading && reading.learningProfileId === session.learningProfileId);
  return {
    kind: "reading" as const,
    status: focus.status,
    source: focus.source,
    language: focus.language,
    attachedAt: focus.attachedAt,
    openingStatus: focus.openingStatus,
    readingId: focus.readingId,
    title: focus.title,
    origin: focus.origin,
    hasPassage: Boolean(focus.selectedText),
    available,
    readProgress: reading?.readProgress,
  };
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
          conversationFocusPreview: await focusPreview(ctx, legacySession),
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
    const { id } = await insertGeneralSession(ctx, learningProfile._id);
    await emitSuccess(ctx, "chat_session_create", String(userId), {
      "chat.session_id": String(id),
    });
    return await ctx.db.get(id);
  },
});

export const createFocusedSession = mutation({
  args: { learningProfileId: v.id("learningProfiles"), focus: conversationFocusRequestValidator },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    await requireActiveCoachWindow(ctx, userId, learningProfile._id);
    const focus = await validatedFocus(ctx, learningProfile, args.focus, "pending");
    const { id } = await insertGeneralSession(ctx, learningProfile._id, focus);
    await emitSuccess(ctx, "chat_focus_attach", String(userId), {
      "chat.session_id": String(id),
      "focus.kind": focus.kind,
      "focus.source": focus.source,
      "focus.language": focus.language,
      "focus.item_count": focus.kind === "terms" ? focus.termIds.length : 1,
      "focus.has_passage": focus.kind === "reading" && Boolean(focus.selectedText),
    });
    return await ctx.db.get(id);
  },
});

export const setConversationFocus = mutation({
  args: { sessionId: v.id("chatSessions"), focus: conversationFocusRequestValidator },
  handler: async (ctx, args) => {
    const { userId, session } = await requireOwnedChatSession(ctx, args.sessionId);
    const learningProfile = await ctx.db.get(session.learningProfileId);
    if (!learningProfile || learningProfile.userId !== userId) throw new ConvexError("Learning profile not found");
    await requireActiveCoachWindow(ctx, userId, learningProfile._id);
    const focus = await validatedFocus(ctx, learningProfile, args.focus, "not_requested");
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
    return await focusPreview(ctx, { ...session, conversationFocus: focus });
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
    return await focusPreview(ctx, { ...session, conversationFocus: focus });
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
    return await focusPreview(ctx, session);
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
    const userMessage = await ctx.db
      .query("chatMessages")
      .withIndex("by_sessionId_and_clientTurnId", (q) =>
        q.eq("sessionId", args.sessionId).eq("clientTurnId", args.clientTurnId),
      )
      .unique();
    if (!userMessage || userMessage.sequence === undefined) return null;
    const assistantMessage = await ctx.db
      .query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", args.sessionId).gt("sequence", userMessage.sequence))
      .first();
    return { userMessage, assistantMessage, turnCount: session.turnCount };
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
    const existing = await ctx.db
      .query("chatMessages")
      .withIndex("by_sessionId_and_clientTurnId", (q) =>
        q.eq("sessionId", args.sessionId).eq("clientTurnId", args.clientTurnId),
      )
      .unique();
    if (existing) {
      if (existing.sequence === undefined) throw new ConvexError("Stored chat turn has no sequence");
      const assistantMessage = await ctx.db
        .query("chatMessages")
        .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", args.sessionId).gt("sequence", existing.sequence))
        .first();
      await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
        learningProfileId: session.learningProfileId,
        capabilities: ["general_chat", "conversation_focus", "reading_lab_discuss"],
        accessKey: `chat:${session._id}:${args.clientTurnId}`,
      });
      return { userMessage: existing, assistantMessage, turnCount: session.turnCount };
    }
    if (session.turnCount !== args.expectedTurnCount) throw new ConvexError("CHAT_TURN_CONFLICT");
    if (session.turnCount >= CHAT_LIMITS.maxTurnsPerSession) {
      throw new ConvexError("Session limit reached");
    }
    const now = Date.now();
    const latestMessage = await ctx.db
      .query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", args.sessionId))
      .order("desc")
      .first();
    const sequence = (latestMessage?.sequence ?? -1) + 1;
    const userMessageId = await ctx.db.insert("chatMessages", {
      sessionId: args.sessionId,
      role: "user",
      content: args.userContent,
      sequence,
      clientTurnId: args.clientTurnId,
      createdAt: now,
    });
    const assistantMessageId = await ctx.db.insert("chatMessages", {
      sessionId: args.sessionId,
      role: "assistant",
      content: args.assistantContent,
      expression: args.assistantExpression,
      sequence: sequence + 1,
      createdAt: now,
    });
    const turnCount = session.turnCount + 1;
    await ctx.db.patch(args.sessionId, { turnCount, updatedAt: now });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, {
        historyVisible: true,
        turnCount,
        updatedAt: now,
      });
    }
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["general_chat", "conversation_focus", "reading_lab_discuss"],
      accessKey: `chat:${session._id}:${args.clientTurnId}`,
    });
    return {
      userMessage: await ctx.db.get(userMessageId),
      assistantMessage: await ctx.db.get(assistantMessageId),
      turnCount,
    };
  },
});
