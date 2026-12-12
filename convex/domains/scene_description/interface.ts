import { ConvexError, v } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { internalMutation, internalQuery, mutation, query } from "../../_generated/server";
import {
  coachQuickActionValidator,
  l2ExpressionValidator,
  sceneDescriptionPlanValidator,
  sceneDescriptionRequestValidator,
  sceneDescriptionReviewValidator,
  sceneDescriptionStatusValidator,
  sceneDescriptionStyleValidator,
  sceneExplanationValidator,
  sceneLearnerMoveValidator,
  sceneLessonValidator,
  scenePointObservationValidator,
  sceneSupportValidator,
  sceneWordValidator,
} from "../../schemaValidators";
import {
  createGeneralCoachSession,
  loadCoachSessionView,
  requireOwnedCoachSession,
} from "../coaching/sessions";
import { appendCoachTurn, getCoachTurnByClientId } from "../coaching/turns";
import { markCoachResultPersisted } from "../coach_access/claims";
import { completeLearningActivity } from "../learning_plan/evidence";
import { emitSuccess } from "../../platform/observability/wide_events";
import {
  SCENE_DESCRIPTION_MAXIMUM_TURNS,
  advanceSceneDescriptionSession,
  canFinishSceneDescription,
  canReviewSceneDescription,
  sceneDescriptionEarnsCredit,
} from "../../../shared/scene-description/policy";
import { advanceSceneTeaching, carriedSceneTeaching, sceneTeachingFocus } from "../../../shared/scene-description/teaching";
import {
  MAX_SCENE_EXPLANATIONS,
  MAX_SCENE_STRUCTURE_EXAMPLES,
  MAX_SCENE_WORDS,
  type SceneDescriptionDifficulty,
} from "../../../shared/scene-description/model";
import { requireOwnedSceneDescriptionSession } from "./sessions";

type SceneCompletionReason = "learner" | "coach" | "maximum_turns";

async function completeSceneDescriptionSession(
  ctx: MutationCtx,
  input: {
    session: Doc<"sceneDescriptionSessions">;
    userId: Doc<"users">["_id"];
    reason: SceneCompletionReason;
    turnCount: number;
    closingStartedAtTurn?: number;
  },
) {
  if (input.session.status === "completed") return input.session;
  const now = Date.now();
  const credited = sceneDescriptionEarnsCredit({
    authoredTurnCount: input.session.authoredTurnCount ?? input.turnCount,
    attemptCount: input.session.attemptCount,
  });
  await ctx.db.patch(input.session._id, {
    status: "completed",
    credited,
    turnCount: input.turnCount,
    closingState: "winding_down",
    closingStartedAtTurn: input.closingStartedAtTurn,
    completionReason: input.reason,
    completedAt: now,
    updatedAt: now,
  });
  await Promise.all([
    ctx.db.patch(input.session.coachSessionId, {
      status: "completed",
      completedAt: now,
      historyVisible: true,
      updatedAt: now,
    }),
    ctx.db.patch(input.session.chatSessionId, { updatedAt: now }),
  ]);
  if (credited) {
    await completeLearningActivity(ctx, {
      userId: input.userId,
      learningProfileId: input.session.learningProfileId,
      activityId: input.session.masteryMissionId,
      family: "production",
      launchKind: "scene_description",
      sourceKind: "scene_description_session",
      sourceId: String(input.session._id),
      credits: 4,
      occurredAt: now,
    });
  }
  await emitSuccess(ctx, "scene_description_session_complete", String(input.userId), {
    "scene.id": String(input.session._id),
    "scene.turn_count": input.turnCount,
    "scene.completion_reason": input.reason,
    "scene.credited": credited,
  });
  return (await ctx.db.get(input.session._id))!;
}

const get = query({
  args: { sceneDescriptionSessionId: v.id("sceneDescriptionSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.sceneDescriptionSessionId);
    const imageUrl = session.imageStorageId
      ? await ctx.storage.getUrl(session.imageStorageId)
      : null;
    return { ...session, imageUrl };
  },
});

const getForConversation = query({
  args: { generalConversationId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const session = await ctx.db.query("sceneDescriptionSessions")
      .withIndex("by_chatSessionId_and_createdAt", (q) => q.eq("chatSessionId", args.generalConversationId))
      .order("desc")
      .first();
    if (!session) return null;
    await requireOwnedSceneDescriptionSession(ctx, session._id);
    const coachSession = await ctx.db.get(session.coachSessionId);
    if (coachSession?.mode !== "scene_description" || coachSession.sceneDescriptionSessionId !== session._id) {
      return null;
    }
    const imageUrl = session.imageStorageId
      ? await ctx.storage.getUrl(session.imageStorageId)
      : null;
    return { ...session, imageUrl };
  },
});

const createPending = internalMutation({
  args: {
    coachSessionId: v.id("coachSessions"),
    clientRequestId: v.string(),
    learningActivityId: v.optional(v.id("masteryMissions")),
    request: sceneDescriptionRequestValidator,
    style: sceneDescriptionStyleValidator,
    accessLeaseExpiresAt: v.optional(v.number()),
    retryIncomplete: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { coachSession, generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) throw new ConvexError("General Conversation not found");
    const existing = await ctx.db.query("sceneDescriptionSessions")
      .withIndex("by_chatSessionId_and_clientRequestId", (q) => q
        .eq("chatSessionId", generalConversation._id)
        .eq("clientRequestId", args.clientRequestId))
      .unique();
    const now = Date.now();
    if (existing) {
      if (args.retryIncomplete && existing.status !== "ready") {
        await ctx.db.patch(existing._id, {
          status: "queued",
          request: args.request,
          style: args.style,
          plan: undefined,
          lesson: undefined,
          teaching: undefined,
          explanations: undefined,
          attemptCount: 0,
          credited: undefined,
          imageStorageId: undefined,
          imageMediaType: undefined,
          imageModel: undefined,
          turnCount: 0,
          authoredTurnCount: 0,
          closingState: "active",
          closingStartedAtTurn: undefined,
          completionReason: undefined,
          openingMessageSequence: undefined,
          review: undefined,
          reviewStatus: undefined,
          reviewGenerationStartedAt: undefined,
          reviewError: undefined,
          error: undefined,
          readyAt: undefined,
          completedAt: undefined,
          updatedAt: now,
        });
        await ctx.db.patch(coachSession._id, {
          mode: "scene_description",
          sceneDescriptionSessionId: existing._id,
          accessLeaseExpiresAt: args.accessLeaseExpiresAt,
          updatedAt: now,
        });
        return { session: await ctx.db.get(existing._id), created: true };
      }
      return { session: existing, created: false };
    }

    const id = await ctx.db.insert("sceneDescriptionSessions", {
      learningProfileId: generalConversation.learningProfileId,
      chatSessionId: generalConversation._id,
      coachSessionId: coachSession._id,
      clientRequestId: args.clientRequestId,
      masteryMissionId: args.learningActivityId,
      status: "queued",
      request: args.request,
      style: args.style,
      turnCount: 0,
      authoredTurnCount: 0,
      attemptCount: 0,
      closingState: "active",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(coachSession._id, {
      mode: "scene_description",
      sceneDescriptionSessionId: id,
      accessLeaseExpiresAt: args.accessLeaseExpiresAt,
      updatedAt: now,
    });
    return { session: await ctx.db.get(id), created: true };
  },
});

const updateStatus = internalMutation({
  args: {
    id: v.id("sceneDescriptionSessions"),
    status: sceneDescriptionStatusValidator,
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (session.status === "ready") throw new ConvexError("Generated Scene is already ready");
    await ctx.db.patch(session._id, { status: args.status, updatedAt: Date.now() });
    return null;
  },
});

const complete = internalMutation({
  args: {
    id: v.id("sceneDescriptionSessions"),
    plan: sceneDescriptionPlanValidator,
    lesson: v.optional(sceneLessonValidator),
    imageStorageId: v.id("_storage"),
    imageMediaType: v.string(),
    imageModel: v.string(),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (session.status === "ready") return session;
    if (session.status === "failed") throw new ConvexError("Generated Scene cannot be completed after failure");
    const now = Date.now();
    const latestMessage = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", session.chatSessionId))
      .order("desc")
      .first();
    await ctx.db.insert("chatMessages", {
      sessionId: session.chatSessionId,
      role: "assistant",
      content: args.plan.openingQuestion,
      expression: "thinking",
      sequence: (latestMessage?.sequence ?? -1) + 1,
      createdAt: now,
    });
    await ctx.db.patch(session._id, {
      status: "ready",
      plan: args.plan,
      lesson: args.lesson,
      imageStorageId: args.imageStorageId,
      imageMediaType: args.imageMediaType,
      imageModel: args.imageModel,
      turnCount: session.turnCount ?? 0,
      authoredTurnCount: session.authoredTurnCount ?? 0,
      closingState: session.closingState ?? "active",
      openingMessageSequence: (latestMessage?.sequence ?? -1) + 1,
      error: undefined,
      readyAt: now,
      updatedAt: now,
    });
    await Promise.all([
      ctx.db.patch(session.coachSessionId, { historyVisible: true, updatedAt: now }),
      ctx.db.patch(session.chatSessionId, { updatedAt: now }),
    ]);
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["scene_description_start"],
      accessKey: `scene-description:${session.chatSessionId}:${session.clientRequestId}`,
    });
    return await ctx.db.get(session._id);
  },
});

const appendTurn = internalMutation({
  args: {
    id: v.id("sceneDescriptionSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    learnerContent: v.string(),
    coachContent: v.string(),
    coachExpression: v.optional(l2ExpressionValidator),
    quickAction: v.optional(coachQuickActionValidator),
    sceneSupport: v.optional(v.array(sceneSupportValidator)),
    learnerMove: v.optional(sceneLearnerMoveValidator),
    observations: v.optional(v.array(scenePointObservationValidator)),
    modelDirection: v.union(
      v.literal("continue"),
      v.literal("begin_closing"),
      v.literal("complete"),
    ),
    accessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (session.status !== "ready") throw new ConvexError("Scene Description Session is not active");
    const generalConversation = await ctx.db.get(session.chatSessionId);
    if (!generalConversation) throw new ConvexError("General Conversation not found");
    const existing = await getCoachTurnByClientId(ctx, generalConversation, args.clientTurnId);
    if (existing) return { ...existing, sceneDescriptionSession: session };

    const previousCoachMessage = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", session.chatSessionId))
      .order("desc")
      .first();
    const learnerMove = args.learnerMove ?? "chat";
    const teaching = advanceSceneTeaching(session.teaching, {
      turn: (session.turnCount ?? 0) + 1,
      observations: args.observations ?? [],
      learnerMove,
      learnerContent: args.learnerContent,
      previousCoachContent: previousCoachMessage?.role === "assistant" ? previousCoachMessage.content : undefined,
      support: args.sceneSupport,
      quickAction: Boolean(args.quickAction),
    });
    const lifecycle = advanceSceneDescriptionSession({
      currentTurnCount: session.turnCount ?? 0,
      length: session.request.length,
      closingStartedAtTurn: session.closingStartedAtTurn,
      modelDirection: args.modelDirection,
      hasOpenPoint: Boolean(sceneTeachingFocus(teaching)),
    });
    const turn = await appendCoachTurn(ctx, generalConversation, {
      clientTurnId: args.clientTurnId,
      expectedTurnCount: args.expectedTurnCount,
      learnerContent: args.learnerContent,
      coachContent: args.coachContent,
      coachExpression: args.coachExpression,
      quickAction: args.quickAction,
      sceneSupport: args.sceneSupport,
      accessClaimId: args.accessClaimId,
    });
    const authoredTurnCount = (session.authoredTurnCount ?? 0) + (args.quickAction ? 0 : 1);
    const attemptCount = session.attemptCount === undefined
      ? undefined
      : session.attemptCount + (learnerMove === "attempt" && !args.quickAction ? 1 : 0);

    if (lifecycle.completed) {
      await ctx.db.patch(session._id, { authoredTurnCount, attemptCount, teaching });
      const completedSession = await completeSceneDescriptionSession(ctx, {
        session: { ...session, authoredTurnCount, attemptCount, teaching },
        userId,
        reason: lifecycle.completionReason ?? "coach",
        turnCount: lifecycle.turnCount,
        closingStartedAtTurn: lifecycle.closingStartedAtTurn,
      });
      return { ...turn, sceneDescriptionSession: completedSession };
    }

    await ctx.db.patch(session._id, {
      turnCount: lifecycle.turnCount,
      authoredTurnCount,
      attemptCount,
      teaching,
      closingState: lifecycle.closingStartedAtTurn === undefined ? "active" : "winding_down",
      closingStartedAtTurn: lifecycle.closingStartedAtTurn,
      updatedAt: Date.now(),
    });
    return { ...turn, sceneDescriptionSession: await ctx.db.get(session._id) };
  },
});

const finish = mutation({
  args: { sceneDescriptionSessionId: v.id("sceneDescriptionSessions") },
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedSceneDescriptionSession(ctx, args.sceneDescriptionSessionId);
    if (session.status === "completed") return session;
    if (session.status !== "ready") throw new ConvexError("Scene Description Session is not active");
    const turnCount = session.turnCount ?? 0;
    if (!canFinishSceneDescription(session.authoredTurnCount ?? turnCount)) {
      throw new ConvexError("Reply to L2 once before finishing");
    }
    return await completeSceneDescriptionSession(ctx, {
      session,
      userId,
      reason: "learner",
      turnCount,
      closingStartedAtTurn: session.closingStartedAtTurn,
    });
  },
});

const getReviewContext = internalQuery({
  args: { id: v.id("sceneDescriptionSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    const startSequence = session.openingMessageSequence ?? 0;
    const messages = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q
        .eq("sessionId", session.chatSessionId)
        .gte("sequence", startSequence))
      .order("asc")
      .take(SCENE_DESCRIPTION_MAXIMUM_TURNS * 2 + 1);
    return { session, messages };
  },
});

const beginReview = internalMutation({
  args: { id: v.id("sceneDescriptionSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (session.status !== "completed") throw new ConvexError("Scene Description Session is not completed");
    if (session.review || !canReviewSceneDescription(session.authoredTurnCount ?? session.turnCount ?? 0)) {
      return { shouldGenerate: false, session };
    }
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
    id: v.id("sceneDescriptionSessions"),
    review: sceneDescriptionReviewValidator,
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (session.status !== "completed") throw new ConvexError("Scene Description Session is not completed");
    if (session.review) return session;
    if (args.review.termCandidates.length < 2 || args.review.termCandidates.length > 10) {
      throw new ConvexError("Scene review must include between 2 and 10 terms");
    }
    await ctx.db.patch(session._id, {
      review: args.review,
      reviewStatus: "ready",
      reviewGenerationStartedAt: undefined,
      reviewError: undefined,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(session._id);
  },
});

const failReview = internalMutation({
  args: { id: v.id("sceneDescriptionSessions"), error: v.string() },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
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

/** Less help when the learner finished everything alone; the same help while something still needed support. */
function retryDifficulty(session: Doc<"sceneDescriptionSessions">): SceneDescriptionDifficulty {
  const points = session.teaching?.points ?? [];
  if (!points.length || points.some((point) => point.status !== "independent")) return session.request.difficulty;
  return session.request.difficulty === "simple" ? "adaptive" : "challenge";
}

const retry = mutation({
  args: { sceneDescriptionSessionId: v.id("sceneDescriptionSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.sceneDescriptionSessionId);
    if (session.status !== "completed" || !session.plan || !session.imageStorageId) {
      throw new ConvexError("Completed Scene Description Session not found");
    }
    const now = Date.now();
    const { coachSessionId, generalConversationId } = await createGeneralCoachSession(
      ctx,
      session.learningProfileId,
    );
    const sceneDescriptionSessionId = await ctx.db.insert("sceneDescriptionSessions", {
      learningProfileId: session.learningProfileId,
      chatSessionId: generalConversationId,
      coachSessionId,
      clientRequestId: `retry:${session._id}:${now}`,
      status: "ready",
      request: { ...session.request, difficulty: retryDifficulty(session) },
      style: session.style,
      plan: session.plan,
      lesson: session.lesson,
      teaching: carriedSceneTeaching(session.teaching),
      imageStorageId: session.imageStorageId,
      imageMediaType: session.imageMediaType,
      imageModel: session.imageModel,
      turnCount: 0,
      authoredTurnCount: 0,
      attemptCount: 0,
      closingState: "active",
      openingMessageSequence: 0,
      createdAt: now,
      updatedAt: now,
      readyAt: now,
    });
    await ctx.db.insert("chatMessages", {
      sessionId: generalConversationId,
      role: "assistant",
      content: session.review?.retryPrompt ?? session.plan.openingQuestion,
      expression: "thinking",
      sequence: 0,
      createdAt: now,
    });
    await Promise.all([
      ctx.db.patch(coachSessionId, {
        mode: "scene_description",
        sceneDescriptionSessionId,
        historyVisible: true,
        updatedAt: now,
      }),
      ctx.db.patch(generalConversationId, { updatedAt: now }),
    ]);
    const coachSession = await ctx.db.get(coachSessionId);
    if (!coachSession) throw new ConvexError("Coach Session not found");
    return {
      coachSession: await loadCoachSessionView(ctx, coachSession),
      sceneDescriptionSession: await ctx.db.get(sceneDescriptionSessionId),
    };
  },
});

const HELP_CONTEXT_MESSAGES = 6;

/** The scene and the end of the conversation, for private help above the composer. */
const getHelpContext = internalQuery({
  args: { id: v.id("sceneDescriptionSessions"), messageId: v.optional(v.id("chatMessages")) },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    const anchor = args.messageId ? await ctx.db.get(args.messageId) : null;
    if (args.messageId && anchor?.sessionId !== session.chatSessionId) throw new ConvexError("Message not found");
    const messages = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => anchor?.sequence === undefined
        ? q.eq("sessionId", session.chatSessionId)
        : q.eq("sessionId", session.chatSessionId).lte("sequence", anchor.sequence))
      .order("desc")
      .take(HELP_CONTEXT_MESSAGES);
    return { session, messages: messages.reverse() };
  },
});

const saveLesson = internalMutation({
  args: { id: v.id("sceneDescriptionSessions"), lesson: sceneLessonValidator },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (!session.lesson) await ctx.db.patch(session._id, { lesson: args.lesson, updatedAt: Date.now() });
    return null;
  },
});

const addWords = internalMutation({
  args: { id: v.id("sceneDescriptionSessions"), words: v.array(sceneWordValidator) },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (!session.lesson) throw new ConvexError("Scene words are not ready");
    const known = new Set(session.lesson.words.map((word) => word.text.toLocaleLowerCase()));
    const added = args.words.filter((word) => {
      const key = word.text.toLocaleLowerCase();
      if (known.has(key)) return false;
      known.add(key);
      return true;
    });
    await ctx.db.patch(session._id, {
      // New words lead their group, so asking for more visibly changes the open panel.
      lesson: { ...session.lesson, words: [...added, ...session.lesson.words].slice(0, MAX_SCENE_WORDS) },
      updatedAt: Date.now(),
    });
    return null;
  },
});

const addStructureExample = internalMutation({
  args: {
    id: v.id("sceneDescriptionSessions"),
    structureName: v.string(),
    example: v.object({ text: v.string(), translation: v.string() }),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (!session.lesson) throw new ConvexError("Scene structures are not ready");
    await ctx.db.patch(session._id, {
      lesson: {
        ...session.lesson,
        structures: session.lesson.structures.map((structure) => structure.name === args.structureName
          ? { ...structure, examples: [...structure.examples, args.example].slice(0, MAX_SCENE_STRUCTURE_EXAMPLES) }
          : structure),
      },
      updatedAt: Date.now(),
    });
    return null;
  },
});

const saveExplanation = internalMutation({
  args: {
    id: v.id("sceneDescriptionSessions"),
    messageId: v.id("chatMessages"),
    explanation: sceneExplanationValidator,
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    const others = (session.explanations ?? []).filter((item) => item.messageId !== args.messageId);
    await ctx.db.patch(session._id, {
      explanations: [...others, { messageId: args.messageId, explanation: args.explanation }].slice(-MAX_SCENE_EXPLANATIONS),
      updatedAt: Date.now(),
    });
    return null;
  },
});

const fail = internalMutation({
  args: { id: v.id("sceneDescriptionSessions"), error: v.string() },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSceneDescriptionSession(ctx, args.id);
    if (session.status === "ready") return null;
    await ctx.db.patch(session._id, {
      status: "failed",
      error: args.error,
      updatedAt: Date.now(),
    });
    return null;
  },
});

export {
  get,
  getForConversation,
  createPending,
  updateStatus,
  complete,
  appendTurn,
  finish,
  retry,
  getReviewContext,
  beginReview,
  finalizeReview,
  failReview,
  fail,
  getHelpContext,
  saveLesson,
  addWords,
  addStructureExample,
  saveExplanation,
};
