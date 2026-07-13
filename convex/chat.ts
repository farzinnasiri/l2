import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { getOrCreateUserId, maybeUserId, requireUserId } from "./users";
import { l2ExpressionValidator } from "./validators";
import { emitSuccess } from "./lib/observability";

const CHAT_LIMITS = {
  maxTurnsPerSession: 30,
  defaultMessageLimit: 60,
};

export const getMostRecentSession = query({
  args: {},
  handler: async (ctx) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    return await ctx.db
      .query("chatSessions")
      .withIndex("by_userId_and_updatedAt", (q) => q.eq("userId", userId))
      .order("desc")
      .first();
  },
});

export const getSession = query({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;

    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) return null;
    return session;
  },
});

export const listSessionHistory = query({
  args: {
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) {
      return {
        page: [],
        isDone: true,
        continueCursor: "",
      };
    }

    const sessions = await ctx.db
      .query("coachSessions")
      .withIndex("by_userId_and_historyVisible_and_updatedAt", (q) =>
        q.eq("userId", userId).eq("historyVisible", true),
      )
      .order("desc")
      .paginate(args.paginationOpts);

    return {
      ...sessions,
      page: await Promise.all(sessions.page.map(async (coachSession) => {
        const legacySession = coachSession.legacyChatSessionId
          ? await ctx.db.get(coachSession.legacyChatSessionId)
          : null;
        if (!legacySession || legacySession.userId !== userId) return null;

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
          readingLabPiece: reading ? {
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
  args: {},
  handler: async (ctx) => {
    const userId = await getOrCreateUserId(ctx);
    const now = Date.now();
    const id = await ctx.db.insert("chatSessions", {
      userId,
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      userId,
      mode: "general",
      historyVisible: false,
      legacyChatSessionId: id,
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(id, { coachSessionId });
    await emitSuccess(ctx, "chat_session_create", String(userId), {
      "chat.session_id": String(id),
    });
    return await ctx.db.get(id);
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
    if (!session || session.userId !== userId) throw new ConvexError("Session not found");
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
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Session not found");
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
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Session not found");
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
      userId,
      sessionId: args.sessionId,
      role: "user",
      content: args.userContent,
      sequence,
      clientTurnId: args.clientTurnId,
      createdAt: now,
    });
    const assistantMessageId = await ctx.db.insert("chatMessages", {
      userId,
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
    return {
      userMessage: await ctx.db.get(userMessageId),
      assistantMessage: await ctx.db.get(assistantMessageId),
      turnCount,
    };
  },
});
