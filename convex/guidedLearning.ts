import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, query } from "./_generated/server";
import { requireUserId, maybeUserId } from "./users";
import {
  guidedLearningEvidenceValidator,
  guidedLearningCompletedTurnValidator,
  guidedLearningMessageValidator,
  guidedLearningPhaseValidator,
  guidedLearningRequestValidator,
  guidedLearningSessionValidator,
  guidedLearningSupportValidator,
  learningContextFamilyValidator,
} from "./validators";
import {
  GUIDED_LEARNING_HARD_TURN_LIMIT,
  GUIDED_LEARNING_SOFT_TURN_TARGET,
  clampChallengeLevel,
  initialChallengeLevel,
  advanceIndependentEvidence,
  normalizePhase,
  shouldCompleteGuidedLearning,
  supportForEvidence,
} from "../src/lib/guided-learning/domain";

const sessionResult = v.union(guidedLearningSessionValidator, v.null());
const messagesResult = v.array(guidedLearningMessageValidator);

export const get = query({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const session = await ctx.db.get(args.sessionId);
    return session?.userId === userId ? session : null;
  },
});

export const getForChatSession = query({
  args: { chatSessionId: v.id("chatSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    return await ctx.db
      .query("guidedLearningSessions")
      .withIndex("by_userId_and_chatSessionId_and_createdAt", (q) =>
        q.eq("userId", userId).eq("chatSessionId", args.chatSessionId),
      )
      .order("desc")
      .first();
  },
});

export const listMessages = query({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: messagesResult,
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return [];
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Learning session not found");
    return await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", args.sessionId))
      .order("asc")
      .take(GUIDED_LEARNING_HARD_TURN_LIMIT * 2 + 2);
  },
});

export const create = internalMutation({
  args: {
    chatSessionId: v.id("chatSessions"),
    request: guidedLearningRequestValidator,
  },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const chatSession = await ctx.db.get(args.chatSessionId);
    if (!chatSession || chatSession.userId !== userId) throw new ConvexError("Chat session not found");
    const now = Date.now();
    const sessionId = await ctx.db.insert("guidedLearningSessions", {
      userId,
      chatSessionId: args.chatSessionId,
      status: "starting",
      request: args.request,
      phase: "check",
      support: args.request.difficulty === "simple" ? "high" : "medium",
      challengeLevel: initialChallengeLevel(args.request.difficulty),
      turnCount: 0,
      softTurnTarget: GUIDED_LEARNING_SOFT_TURN_TARGET,
      hardTurnLimit: GUIDED_LEARNING_HARD_TURN_LIMIT,
      independentSuccesses: 0,
      independentContextFamilies: [],
      nextGoal: "Find the learner's current starting point.",
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      userId,
      mode: "guided_learning",
      historyVisible: false,
      legacyChatSessionId: args.chatSessionId,
      guidedLearningSessionId: sessionId,
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(sessionId, { coachSessionId });
    return await ctx.db.get(sessionId);
  },
});

export const activate = internalMutation({
  args: {
    sessionId: v.id("guidedLearningSessions"),
    message: v.string(),
    phase: guidedLearningPhaseValidator,
    support: guidedLearningSupportValidator,
    challengeLevel: v.number(),
    nextGoal: v.string(),
  },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Learning session not found");
    if (session.status !== "starting") throw new ConvexError("Learning session has already started");
    const now = Date.now();
    await ctx.db.insert("guidedLearningMessages", {
      userId,
      guidedLearningSessionId: session._id,
      role: "assistant",
      content: args.message,
      sequence: 0,
      evidence: "not_assessed",
      createdAt: now,
    });
    await ctx.db.patch(session._id, {
      status: "active",
      phase: args.phase === "takeaway" ? "check" : args.phase,
      support: args.support,
      challengeLevel: clampChallengeLevel(session.challengeLevel, args.challengeLevel),
      nextGoal: args.nextGoal,
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, { historyVisible: true, updatedAt: now });
    }
    await ctx.db.patch(session.chatSessionId, { updatedAt: now });
    return await ctx.db.get(session._id);
  },
});

export const getRuntime = internalQuery({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: v.object({
    session: guidedLearningSessionValidator,
    messages: messagesResult,
  }),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Learning session not found");
    const messages = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", args.sessionId))
      .order("asc")
      .take(GUIDED_LEARNING_HARD_TURN_LIMIT * 2 + 2);
    return { session, messages };
  },
});

export const getTurnByClientId = internalQuery({
  args: { sessionId: v.id("guidedLearningSessions"), clientTurnId: v.string() },
  returns: v.union(v.null(), v.object({
    session: guidedLearningSessionValidator,
    userMessage: guidedLearningMessageValidator,
    assistantMessage: v.union(guidedLearningMessageValidator, v.null()),
  })),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Learning session not found");
    const userMessage = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_clientTurnId", (q) =>
        q.eq("guidedLearningSessionId", args.sessionId).eq("clientTurnId", args.clientTurnId),
      )
      .unique();
    if (!userMessage) return null;
    const assistantMessage = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) =>
        q.eq("guidedLearningSessionId", args.sessionId).gt("sequence", userMessage.sequence),
      )
      .first();
    return { session, userMessage, assistantMessage };
  },
});

export const appendTurn = internalMutation({
  args: {
    sessionId: v.id("guidedLearningSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    userContent: v.string(),
    assistantContent: v.string(),
    phase: guidedLearningPhaseValidator,
    support: guidedLearningSupportValidator,
    challengeLevel: v.number(),
    evidence: guidedLearningEvidenceValidator,
    evidenceObservation: v.string(),
    evidenceContextKey: v.string(),
    evidenceContextFamily: learningContextFamilyValidator,
    nextGoal: v.string(),
    modelCompleted: v.boolean(),
  },
  returns: guidedLearningCompletedTurnValidator,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Learning session not found");
    if (session.status !== "active") throw new ConvexError("Learning session is not active");
    if (session.turnCount !== args.expectedTurnCount) throw new ConvexError("Learning session changed. Please retry.");
    if (session.turnCount >= session.hardTurnLimit) throw new ConvexError("Learning session is complete");

    const existing = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_clientTurnId", (q) =>
        q.eq("guidedLearningSessionId", args.sessionId).eq("clientTurnId", args.clientTurnId),
      )
      .unique();
    if (existing) throw new ConvexError("This learning turn was already saved");

    const now = Date.now();
    const nextTurnCount = session.turnCount + 1;
    const evidenceProgress = advanceIndependentEvidence({
      contextFamilies: (session.independentContextFamilies ?? []) as Parameters<typeof advanceIndependentEvidence>[0]["contextFamilies"],
      evidence: args.evidence,
      contextFamily: args.evidenceContextFamily,
    });
    const independentSuccesses = evidenceProgress.independentSuccesses;
    const completed = shouldCompleteGuidedLearning({
      difficulty: session.request.difficulty,
      nextTurnCount,
      independentSuccesses,
      modelCompleted: args.modelCompleted,
    });
    const phase = normalizePhase({ current: session.phase, proposed: args.phase, completed });
    const support = supportForEvidence(args.support, args.evidence);
    const challengeLevel = clampChallengeLevel(session.challengeLevel, args.challengeLevel);
    const userSequence = session.turnCount * 2 + 1;
    const userMessageId = await ctx.db.insert("guidedLearningMessages", {
      userId,
      guidedLearningSessionId: session._id,
      role: "user",
      content: args.userContent,
      sequence: userSequence,
      clientTurnId: args.clientTurnId,
      createdAt: now,
    });
    const assistantMessageId = await ctx.db.insert("guidedLearningMessages", {
      userId,
      guidedLearningSessionId: session._id,
      role: "assistant",
      content: args.assistantContent,
      sequence: userSequence + 1,
      evidence: args.evidence,
      evidenceObservation: args.evidenceObservation,
      createdAt: now,
    });
    await ctx.db.patch(session._id, {
      status: completed ? "completed" : "active",
      phase,
      support,
      challengeLevel,
      turnCount: nextTurnCount,
      independentSuccesses,
      independentContextFamilies: evidenceProgress.independentContextFamilies,
      nextGoal: args.nextGoal,
      updatedAt: now,
      completedAt: completed ? now : null,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, { turnCount: nextTurnCount, updatedAt: now });
    }
    await ctx.db.patch(session.chatSessionId, { updatedAt: now });
    return {
      session: await ctx.db.get(session._id),
      userMessage: await ctx.db.get(userMessageId),
      assistantMessage: await ctx.db.get(assistantMessageId),
    };
  },
});

export const fail = internalMutation({
  args: { sessionId: v.id("guidedLearningSessions"), error: v.string() },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Learning session not found");
    if (session.status !== "starting") return session;
    await ctx.db.patch(session._id, { status: "failed", error: args.error, updatedAt: Date.now() });
    return await ctx.db.get(session._id);
  },
});
