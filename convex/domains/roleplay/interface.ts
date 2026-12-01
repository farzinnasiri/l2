import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, query, type MutationCtx } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";
import {
  roleplayChannelValidator,
  roleplayCoachToolTypeValidator,
  roleplayExerciseRefValidator,
  roleplayMessageAnnotationValidator,
  roleplayMessageInputValidator,
  roleplayMessageSupportFlagsValidator,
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
import { authoredChallengeByKey } from "../../../src/domains/challenges/packs";

const ROLEPLAY_LIMITS = {
  defaultMessageLimit: 120,
  defaultCoachMessageLimit: 80,
};

const setupOptions = {
  channel: v.optional(roleplayChannelValidator),
  exerciseRef: v.optional(roleplayExerciseRefValidator),
  briefGoals: v.optional(v.array(v.string())),
  retryOfSessionId: v.optional(v.id("roleplaySessions")),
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
    return {
      ...session,
      channel: session.channel ?? "in_person" as const,
      greetingAudioUrl: session.greetingAudioStorageId
        ? await ctx.storage.getUrl(session.greetingAudioStorageId)
        : null,
    };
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
    ...setupOptions,
  },
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedRoleplaySession(ctx, args.roleplaySessionId);
    const channel = session.channel ?? "in_person";
    const briefGoals = args.briefGoals?.slice(0, 3);
    if (
      (args.channel !== undefined && args.channel !== channel)
      || (args.retryOfSessionId !== undefined && args.retryOfSessionId !== session.retryOfSessionId)
      || (args.exerciseRef && Object.entries(args.exerciseRef).some(([key, value]) =>
        session.exerciseRef?.[key as keyof NonNullable<typeof session.exerciseRef>] !== value))
      || (briefGoals && (briefGoals.length !== session.briefGoals?.length
        || briefGoals.some((goal, index) => goal !== session.briefGoals?.[index])))
    ) {
      throw new ConvexError("Roleplay setup does not match the prepared scenario");
    }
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
      ...(session.turnCount === 0 ? {
        review: undefined,
        reviewStatus: "ready" as const,
        reviewGenerationStartedAt: undefined,
        reviewError: undefined,
      } : {}),
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, {
        status: "completed",
        completedAt: now,
        updatedAt: now,
      });
    }
    if (session.turnCount > 0) await completeLearningActivity(ctx, {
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
    ...setupOptions,
  },
  handler: async (ctx, args) => {
    const { generalConversation, learningProfile } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation || generalConversation.learningProfileId !== learningProfile._id) {
      throw new ConvexError("General conversation not found");
    }
    if (args.retryOfSessionId) {
      const priorSession = await ctx.db.get(args.retryOfSessionId);
      if (priorSession?.learningProfileId !== learningProfile._id) {
        throw new ConvexError("Roleplay retry source not found");
      }
    }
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
    const channel = args.channel ?? args.request.channel ?? "in_person";
    const exerciseRef = args.exerciseRef ?? args.request.exerciseRef;
    const id = await ctx.db.insert("roleplaySessions", {
      learningProfileId: generalConversation.learningProfileId,
      chatSessionId: generalConversation._id,
      clientRequestId: args.clientRequestId,
      status: "draft",
      channel,
      exerciseRef,
      briefGoals: args.briefGoals?.slice(0, 3),
      retryOfSessionId: args.retryOfSessionId,
      request: { ...args.request, channel, exerciseRef },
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
    briefGoals: v.optional(v.array(v.string())),
    greetingAudioStorageId: v.optional(v.id("_storage")),
    greetingAudioVoice: v.optional(v.string()),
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
      briefGoals: session.briefGoals?.length ? session.briefGoals : args.briefGoals?.slice(0, 3),
      greetingAudioStorageId: args.greetingAudioStorageId,
      greetingAudioVoice: args.greetingAudioVoice,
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
    actualInput: v.optional(roleplayMessageInputValidator),
    supportFlags: v.optional(roleplayMessageSupportFlagsValidator),
    heardThroughMs: v.optional(v.number()),
    voiceStyleCue: v.optional(v.string()),
    nextPaceTargetMs: v.optional(v.number()),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedRoleplaySession(ctx, args.id);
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
    if (session.status !== "active") throw new ConvexError("Roleplay is not active");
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
      actualInput: args.actualInput,
      supportFlags: args.supportFlags,
      heardThroughMs: args.heardThroughMs,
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
      ...(args.voiceStyleCue ? { voiceStyleCue: args.voiceStyleCue } : {}),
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
    if (!await hasConfirmedLearnerReply(ctx, session._id)) {
      return { shouldGenerate: false, session: await completeUnassessedRoleplay(ctx, session) };
    }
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

async function hasConfirmedLearnerReply(ctx: MutationCtx, id: Id<"roleplaySessions">) {
  const messages = await ctx.db.query("roleplayMessages")
    .withIndex("by_roleplaySessionId_and_sequence", (q) => q.eq("roleplaySessionId", id))
    .order("desc")
    .take(ROLEPLAY_LIMITS.defaultMessageLimit);
  return messages.some((message) => message.role === "user" && Boolean(message.content.trim()));
}

async function completeUnassessedRoleplay(ctx: MutationCtx, session: Doc<"roleplaySessions">) {
  await ctx.db.patch(session._id, {
    review: undefined,
    reviewStatus: "ready",
    reviewGenerationStartedAt: undefined,
    reviewError: undefined,
    updatedAt: Date.now(),
  });
  return await ctx.db.get(session._id);
}

type TurnAnnotation = NonNullable<Doc<"roleplayMessages">["annotations"]>[number];

function roleplayOutcomeSupport(
  turns: Doc<"roleplayMessages">[],
  usedCoach: boolean,
): Doc<"learnerOutcomes">["support"] {
  const flags = turns.map((turn) => turn.supportFlags);
  if (flags.some((flag) => flag?.usedSuggestion)) return "model";
  if (usedCoach || flags.some((flag) => flag?.usedTranslation)
    || turns.some((turn) => turn.responseTiming?.usedCoach || turn.responseTiming?.usedTranslation)) return "hint";
  if (flags.some((flag) => flag?.transcriptVisible || flag?.editedTranscript)) return "transcript";
  if (flags.some((flag) => flag?.replayed)) return "replay";
  return flags.every((flag) => flag !== undefined) ? "none" : "unknown";
}

async function recordRoleplayOutcome(
  ctx: MutationCtx,
  session: Doc<"roleplaySessions">,
  exercise: NonNullable<Doc<"roleplaySessions">["exerciseRef"]>,
  annotations: ReadonlyMap<Id<"roleplayMessages">, TurnAnnotation[]>,
  now: number,
) {
  const messages = await ctx.db.query("roleplayMessages")
    .withIndex("by_roleplaySessionId_and_sequence", (q) => q.eq("roleplaySessionId", session._id))
    .order("desc")
    .take(ROLEPLAY_LIMITS.defaultMessageLimit);
  const turns = messages.filter((message) => message.role === "user");
  const criterionFor = (turn: Doc<"roleplayMessages">) =>
    annotations.get(turn._id)?.find((annotation) => annotation.criterionKey === exercise.criterionKey);
  const evidence = turns.find((turn) => criterionFor(turn)) ?? turns[0];
  // The ledger requires a response modality and a real learner turn.
  if (!evidence?.actualInput) return;

  const coachMessages = await ctx.db.query("roleplayCoachMessages")
    .withIndex("by_roleplaySessionId_and_createdAt", (q) => q.eq("roleplaySessionId", session._id))
    .order("desc")
    .take(ROLEPLAY_LIMITS.defaultCoachMessageLimit);
  const learnerTurnIndexes = new Set(turns.map((turn) => turn.turnIndex));
  const usedCoach = coachMessages.some((message) =>
    message.role === "coach" && message.helpedBeforeTurnIndex !== undefined
    && learnerTurnIndexes.has(message.helpedBeforeTurnIndex));
  const judgment = criterionFor(evidence)?.judgment;
  const evidenceKey = `roleplay:${session._id}:${exercise.criterionKey}`;
  const observation = {
    learningProfileId: session.learningProfileId,
    outcomeKey: exercise.outcomeKey,
    rubricVersion: exercise.rubricVersion,
    source: "roleplay",
    sourceSessionId: session._id,
    sourceTurnId: evidence._id,
    criterionKey: exercise.criterionKey,
    variantKey: exercise.variantKey,
    attemptedAt: evidence.createdAt,
    promptModality: session.channel === "call" ? "audio" : "written",
    responseModality: evidence.actualInput === "transcribed" ? "spoken" : "typed",
    support: roleplayOutcomeSupport(turns, usedCoach),
    result: judgment === "worked" ? "met" : judgment === "try_again" ? "missed" : "uncertain",
    evidenceKey,
    recordedAt: now,
  } satisfies Omit<Doc<"learnerOutcomes">, "_id" | "_creationTime">;
  const existing = await ctx.db.query("learnerOutcomes")
    .withIndex("by_learningProfileId_and_evidenceKey", (q) =>
      q.eq("learningProfileId", session.learningProfileId).eq("evidenceKey", evidenceKey))
    .unique();
  if (existing) await ctx.db.patch(existing._id, observation);
  else await ctx.db.insert("learnerOutcomes", observation);

  if (exercise.challengeKey && observation.result === "met") {
    const challenge = authoredChallengeByKey(exercise.challengeKey);
    const step = challenge?.steps.find((entry) =>
      entry.outcomeKey === exercise.outcomeKey && entry.criterionKey === exercise.criterionKey);
    if (challenge && step) {
      const enrollment = await ctx.db.query("challengeEnrollments")
        .withIndex("by_learningProfileId_and_challengeKey", (q) =>
          q.eq("learningProfileId", session.learningProfileId).eq("challengeKey", challenge.challengeKey))
        .unique();
      if (enrollment && enrollment.status === "active") {
        const sourceAttemptKey = `roleplay:${session._id}`;
        const existingResult = await ctx.db.query("challengeStepResults")
          .withIndex("by_enrollmentId_and_stepKey_and_sourceAttemptKey", (q) =>
            q.eq("enrollmentId", enrollment._id).eq("stepKey", step.stepKey).eq("sourceAttemptKey", sourceAttemptKey))
          .unique();
        if (!existingResult) {
          await ctx.db.insert("challengeStepResults", {
            learningProfileId: session.learningProfileId,
            enrollmentId: enrollment._id,
            challengeKey: challenge.challengeKey,
            stepKey: step.stepKey,
            sourceAttemptKey,
            criterionKeys: [exercise.criterionKey],
            completedAt: now,
          });
          if (enrollment.currentStepKey === step.stepKey) {
            const ordered = [...challenge.steps].sort((a, b) => a.order - b.order);
            const idx = ordered.findIndex((entry) => entry.stepKey === step.stepKey);
            const nextStep = idx >= 0 ? ordered[idx + 1] : undefined;
            await ctx.db.patch(enrollment._id, nextStep
              ? { currentStepKey: nextStep.stepKey, revision: enrollment.revision + 1, updatedAt: now }
              : { status: "completed", completedAt: now, revision: enrollment.revision + 1, updatedAt: now });
          }
        }
      }
    }
  }
}

const finalizeReview = internalMutation({
  args: {
    id: v.id("roleplaySessions"),
    review: roleplayReviewValidator,
    turnAnnotations: v.optional(v.array(roleplayMessageAnnotationValidator.omit("reviewerVersion").extend({
      messageId: v.id("roleplayMessages"),
    }))),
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
    if (!await hasConfirmedLearnerReply(ctx, session._id)) {
      return await completeUnassessedRoleplay(ctx, session);
    }
    const annotations = new Map<Id<"roleplayMessages">, TurnAnnotation[]>();
    for (const { messageId, ...annotation } of args.turnAnnotations ?? []) {
      const message = await ctx.db.get(messageId);
      if (!message || message.roleplaySessionId !== session._id || message.role !== "user") {
        throw new ConvexError("Review annotation must cite a learner message from this roleplay");
      }
      if (annotation.excerpt !== undefined && !message.content.includes(annotation.excerpt)) {
        throw new ConvexError("Review annotation excerpt does not match the learner message");
      }
      const turnAnnotations = annotations.get(messageId) ?? [];
      if (turnAnnotations.length >= 2) {
        throw new ConvexError("A learner message can have at most two review annotations");
      }
      turnAnnotations.push({ ...annotation, reviewerVersion: 1 });
      annotations.set(messageId, turnAnnotations);
    }
    if (session.review) return session;
    const now = Date.now();
    for (const [messageId, turnAnnotations] of annotations) {
      await ctx.db.patch(messageId, { annotations: turnAnnotations });
    }
    if (session.exerciseRef) {
      await recordRoleplayOutcome(ctx, session, session.exerciseRef, annotations, now);
    }
    const nextActions = await applyLearningFocusObservation(ctx, {
      roleplaySessionId: args.id,
      observation: args.observation,
    });
    const review = { ...args.review, nextActions };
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
