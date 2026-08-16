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
  SCENE_DESCRIPTION_MINIMUM_TURNS,
  advanceSceneDescriptionSession,
  canFinishSceneDescription,
} from "../../../src/domains/scene-description/policy";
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
  await ctx.db.patch(input.session._id, {
    status: "completed",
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
  await emitSuccess(ctx, "scene_description_session_complete", String(input.userId), {
    "scene.id": String(input.session._id),
    "scene.turn_count": input.turnCount,
    "scene.completion_reason": input.reason,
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
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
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
          appointmentOccurrenceId: args.appointmentOccurrenceId,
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
      closingState: "active",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(coachSession._id, {
      mode: "scene_description",
      sceneDescriptionSessionId: id,
      appointmentOccurrenceId: args.appointmentOccurrenceId,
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

    const lifecycle = advanceSceneDescriptionSession({
      currentTurnCount: session.turnCount ?? 0,
      closingStartedAtTurn: session.closingStartedAtTurn,
      modelDirection: args.modelDirection,
    });
    const turn = await appendCoachTurn(ctx, generalConversation, {
      clientTurnId: args.clientTurnId,
      expectedTurnCount: args.expectedTurnCount,
      learnerContent: args.learnerContent,
      coachContent: args.coachContent,
      coachExpression: args.coachExpression,
      quickAction: args.quickAction,
      accessClaimId: args.accessClaimId,
    });
    const authoredTurnCount = (session.authoredTurnCount ?? 0) + (args.quickAction ? 0 : 1);

    if (lifecycle.completed) {
      await ctx.db.patch(session._id, { authoredTurnCount });
      const completedSession = await completeSceneDescriptionSession(ctx, {
        session,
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
    if (!canFinishSceneDescription(turnCount)) {
      throw new ConvexError(`Finish is available after ${SCENE_DESCRIPTION_MINIMUM_TURNS} Coach Turns`);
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
      request: session.request,
      style: session.style,
      plan: session.plan,
      imageStorageId: session.imageStorageId,
      imageMediaType: session.imageMediaType,
      imageModel: session.imageModel,
      turnCount: 0,
      authoredTurnCount: 0,
      closingState: "active",
      openingMessageSequence: 0,
      createdAt: now,
      updatedAt: now,
      readyAt: now,
    });
    await ctx.db.insert("chatMessages", {
      sessionId: generalConversationId,
      role: "assistant",
      content: session.plan.openingQuestion,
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
};
