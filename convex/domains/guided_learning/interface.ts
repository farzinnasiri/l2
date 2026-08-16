import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "../../_generated/server";
import { maybeUserId } from "../identity/interface";
import {
  guidedLearningEvidenceValidator,
  guidedLearningCompletedTurnValidator,
  guidedLearningMessageValidator,
  guidedLearningMemoryUpdateValidator,
  guidedLearningMemoryValidator,
  guidedLearningPhaseValidator,
  guidedLearningRequestValidator,
  guidedLearningReviewCoreValidator,
  guidedLearningSessionValidator,
  guidedLearningSupportValidator,
  learningContextFamilyValidator,
} from "../../schemaValidators";
import {
  GUIDED_LEARNING_HARD_TURN_LIMIT,
  GUIDED_LEARNING_SOFT_TURN_TARGET,
  clampChallengeLevel,
  initialChallengeLevel,
  advanceIndependentEvidence,
  normalizePhase,
  shouldCompleteGuidedLearning,
  supportForEvidence,
} from "../../../src/domains/guided-learning/policy";
import { markCoachResultPersisted } from "../coach_access/claims";
import { completeLearningActivity } from "../learning_plan/evidence";
import { requireOwnedGuidedLearningSession } from "./sessions";
import { requireOwnedCoachSession } from "../coaching/sessions";
import { applyGuidedLearningReview, guidedLearningTargetKey } from "./memory";

const sessionResult = v.union(guidedLearningSessionValidator, v.null());
const messagesResult = v.array(guidedLearningMessageValidator);

const get = query({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const session = await ctx.db.get(args.sessionId);
    if (!session) return null;
    const profile = await ctx.db.get(session.learningProfileId);
    return profile?.userId === userId ? session : null;
  },
});

const getForCoachSession = query({
  args: { coachSessionId: v.id("coachSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const coachSession = await ctx.db.get(args.coachSessionId);
    if (!coachSession) return null;
    const profile = await ctx.db.get(coachSession.learningProfileId);
    if (!profile || profile.userId !== userId) return null;
    return await ctx.db
      .query("guidedLearningSessions")
      .withIndex("by_coachSessionId", (q) => q.eq("coachSessionId", args.coachSessionId))
      .unique();
  },
});

const listMessages = query({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: messagesResult,
  handler: async (ctx, args) => {
    await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    return await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", args.sessionId))
      .order("asc")
      .take(GUIDED_LEARNING_HARD_TURN_LIMIT * 2 + 2);
  },
});

const finish = mutation({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status === "completed") return session;
    if (session.status !== "active") throw new ConvexError("Learning session is not active");
    const now = Date.now();
    await ctx.db.patch(session._id, {
      status: "completed",
      phase: "takeaway",
      completedAt: now,
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, {
        status: "completed",
        completedAt: now,
        updatedAt: now,
      });
    }
    await ctx.db.patch(session.chatSessionId, { updatedAt: now });
    await completeLearningActivity(ctx, {
      userId,
      learningProfileId: session.learningProfileId,
      activityId: session.masteryMissionId,
      family: "repair",
      launchKind: "guided_learning",
      sourceKind: "guided_learning_session",
      sourceId: String(session._id),
      credits: 4,
      occurredAt: now,
    });
    return await ctx.db.get(session._id);
  },
});

const create = internalMutation({
  args: {
    coachSessionId: v.id("coachSessions"),
    request: guidedLearningRequestValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    accessLeaseExpiresAt: v.optional(v.number()),
    clientRequestId: v.string(),
    retryIncomplete: v.optional(v.boolean()),
  },
  returns: v.object({ session: sessionResult, created: v.boolean() }),
  handler: async (ctx, args) => {
    const { generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) throw new ConvexError("General conversation not found");
    const existing = await ctx.db.query("guidedLearningSessions")
      .withIndex("by_chatSessionId_and_clientRequestId", (q) => q.eq("chatSessionId", generalConversation._id).eq("clientRequestId", args.clientRequestId))
      .unique();
    if (existing) {
      if (
        args.retryIncomplete
        && (existing.status === "starting" || existing.status === "failed")
      ) {
        await ctx.db.patch(existing._id, {
          status: "starting",
          error: undefined,
          updatedAt: Date.now(),
        });
        return { session: await ctx.db.get(existing._id), created: true };
      }
      return { session: existing, created: false };
    }
    const now = Date.now();
    const sessionId = await ctx.db.insert("guidedLearningSessions", {
      learningProfileId: generalConversation.learningProfileId,
      chatSessionId: generalConversation._id,
      clientRequestId: args.clientRequestId,
      masteryMissionId: args.learningActivityId,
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
      learningProfileId: generalConversation.learningProfileId,
      mode: "guided_learning",
      historyVisible: false,
      generalConversationId: generalConversation._id,
      guidedLearningSessionId: sessionId,
      appointmentOccurrenceId: args.appointmentOccurrenceId,
      accessLeaseExpiresAt: args.accessLeaseExpiresAt,
      status: "active",
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(sessionId, { coachSessionId });
    return { session: await ctx.db.get(sessionId), created: true };
  },
});

const activate = internalMutation({
  args: {
    sessionId: v.id("guidedLearningSessions"),
    message: v.string(),
    phase: guidedLearningPhaseValidator,
    support: guidedLearningSupportValidator,
    challengeLevel: v.number(),
    nextGoal: v.string(),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status !== "starting") throw new ConvexError("Learning session has already started");
    const now = Date.now();
    await ctx.db.insert("guidedLearningMessages", {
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
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["guided_learning_start"],
      accessKey: `guided:start:${session.chatSessionId}:${session.clientRequestId}`,
    });
    return await ctx.db.get(session._id);
  },
});

const getRuntime = internalQuery({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: v.object({
    session: guidedLearningSessionValidator,
    messages: messagesResult,
    memory: v.union(guidedLearningMemoryValidator, v.null()),
  }),
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    const messages = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", args.sessionId))
      .order("asc")
      .take(GUIDED_LEARNING_HARD_TURN_LIMIT * 2 + 2);
    const memory = await ctx.db.query("guidedLearningMemories")
      .withIndex("by_learningProfileId_and_targetKey", (q) => q
        .eq("learningProfileId", session.learningProfileId)
        .eq("targetKey", guidedLearningTargetKey(session.request.target)))
      .unique();
    return { session, messages, memory };
  },
});

const getReviewContext = internalQuery({
  args: { sessionId: v.id("guidedLearningSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    const messages = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", args.sessionId))
      .order("asc")
      .take(GUIDED_LEARNING_HARD_TURN_LIMIT * 2 + 2);
    const memory = await ctx.db.query("guidedLearningMemories")
      .withIndex("by_learningProfileId_and_targetKey", (q) => q
        .eq("learningProfileId", session.learningProfileId)
        .eq("targetKey", guidedLearningTargetKey(session.request.target)))
      .unique();
    return { session, messages, memory };
  },
});

const getTurnByClientId = internalQuery({
  args: { sessionId: v.id("guidedLearningSessions"), clientTurnId: v.string() },
  returns: v.union(v.null(), v.object({
    session: guidedLearningSessionValidator,
    userMessage: guidedLearningMessageValidator,
    assistantMessage: v.union(guidedLearningMessageValidator, v.null()),
  })),
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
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

const appendTurn = internalMutation({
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
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  returns: guidedLearningCompletedTurnValidator,
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    const existing = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_clientTurnId", (q) =>
        q.eq("guidedLearningSessionId", args.sessionId).eq("clientTurnId", args.clientTurnId),
      )
      .unique();
    if (existing) {
      const assistantMessage = await ctx.db
        .query("guidedLearningMessages")
        .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q
          .eq("guidedLearningSessionId", args.sessionId)
          .gt("sequence", existing.sequence))
        .first();
      await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
        learningProfileId: session.learningProfileId,
        capabilities: ["guided_learning_turn"],
        accessKey: `guided:turn:${session._id}:${args.clientTurnId}`,
      });
      return { session, userMessage: existing, assistantMessage };
    }
    if (session.status !== "active") throw new ConvexError("Learning session is not active");
    if (session.turnCount !== args.expectedTurnCount) throw new ConvexError("GUIDED_LEARNING_TURN_CONFLICT");
    if (session.turnCount >= session.hardTurnLimit) throw new ConvexError("Learning session is complete");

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
      guidedLearningSessionId: session._id,
      role: "user",
      content: args.userContent,
      sequence: userSequence,
      clientTurnId: args.clientTurnId,
      createdAt: now,
    });
    const assistantMessageId = await ctx.db.insert("guidedLearningMessages", {
      guidedLearningSessionId: session._id,
      role: "assistant",
      content: args.assistantContent,
      sequence: userSequence + 1,
      evidence: args.evidence,
      evidenceObservation: args.evidenceObservation,
      evidenceContextKey: args.evidenceContextKey,
      evidenceContextFamily: args.evidenceContextFamily,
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
      await ctx.db.patch(session.coachSessionId, {
        turnCount: nextTurnCount,
        status: completed ? "completed" : "active",
        completedAt: completed ? now : undefined,
        updatedAt: now,
      });
    }
    await ctx.db.patch(session.chatSessionId, { updatedAt: now });
    if (completed) {
      await completeLearningActivity(ctx, {
        userId,
        learningProfileId: session.learningProfileId,
        activityId: session.masteryMissionId,
        family: "repair",
        launchKind: "guided_learning",
        sourceKind: "guided_learning_session",
        sourceId: String(session._id),
        credits: 4,
        occurredAt: now,
      });
    }
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["guided_learning_turn"],
      accessKey: `guided:turn:${session._id}:${args.clientTurnId}`,
    });
    return {
      session: await ctx.db.get(session._id),
      userMessage: await ctx.db.get(userMessageId),
      assistantMessage: await ctx.db.get(assistantMessageId),
    };
  },
});

const beginReview = internalMutation({
  args: { sessionId: v.id("guidedLearningSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status !== "completed") throw new ConvexError("Learning session is not completed");
    if (session.review) return { shouldGenerate: false, session };
    const now = Date.now();
    const leaseIsFresh = session.reviewStatus === "generating"
      && session.reviewGenerationStartedAt !== undefined
      && now - session.reviewGenerationStartedAt < 5 * 60_000;
    if (leaseIsFresh) return { shouldGenerate: false, session };
    await ctx.db.patch(session._id, {
      reviewStatus: "generating",
      reviewGenerationStartedAt: now,
      reviewError: undefined,
      updatedAt: now,
    });
    return { shouldGenerate: true, session: await ctx.db.get(session._id) };
  },
});

const finalizeReview = internalMutation({
  args: {
    sessionId: v.id("guidedLearningSessions"),
    review: guidedLearningReviewCoreValidator,
    memoryUpdate: guidedLearningMemoryUpdateValidator,
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status !== "completed") throw new ConvexError("Learning session is not completed");
    if (session.review) return session;
    await applyGuidedLearningReview(ctx, session, args.memoryUpdate);
    const now = Date.now();
    await ctx.db.patch(session._id, {
      review: args.review,
      reviewStatus: "ready",
      reviewGenerationStartedAt: undefined,
      reviewError: undefined,
      updatedAt: now,
    });
    if (session.coachSessionId) await ctx.db.patch(session.coachSessionId, { updatedAt: now });
    return await ctx.db.get(session._id);
  },
});

const failReview = internalMutation({
  args: { sessionId: v.id("guidedLearningSessions"), error: v.string() },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.review) return session;
    await ctx.db.patch(session._id, {
      reviewStatus: "failed",
      reviewGenerationStartedAt: undefined,
      reviewError: args.error,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(session._id);
  },
});

const fail = internalMutation({
  args: { sessionId: v.id("guidedLearningSessions"), error: v.string() },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status !== "starting") return session;
    const now = Date.now();
    await ctx.db.patch(session._id, { status: "failed", error: args.error, updatedAt: now });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, { status: "completed", completedAt: now, updatedAt: now });
    }
    return await ctx.db.get(session._id);
  },
});

export {
  get,
  getForCoachSession,
  listMessages,
  finish,
  create,
  activate,
  getRuntime,
  getReviewContext,
  getTurnByClientId,
  appendTurn,
  beginReview,
  finalizeReview,
  failReview,
  fail,
};
