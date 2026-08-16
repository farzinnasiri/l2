import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "../../_generated/server";
import {
  roleplayCoachToolTypeValidator,
  roleplayRequestValidator,
  roleplayResponseTimingValidator,
  roleplayReviewValidator,
  roleplayScenarioValidator,
} from "../../schemaValidators";
import { maybeUserId } from "../identity/interface";
import { completeLearningActivity } from "../learning_plan/evidence";
import { calculateRoleplayPaceTargetMs } from "../../../src/domains/roleplay/pace";
import { applyLearningFocusObservation } from "../learning_plan/learning_focus";
import { emitSuccess } from "../../platform/observability/wide_events";
import { markCoachResultPersisted } from "../coach_access/claims";
import { requireOwnedRoleplaySession } from "./sessions";
import { requireOwnedCoachSession } from "../coaching/sessions";

const ROLEPLAY_LIMITS = {
  defaultMessageLimit: 120,
  defaultCoachMessageLimit: 80,
};

const get = query({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const session = await ctx.db.get(args.roleplaySessionId);
    if (!session) return null;
    const profile = await ctx.db.get(session.learningProfileId);
    if (!profile || profile.userId !== userId) return null;
    return session;
  },
});

const listMessages = query({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireOwnedRoleplaySession(ctx, args.roleplaySessionId);
    const limit = Math.min(args.limit ?? ROLEPLAY_LIMITS.defaultMessageLimit, ROLEPLAY_LIMITS.defaultMessageLimit);
    const messages = await ctx.db
      .query("roleplayMessages")
      .withIndex("by_roleplaySessionId_and_sequence", (q) => q.eq("roleplaySessionId", args.roleplaySessionId))
      .order("desc")
      .take(limit);
    return messages.reverse();
  },
});

const listCoachMessages = query({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireOwnedRoleplaySession(ctx, args.roleplaySessionId);
    const limit = Math.min(args.limit ?? ROLEPLAY_LIMITS.defaultCoachMessageLimit, ROLEPLAY_LIMITS.defaultCoachMessageLimit);
    const messages = await ctx.db
      .query("roleplayCoachMessages")
      .withIndex("by_roleplaySessionId_and_createdAt", (q) => q.eq("roleplaySessionId", args.roleplaySessionId))
      .order("desc")
      .take(limit);
    return messages.reverse();
  },
});

const getSimulationPrompt = internalQuery({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
  },
  handler: async (ctx, args) => {
    await requireOwnedRoleplaySession(ctx, args.roleplaySessionId);
    return await ctx.db
      .query("roleplaySimulationPrompts")
      .withIndex("by_roleplaySessionId", (q) => q.eq("roleplaySessionId", args.roleplaySessionId))
      .unique();
  },
});

const getTurnByClientId = internalQuery({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    clientTurnId: v.string(),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.roleplaySessionId);
    const userMessage = await ctx.db
      .query("roleplayMessages")
      .withIndex("by_roleplaySessionId_and_clientTurnId", (q) =>
        q.eq("roleplaySessionId", args.roleplaySessionId).eq("clientTurnId", args.clientTurnId),
      )
      .unique();
    if (!userMessage) return null;
    const messages = await ctx.db
      .query("roleplayMessages")
      .withIndex("by_roleplaySessionId_and_turnIndex_and_sequence", (q) =>
        q.eq("roleplaySessionId", args.roleplaySessionId).eq("turnIndex", userMessage.turnIndex),
      )
      .take(5);
    return { session, messages };
  },
});

const getPromptDebug = internalQuery({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.roleplaySessionId);
    const prompt = await ctx.db
      .query("roleplaySimulationPrompts")
      .withIndex("by_roleplaySessionId", (q) => q.eq("roleplaySessionId", args.roleplaySessionId))
      .unique();
    return { session, scenario: session.scenario ?? null, prompt };
  },
});

const start = mutation({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
  },
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedRoleplaySession(ctx, args.roleplaySessionId);
    if (!session.scenario) throw new ConvexError("Roleplay scenario is not ready");
    if (session.status === "active") return session;
    if (session.status !== "ready") throw new ConvexError("Roleplay is not ready");

    const now = Date.now();
    const firstScene = session.scenario.scenes[0];
    const openerPaceTargetMs = calculateRoleplayPaceTargetMs({
      baseSeconds: session.scenario.turnTimeLimitSeconds,
      promptText: session.scenario.opener.content,
      pressure: session.request.pressure,
      difficulty: session.request.difficulty,
    });
    await ctx.db.insert("roleplayMessages", {
      roleplaySessionId: args.roleplaySessionId,
      role: "scene",
      speakerName: "Scene",
      content: firstScene?.setup ?? session.scenario.setting,
      translation: firstScene?.setupTranslation,
      sceneIndex: 0,
      turnIndex: 0,
      createdAt: now,
    });
    await ctx.db.insert("roleplayMessages", {
      roleplaySessionId: args.roleplaySessionId,
      role: "npc",
      speakerName: session.scenario.opener.speakerName,
      content: session.scenario.opener.content,
      translation: session.scenario.opener.translation,
      sceneIndex: 0,
      turnIndex: 0,
      paceTargetMs: openerPaceTargetMs,
      createdAt: now + 1,
    });
    await ctx.db.patch(args.roleplaySessionId, {
      status: "active",
      startedAt: now,
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, {
        status: "active",
        updatedAt: now,
      });
    }
    await emitSuccess(ctx, "roleplay_session_start", String(userId), {
      "roleplay.id": String(args.roleplaySessionId),
      "roleplay.difficulty": session.request.difficulty ?? "adaptive",
      "roleplay.pressure": session.request.pressure ?? "medium",
    });
    return await ctx.db.get(args.roleplaySessionId);
  },
});

const finish = mutation({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
  },
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedRoleplaySession(ctx, args.roleplaySessionId);
    if (session.status === "completed") return session;
    if (session.status !== "active") throw new ConvexError("Roleplay is not active");

    const now = Date.now();
    await ctx.db.patch(args.roleplaySessionId, {
      status: "completed",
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
    await completeLearningActivity(ctx, {
      userId,
      learningProfileId: session.learningProfileId,
      activityId: session.masteryMissionId,
      family: "production",
      launchKind: "roleplay",
      sourceKind: "roleplay_session",
      sourceId: String(session._id),
      credits: 4,
      occurredAt: now,
    });
    await emitSuccess(ctx, "roleplay_session_complete", String(userId), {
      "roleplay.id": String(args.roleplaySessionId),
      "roleplay.turn_count": session.turnCount,
    });
    return await ctx.db.get(args.roleplaySessionId);
  },
});

const createPending = internalMutation({
  args: {
    coachSessionId: v.id("coachSessions"),
    request: roleplayRequestValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    accessLeaseExpiresAt: v.optional(v.number()),
    retryIncomplete: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) throw new ConvexError("General conversation not found");
    const existing = await ctx.db.query("roleplaySessions")
      .withIndex("by_chatSessionId_and_clientRequestId", (q) => q.eq("chatSessionId", generalConversation._id).eq("clientRequestId", args.clientRequestId))
      .unique();
    if (existing) {
      if (
        args.retryIncomplete
        && (existing.status === "draft" || existing.status === "failed")
      ) {
        await ctx.db.patch(existing._id, {
          status: "draft",
          error: undefined,
          updatedAt: Date.now(),
        });
        return { item: await ctx.db.get(existing._id), created: true };
      }
      return { item: existing, created: false };
    }

    const now = Date.now();
    const id = await ctx.db.insert("roleplaySessions", {
      learningProfileId: generalConversation.learningProfileId,
      chatSessionId: generalConversation._id,
      clientRequestId: args.clientRequestId,
      status: "draft",
      request: args.request,
      masteryMissionId: args.learningActivityId,
      currentSceneIndex: 0,
      turnCount: 0,
      maxTurns: 8,
      createdAt: now,
      updatedAt: now,
      startedAt: null,
      completedAt: null,
    });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      learningProfileId: generalConversation.learningProfileId,
      mode: "roleplay",
      historyVisible: false,
      generalConversationId: generalConversation._id,
      roleplaySessionId: id,
      appointmentOccurrenceId: args.appointmentOccurrenceId,
      accessLeaseExpiresAt: args.accessLeaseExpiresAt,
      status: "active",
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(id, { coachSessionId });
    return { item: await ctx.db.get(id), created: true };
  },
});

const completeScenario = internalMutation({
  args: {
    id: v.id("roleplaySessions"),
    scenario: roleplayScenarioValidator,
    prompt: v.object({
      model: v.string(),
      promptCompilerInput: v.string(),
      simulationPrompt: v.string(),
    }),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.id);
    if (session.status !== "draft") throw new ConvexError("Roleplay scenario cannot be replaced");
    const now = Date.now();
    const existingPrompt = await ctx.db
      .query("roleplaySimulationPrompts")
      .withIndex("by_roleplaySessionId", (q) => q.eq("roleplaySessionId", args.id))
      .unique();
    if (existingPrompt) {
      await ctx.db.patch(existingPrompt._id, {
        model: args.prompt.model,
        promptCompilerInput: args.prompt.promptCompilerInput,
        simulationPrompt: args.prompt.simulationPrompt,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("roleplaySimulationPrompts", {
        roleplaySessionId: args.id,
        model: args.prompt.model,
        promptCompilerInput: args.prompt.promptCompilerInput,
        simulationPrompt: args.prompt.simulationPrompt,
        createdAt: now,
        updatedAt: now,
      });
    }
    await ctx.db.patch(args.id, {
      status: "ready",
      scenario: args.scenario,
      maxTurns: args.scenario.maxTurns,
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, { historyVisible: true, updatedAt: now });
    }
    await ctx.db.patch(session.chatSessionId, { updatedAt: now });
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["roleplay_start"],
      accessKey: `roleplay-start:${session.chatSessionId}:${session.clientRequestId ?? ""}`,
    });
    return await ctx.db.get(args.id);
  },
});

const appendTurn = internalMutation({
  args: {
    id: v.id("roleplaySessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    userContent: v.string(),
    npcMessages: v.array(v.object({
      speakerName: v.string(),
      content: v.string(),
      translation: v.string(),
    })),
    sceneEvent: v.optional(v.string()),
    sceneEventTranslation: v.optional(v.string()),
    nextSceneIndex: v.number(),
    completed: v.boolean(),
    graceTurns: v.optional(v.number()),
    responseTiming: v.optional(roleplayResponseTimingValidator),
    nextPaceTargetMs: v.optional(v.number()),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.id);
    if (session.status !== "active") throw new ConvexError("Roleplay is not active");
    const existing = await ctx.db
      .query("roleplayMessages")
      .withIndex("by_roleplaySessionId_and_clientTurnId", (q) =>
        q.eq("roleplaySessionId", args.id).eq("clientTurnId", args.clientTurnId),
      )
      .unique();
    if (existing) {
      const messages = await ctx.db
        .query("roleplayMessages")
        .withIndex("by_roleplaySessionId_and_turnIndex_and_sequence", (q) =>
          q.eq("roleplaySessionId", args.id).eq("turnIndex", existing.turnIndex),
        )
        .take(5);
      await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
        learningProfileId: session.learningProfileId,
        capabilities: ["roleplay_turn"],
        accessKey: `roleplay-turn:${session._id}:${args.clientTurnId}`,
      });
      return { session, messages };
    }
    if (session.turnCount !== args.expectedTurnCount) {
      throw new ConvexError("ROLEPLAY_TURN_CONFLICT");
    }
    const graceTurns = Math.max(0, args.graceTurns ?? 2);
    const hardCap = session.maxTurns + graceTurns;
    if (session.turnCount >= hardCap) throw new ConvexError("Roleplay turn limit reached");

    const now = Date.now();
    const nextTurn = session.turnCount + 1;
    const latestMessage = await ctx.db
      .query("roleplayMessages")
      .withIndex("by_roleplaySessionId_and_sequence", (q) => q.eq("roleplaySessionId", args.id))
      .order("desc")
      .first();
    let sequence = (latestMessage?.sequence ?? -1) + 1;
    const createdIds = [];
    createdIds.push(await ctx.db.insert("roleplayMessages", {
      roleplaySessionId: args.id,
      role: "user",
      speakerName: "You",
      content: args.userContent,
      sceneIndex: session.currentSceneIndex,
      turnIndex: nextTurn,
      sequence: sequence++,
      clientTurnId: args.clientTurnId,
      responseTiming: args.responseTiming,
      createdAt: now,
    }));
    if (args.sceneEvent) {
      createdIds.push(await ctx.db.insert("roleplayMessages", {
        roleplaySessionId: args.id,
        role: "scene",
        speakerName: "Scene",
        content: args.sceneEvent,
        translation: args.sceneEventTranslation,
        sceneIndex: args.nextSceneIndex,
        turnIndex: nextTurn,
        sequence: sequence++,
        createdAt: now,
      }));
    }
    for (const [messageIndex, message] of args.npcMessages.entries()) {
      createdIds.push(await ctx.db.insert("roleplayMessages", {
        roleplaySessionId: args.id,
        role: "npc",
        speakerName: message.speakerName,
        content: message.content,
        translation: message.translation,
        sceneIndex: args.nextSceneIndex,
        turnIndex: nextTurn,
        sequence: sequence++,
        ...(messageIndex === args.npcMessages.length - 1 && args.nextPaceTargetMs
          ? { paceTargetMs: args.nextPaceTargetMs }
          : {}),
        createdAt: now,
      }));
    }

    const completed = args.completed || nextTurn >= hardCap;
    await ctx.db.patch(args.id, {
      turnCount: nextTurn,
      currentSceneIndex: args.nextSceneIndex,
      status: completed ? "completed" : "active",
      completedAt: completed ? now : session.completedAt,
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, {
        turnCount: nextTurn,
        status: completed ? "completed" : "active",
        completedAt: completed ? now : undefined,
        updatedAt: now,
      });
    }
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["roleplay_turn"],
      accessKey: `roleplay-turn:${session._id}:${args.clientTurnId}`,
    });

    return {
      session: await ctx.db.get(args.id),
      messages: await Promise.all(createdIds.map((id) => ctx.db.get(id))),
    };
  },
});

const appendCoachTurn = internalMutation({
  args: {
    id: v.id("roleplaySessions"),
    userContent: v.string(),
    coachContent: v.string(),
    toolType: v.optional(roleplayCoachToolTypeValidator),
    helpedBeforeTurnIndex: v.optional(v.number()),
    clientMessageId: v.string(),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.id);
    const existing = await ctx.db.query("roleplayCoachMessages")
      .withIndex("by_roleplaySessionId_and_clientMessageId", (q) => q.eq("roleplaySessionId", args.id).eq("clientMessageId", args.clientMessageId))
      .unique();
    if (existing) {
      const coachMessage = await ctx.db.query("roleplayCoachMessages")
        .withIndex("by_roleplaySessionId_and_replyToClientMessageId", (q) =>
          q.eq("roleplaySessionId", args.id).eq("replyToClientMessageId", args.clientMessageId),
        )
        .unique();
      await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
        learningProfileId: session.learningProfileId,
        capabilities: ["roleplay_coach_help"],
        accessKey: `roleplay-coach:${session._id}:${args.clientMessageId}`,
      });
      return { userMessage: existing, coachMessage };
    }
    if (session.status !== "active" && session.status !== "completed") throw new ConvexError("Coach is unavailable for this roleplay");
    const now = Date.now();
    const userMessageId = await ctx.db.insert("roleplayCoachMessages", {
      roleplaySessionId: args.id,
      role: "user",
      content: args.userContent,
      toolType: args.toolType,
      helpedBeforeTurnIndex: args.helpedBeforeTurnIndex,
      clientMessageId: args.clientMessageId,
      createdAt: now,
    });
    const coachMessageId = await ctx.db.insert("roleplayCoachMessages", {
      roleplaySessionId: args.id,
      role: "coach",
      content: args.coachContent,
      toolType: args.toolType,
      helpedBeforeTurnIndex: args.helpedBeforeTurnIndex,
      replyToClientMessageId: args.clientMessageId,
      createdAt: now + 1,
    });
    await ctx.db.patch(args.id, { updatedAt: now });
    if (session.coachSessionId) await ctx.db.patch(session.coachSessionId, { updatedAt: now });
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["roleplay_coach_help"],
      accessKey: `roleplay-coach:${session._id}:${args.clientMessageId}`,
    });
    return {
      userMessage: await ctx.db.get(userMessageId),
      coachMessage: await ctx.db.get(coachMessageId),
    };
  },
});

const getCoachTurnByClientId = internalQuery({
  args: { roleplaySessionId: v.id("roleplaySessions"), clientMessageId: v.string() },
  handler: async (ctx, args) => {
    await requireOwnedRoleplaySession(ctx, args.roleplaySessionId);
    const userMessage = await ctx.db.query("roleplayCoachMessages")
      .withIndex("by_roleplaySessionId_and_clientMessageId", (q) => q.eq("roleplaySessionId", args.roleplaySessionId).eq("clientMessageId", args.clientMessageId))
      .unique();
    if (!userMessage) return null;
    const coachMessage = await ctx.db.query("roleplayCoachMessages")
      .withIndex("by_roleplaySessionId_and_replyToClientMessageId", (q) =>
        q.eq("roleplaySessionId", args.roleplaySessionId).eq("replyToClientMessageId", args.clientMessageId),
      )
      .unique();
    return { userMessage, coachMessage };
  },
});

const beginReview = internalMutation({
  args: { id: v.id("roleplaySessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.id);
    if (session.status !== "completed") throw new ConvexError("Roleplay is not completed");
    if (session.review) return { shouldGenerate: false, session };
    const now = Date.now();
    const leaseIsFresh = session.reviewStatus === "generating"
      && session.reviewGenerationStartedAt !== undefined
      && now - session.reviewGenerationStartedAt < 5 * 60_000;
    if (leaseIsFresh) return { shouldGenerate: false, session };
    await ctx.db.patch(args.id, {
      reviewStatus: "generating",
      reviewGenerationStartedAt: now,
      reviewError: undefined,
      updatedAt: now,
    });
    return { shouldGenerate: true, session: await ctx.db.get(args.id) };
  },
});

const finalizeReview = internalMutation({
  args: {
    id: v.id("roleplaySessions"),
    review: roleplayReviewValidator,
    observation: v.union(v.object({
      learningFocusId: v.optional(v.id("learningActions")),
      canonicalIssue: v.string(),
      title: v.string(),
      detail: v.string(),
      evidence: v.string(),
    }), v.null()),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.id);
    if (session.status !== "completed") throw new ConvexError("Roleplay is not completed");
    if (session.review) return session;
    const nextActions = await applyLearningFocusObservation(ctx, {
      roleplaySessionId: args.id,
      observation: args.observation,
    });
    const review = { ...args.review, nextActions };
    const now = Date.now();
    await ctx.db.patch(args.id, {
      review,
      reviewStatus: "ready",
      reviewGenerationStartedAt: undefined,
      reviewError: undefined,
      updatedAt: now,
    });
    if (session.coachSessionId) await ctx.db.patch(session.coachSessionId, { updatedAt: now });
    return await ctx.db.get(args.id);
  },
});

const failReview = internalMutation({
  args: { id: v.id("roleplaySessions"), error: v.string() },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.id);
    if (session.review) return session;
    await ctx.db.patch(args.id, {
      reviewStatus: "failed",
      reviewGenerationStartedAt: undefined,
      reviewError: args.error,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(args.id);
  },
});

const fail = internalMutation({
  args: {
    id: v.id("roleplaySessions"),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.id);
    if (session.status !== "draft") return session;
    const now = Date.now();
    await ctx.db.patch(args.id, {
      status: "failed",
      error: args.error,
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, { status: "completed", completedAt: now, updatedAt: now });
    }
    return await ctx.db.get(args.id);
  },
});

export {
  get,
  listMessages,
  listCoachMessages,
  getSimulationPrompt,
  getTurnByClientId,
  getPromptDebug,
  start,
  finish,
  createPending,
  completeScenario,
  appendTurn,
  appendCoachTurn,
  getCoachTurnByClientId,
  beginReview,
  finalizeReview,
  failReview,
  fail,
};
