"use node";

import { ConvexError, v } from "convex/values";
import { action, type ActionCtx } from "../../_generated/server";
import { api, internal } from "../../_generated/api";
import {
  learningTargetValidator,
  roleplayChannelValidator,
  roleplayDifficultyValidator,
  roleplayCastModeValidator,
  roleplayExerciseRefValidator,
  roleplayMessageInputValidator,
  roleplayMessageSupportFlagsValidator,
  roleplayPressureValidator,
} from "../../schemaValidators";
import { generateRoleplayScenario } from "./prompts/scenario.prompt";
import { compileRoleplaySimulationPrompt } from "./prompts/character.prompt";
import { generateRoleplayTurn } from "./prompts/turn.prompt";
import {
  generateRoleplayCoachReply,
  generateRoleplaySituationReading,
  type RoleplayCoachToolType,
} from "./prompts/coach.prompt";
import { generateRoleplaySuggestion } from "./prompts/suggestion.prompt";
import { generateRoleplayReview } from "./prompts/review.prompt";
import {
  calculateRoleplayPaceTargetMs,
  normalizeRoleplayResponseTiming,
  summarizeRoleplayPace,
} from "../../../shared/roleplay/pace";
import { buildStableCoachContext } from "../coaching/prompts/stack";
import type { Doc, Id } from "../../_generated/dataModel";
import type { RoleplayScenario } from "../../../shared/roleplay/model";
import type { RoleplayRuntimeMessage } from "./prompts/turn.prompt";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import {
  boundedText,
  MAX_CHAT_MESSAGE_CHARACTERS,
  requireAiAccess,
} from "../../platform/ai/access";
import { calculateRoleplayReviewScore } from "./policy";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { generateSpeechWav } from "../../platform/ai/speech";

type StoredLearningFocus = {
  id: Id<"learningActions">;
  canonicalIssue: string;
  title: string;
  detail: string;
  count: number;
};

type SentRoleplayTurn = {
  session: Doc<"roleplaySessions"> | null;
  messages: (Doc<"roleplayMessages"> | null)[];
  voiceStyleCue?: string;
};

const ROLEPLAY_GRACE_TURNS = 2;
const ROLEPLAY_GREETING_VOICE = "female-1";

const situationSuggestionModeValidator = v.union(
  v.literal("surprise"),
  v.literal("remix"),
  v.literal("shape"),
);

const activeRoleplayCoachToolTypeValidator = v.union(
  v.literal("review_summary"),
  v.literal("retry_plan"),
);

function latestRoleplayPromptText(messages: Doc<"roleplayMessages">[]) {
  const promptParts: string[] = [];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role === "user") break;
    if (message.role === "npc" || message.role === "scene") {
      promptParts.unshift(message.content);
    }
  }
  return promptParts.join("\n");
}

function requireScenario(session: Doc<"roleplaySessions">): RoleplayScenario {
  if (!session.scenario) throw new ConvexError("Roleplay scenario is not ready");
  return session.scenario as RoleplayScenario;
}

function toRuntimeMessages(messages: Doc<"roleplayMessages">[]): RoleplayRuntimeMessage[] {
  return messages.map((message) => ({
    role: message.role,
    speakerName: message.speakerName,
    content: message.content,
    sceneIndex: message.sceneIndex,
    turnIndex: message.turnIndex,
  }));
}

const generateScenario = action({
  args: {
    coachSessionId: v.id("coachSessions"),
    situation: v.string(),
    learningFocus: v.optional(learningTargetValidator),
    pressure: roleplayPressureValidator,
    difficulty: v.optional(roleplayDifficultyValidator),
    castMode: roleplayCastModeValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
    channel: v.optional(roleplayChannelValidator),
    exerciseRef: v.optional(roleplayExerciseRefValidator),
    briefGoals: v.optional(v.array(v.string())),
    retryOfSessionId: v.optional(v.id("roleplaySessions")),
  },
  handler: async (ctx, args): Promise<Doc<"roleplaySessions"> | null> => {
    const launchContext = await ctx.runQuery(internal.domains.coaching.interface.getLaunchContext, {
      coachSessionId: args.coachSessionId,
    });
    const generalConversationId = launchContext.generalConversationId;
    const learningProfile = await ctx.runQuery(internal.domains.coaching.general_conversations_interface.getLearningProfile, {
      generalConversationId,
    });
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: learningProfile._id,
      capability: "roleplay_start",
      accessKey: `roleplay-start:${generalConversationId}:${args.clientRequestId}`,
    });
    const profile = reservation.profile;
    const language = LANGUAGES[learningProfile.language].label;
    const event = createConvexWideEvent("roleplay_scenario_generate")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("request.language", language)
      .set("request.pressure", args.pressure)
      .set("request.cast_mode", args.castMode)
      .set("roleplay.channel", args.channel ?? "in_person")
      .set("request.learning_focus", args.learningFocus?.id ?? "none")
      .startTiming("total");
    let pending: Doc<"roleplaySessions"> | null = null;
    let greetingAudioStorageId: Id<"_storage"> | undefined;
    try {
      const situation = boundedText(args.situation, "Situation", 1200);
      const learningFocus = args.learningFocus ? {
        id: boundedText(args.learningFocus.id, "Learning focus id", 120),
        categoryId: boundedText(args.learningFocus.categoryId, "Learning focus category", 120),
        label: boundedText(args.learningFocus.label, "Learning focus label", 200),
        outcome: boundedText(args.learningFocus.outcome, "Learning focus outcome", 600),
        strategy: args.learningFocus.strategy,
      } : undefined;
      const pendingResult = await ctx.runMutation(internal.domains.roleplay.interface.createPending, {
        coachSessionId: args.coachSessionId,
        clientRequestId: args.clientRequestId,
        request: {
          situation,
          ...(learningFocus ? { learningFocus } : {}),
          pressure: args.pressure,
          ...(args.difficulty ? { difficulty: args.difficulty } : {}),
          castMode: args.castMode,
          language,
        },
        learningActivityId: args.learningActivityId,
        channel: args.channel,
        exerciseRef: args.exerciseRef,
        briefGoals: args.briefGoals,
        retryOfSessionId: args.retryOfSessionId,
        accessLeaseExpiresAt: reservation.leaseExpiresAt,
        retryIncomplete: reservation.acquired,
      });
      pending = pendingResult.item as Doc<"roleplaySessions"> | null;
      if (!pending) throw new Error("Failed to create roleplay session.");
      if (!pendingResult.created) {
        if (
          pending.status === "ready"
          || pending.status === "active"
          || pending.status === "completed"
        ) {
          await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, {
            accessKey: `roleplay-start:${generalConversationId}:${args.clientRequestId}`,
          });
        }
        return pending;
      }
      const activePending = pending;
      const prior = activePending.retryOfSessionId
        ? await ctx.runQuery(api.domains.roleplay.interface.get, { roleplaySessionId: activePending.retryOfSessionId })
        : null;
      const retryContext = prior?.scenario
        ? prior.scenario.scenes.map((scene) => `${scene.setup} ${scene.successCriteria.join(" ")}`).join("\n")
        : undefined;
      const generationInput = {
        ...activePending.request,
        channel: activePending.channel ?? "in_person" as const,
        exerciseRef: activePending.exerciseRef,
        briefGoals: activePending.briefGoals,
        retryContext,
      };
      const { scenario, prompt, briefGoals } = await withL2AiTrace(ctx, {
        actorId: String(profile._id),
        feature: "roleplay_setup",
        sessionId: String(activePending._id),
        properties: {
          "roleplay.pressure": args.pressure,
          "roleplay.cast_mode": args.castMode,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        const { briefGoals, ...scenario } = await generateRoleplayScenario(profile, generationInput);
        const prompt = await compileRoleplaySimulationPrompt(profile, scenario, generationInput);
        return { scenario, prompt, briefGoals };
      });

      if (activePending.channel === "call") {
        event.startTiming("greeting_audio");
        try {
          const bytes = await generateSpeechWav(scenario.opener.content, {
            voiceId: ROLEPLAY_GREETING_VOICE,
            instructions: `Speak naturally in ${generationInput.language} as if answering the phone. Keep the delivery crisp and conversational.`,
          });
          const audioBuffer = new ArrayBuffer(bytes.byteLength);
          new Uint8Array(audioBuffer).set(bytes);
          greetingAudioStorageId = await ctx.storage.store(new Blob([audioBuffer], { type: "audio/wav" }));
          event.set("roleplay.greeting_audio", "stored");
        } catch {
          event.set("roleplay.greeting_audio", "failed");
        } finally {
          event.endTiming("greeting_audio");
        }
      }
      const completed = await ctx.runMutation(internal.domains.roleplay.interface.completeScenario, {
        id: activePending._id as Id<"roleplaySessions">,
        scenario,
        prompt,
        briefGoals,
        greetingAudioStorageId,
        greetingAudioVoice: greetingAudioStorageId ? ROLEPLAY_GREETING_VOICE : undefined,
        coachAccessClaimId: reservation.claimId,
      }) as Doc<"roleplaySessions"> | null;
      greetingAudioStorageId = undefined;
      event.endTiming("total").set("roleplay.id", String(activePending._id)).success();
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return completed;
    } catch (error) {
      if (greetingAudioStorageId) {
        await ctx.storage.delete(greetingAudioStorageId).catch(() => {
          event.set("roleplay.greeting_audio", "cleanup_failed");
        });
      }
      if (pending) {
        await ctx.runMutation(internal.domains.roleplay.interface.fail, {
          id: pending._id as Id<"roleplaySessions">,
          error: error instanceof Error ? error.message : "Roleplay generation failed.",
        });
      }
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

const suggestSituation = action({
  args: {
    coachSessionId: v.id("coachSessions"),
    mode: situationSuggestionModeValidator,
    bucket: v.optional(v.string()),
    baseSituation: v.string(),
    variation: v.optional(v.object({
      timing: v.string(),
      socialContext: v.string(),
      friction: v.string(),
    })),
    clientRequestId: v.string(),
  },
  handler: async (ctx, args): Promise<string> => {
    const launchContext = await ctx.runQuery(internal.domains.coaching.interface.getLaunchContext, {
      coachSessionId: args.coachSessionId,
    });
    const generalConversationId = launchContext.generalConversationId;
    const learningProfile = await ctx.runQuery(internal.domains.coaching.general_conversations_interface.getLearningProfile, {
      generalConversationId,
    });
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: learningProfile._id,
      capability: "roleplay_suggestion",
      accessKey: `roleplay-suggestion:${generalConversationId}:${args.clientRequestId}`,
    });
    const profile = reservation.profile;
    const language = LANGUAGES[learningProfile.language].label;
    const baseSituation = boundedText(args.baseSituation, "Situation", 1200);
    const event = createConvexWideEvent("roleplay_situation_suggest")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("suggestion.mode", args.mode)
      .set("suggestion.has_variation", args.variation !== undefined)
      .startTiming("total");

    try {
      const suggestion = await withL2AiTrace(ctx, {
        actorId: String(profile._id),
        feature: "roleplay_suggestion",
        properties: {
          "suggestion.mode": args.mode,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateRoleplaySuggestion({
          profile,
          language,
          mode: args.mode,
          bucket: args.bucket,
          baseSituation,
          variation: args.variation,
        });
      });

      event.endTiming("total").success();
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return suggestion;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Suggestion failed");
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

const sendRoleplayTurn = action({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    content: v.string(),
    responseMs: v.optional(v.number()),
    activeResponseMs: v.optional(v.number()),
    systemWaitMs: v.optional(v.number()),
    usedTranslation: v.optional(v.boolean()),
    actualInput: v.optional(roleplayMessageInputValidator),
    supportFlags: v.optional(roleplayMessageSupportFlagsValidator),
    heardThroughMs: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<SentRoleplayTurn> => {
    const content = boundedText(args.content, "Reply", 2000);
    const persistedTurn = await ctx.runQuery(internal.domains.roleplay.interface.getTurnByClientId, {
      roleplaySessionId: args.roleplaySessionId,
      clientTurnId: args.clientTurnId,
    });
    if (persistedTurn) {
      await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, {
        accessKey: `roleplay-turn:${args.roleplaySessionId}:${args.clientTurnId}`,
      });
      return persistedTurn;
    }
    const session = await ctx.runQuery(api.domains.roleplay.interface.get, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySessions"> | null;
    if (!session) throw new ConvexError("Roleplay not found");
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: session.learningProfileId,
      capability: "roleplay_turn",
      accessKey: `roleplay-turn:${args.roleplaySessionId}:${args.clientTurnId}`,
      coachSessionId: session.coachSessionId,
    });
    const profile = reservation.profile;
    const scenario = requireScenario(session);
    const event = createConvexWideEvent("roleplay_turn_generate")
      .setUser(String(profile._id))
      .set("roleplay.id", String(args.roleplaySessionId))
      .set("turn.expected", args.expectedTurnCount)
      .set("message.length", content.length)
      .startTiming("total")
      .startTiming("ai_call");

    const historyDocs = await ctx.runQuery(api.domains.roleplay.interface.listMessages, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplayMessages">[];
    const simulationPromptDoc = await ctx.runQuery(internal.domains.roleplay.interface.getSimulationPrompt, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySimulationPrompts"> | null;
    const coachMessages = await ctx.runQuery(api.domains.roleplay.interface.listCoachMessages, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplayCoachMessages">[];
    const latestPromptMessage = [...historyDocs]
      .reverse()
      .find((message) => message.role === "npc" || message.role === "scene");
    const responseTargetMs = latestPromptMessage?.paceTargetMs
      ?? calculateRoleplayPaceTargetMs({
        baseSeconds: scenario.turnTimeLimitSeconds,
        promptText: latestRoleplayPromptText(historyDocs),
        pressure: session.request.pressure,
        difficulty: session.request.difficulty,
      });
    const helpedBeforeTurnIndex = session.turnCount + 1;
    const usedCoach = coachMessages.some((message) => (
      message.role === "user" && message.helpedBeforeTurnIndex === helpedBeforeTurnIndex
    ));
    const usedTranslation = args.usedTranslation === true || args.supportFlags?.usedTranslation === true;
    const supportFlags = usedTranslation ? { ...args.supportFlags, usedTranslation } : args.supportFlags;
    const responseTiming = args.responseMs === undefined
      ? undefined
      : normalizeRoleplayResponseTiming({
          wallMs: args.responseMs,
          activeMs: args.activeResponseMs,
          targetMs: responseTargetMs,
          systemWaitMs: args.systemWaitMs,
          usedCoach,
          usedTranslation,
        });

    let output;
    try {
      output = await withL2AiTrace(ctx, {
        actorId: String(profile._id),
        feature: "roleplay_turn",
        sessionId: String(args.roleplaySessionId),
        correlationId: args.clientTurnId,
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateRoleplayTurn({
          scenario,
          channel: session.channel,
          proficiencyLevel: profile.proficiencyLevel,
          participantName: profile.displayName,
          simulationPrompt: simulationPromptDoc?.simulationPrompt,
          difficulty: session.request.difficulty,
          currentSceneIndex: session.currentSceneIndex,
          turnCount: session.turnCount,
          graceTurns: ROLEPLAY_GRACE_TURNS,
          userMessage: content,
          history: toRuntimeMessages(historyDocs),
          responseMs: args.responseMs,
          responseTargetMs,
          accessPlanKey: profile.accessPlanKey,
        });
      });
      event.endTiming("ai_call");
    } catch (error) {
      event.endTiming("ai_call").endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      throw error;
    }
    const nextSceneIndex = output.nextSceneIndex;
    const nextPromptText = [output.sceneEvent, ...output.npcMessages.map((message) => message.content)]
      .filter(Boolean)
      .join("\n");
    const nextPaceTargetMs = calculateRoleplayPaceTargetMs({
      baseSeconds: scenario.turnTimeLimitSeconds,
      promptText: nextPromptText,
      pressure: session.request.pressure,
      difficulty: session.request.difficulty,
      sceneChanged: nextSceneIndex !== session.currentSceneIndex,
    });

    try {
      const result = await ctx.runMutation(internal.domains.roleplay.interface.appendTurn, {
        id: args.roleplaySessionId,
        clientTurnId: args.clientTurnId,
        expectedTurnCount: args.expectedTurnCount,
        userContent: content,
        actualInput: args.actualInput,
        supportFlags,
        heardThroughMs: args.heardThroughMs,
        voiceStyleCue: output.voiceStyleCue,
        npcMessages: output.npcMessages,
        ...(output.sceneEvent ? { sceneEvent: output.sceneEvent } : {}),
        ...(output.sceneEventTranslation ? { sceneEventTranslation: output.sceneEventTranslation } : {}),
        nextSceneIndex,
        completed: output.completed,
        graceTurns: ROLEPLAY_GRACE_TURNS,
        ...(responseTiming ? { responseTiming } : {}),
        nextPaceTargetMs,
        coachAccessClaimId: reservation.claimId,
      });
      event.endTiming("total").set("turn.completed", output.completed).success();
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

const sendCoachMessage = action({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    content: v.string(),
    clientMessageId: v.string(),
    toolType: v.optional(activeRoleplayCoachToolTypeValidator),
    currentDraft: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<unknown> => {
    const content = boundedText(
      args.content,
      "Coach message",
      MAX_CHAT_MESSAGE_CHARACTERS,
    );
    const persisted = await ctx.runQuery(internal.domains.roleplay.interface.getCoachTurnByClientId, { roleplaySessionId: args.roleplaySessionId, clientMessageId: args.clientMessageId });
    if (persisted?.coachMessage) {
      await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, { accessKey: `roleplay-coach:${args.roleplaySessionId}:${args.clientMessageId}` });
      return persisted;
    }
    const session = await ctx.runQuery(api.domains.roleplay.interface.get, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySessions"> | null;
    if (!session) throw new ConvexError("Roleplay not found");
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: session.learningProfileId,
      capability: "roleplay_coach_help",
      accessKey: `roleplay-coach:${args.roleplaySessionId}:${args.clientMessageId}`,
      coachSessionId: session.coachSessionId,
    });
    const profile = reservation.profile;
    const event = createConvexWideEvent("roleplay_coach_turn")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("roleplay.id", String(args.roleplaySessionId))
      .set("coach.tool_type", args.toolType ?? "none")
      .startTiming("total");

    try {
      const scenario = requireScenario(session);
      const roleplayMessages = await ctx.runQuery(api.domains.roleplay.interface.listMessages, {
        roleplaySessionId: args.roleplaySessionId,
      }) as Doc<"roleplayMessages">[];
      const coachMessages = await ctx.runQuery(api.domains.roleplay.interface.listCoachMessages, {
        roleplaySessionId: args.roleplaySessionId,
      }) as Doc<"roleplayCoachMessages">[];
      const coachContent = await withL2AiTrace(ctx, {
        actorId: String(profile._id),
        feature: "roleplay_coach",
        sessionId: String(args.roleplaySessionId),
        properties: {
          "coach.tool_type": args.toolType ?? "none",
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        const coachContext = {
          profile,
          learningLanguage: session.request.language,
          scenario,
          roleplayHistory: toRuntimeMessages(roleplayMessages),
          coachHistory: coachMessages
            .filter((message) => !message.toolType
              || message.toolType === "review_summary"
              || message.toolType === "retry_plan")
            .map((message) => ({
              role: message.role,
              content: message.content,
            })),
          userMessage: content,
          toolType: args.toolType as RoleplayCoachToolType | undefined,
          currentDraft: args.currentDraft,
          sessionStatus: session.status,
          review: session.review,
        };
        return await generateRoleplayCoachReply(coachContext);
      });

      const result = await ctx.runMutation(internal.domains.roleplay.interface.appendCoachTurn, {
        id: args.roleplaySessionId,
        userContent: content,
        coachContent,
        ...(args.toolType ? { toolType: args.toolType } : {}),
        helpedBeforeTurnIndex: session.turnCount + 1,
        clientMessageId: args.clientMessageId,
        coachAccessClaimId: reservation.claimId,
      });
      event.endTiming("total").success();
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Coach message failed");
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

const readSituation = action({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    clientRequestId: v.string(),
    currentDraft: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<string> => {
    const session = await ctx.runQuery(api.domains.roleplay.interface.get, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySessions"> | null;
    if (!session) throw new ConvexError("Roleplay not found");
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: session.learningProfileId,
      capability: "roleplay_situation_read",
      accessKey: `roleplay-situation:${args.roleplaySessionId}:${args.clientRequestId}`,
      coachSessionId: session.coachSessionId,
    });
    const profile = reservation.profile;
    const event = createConvexWideEvent("roleplay_situation_read")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("roleplay.id", String(args.roleplaySessionId))
      .startTiming("total");

    try {
      const scenario = requireScenario(session);
      const roleplayMessages = await ctx.runQuery(api.domains.roleplay.interface.listMessages, {
        roleplaySessionId: args.roleplaySessionId,
      }) as Doc<"roleplayMessages">[];
      const content = await withL2AiTrace(ctx, {
        actorId: String(profile._id),
        feature: "roleplay_situation_read",
        sessionId: String(args.roleplaySessionId),
        correlationId: args.clientRequestId,
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateRoleplaySituationReading({
          profile,
          learningLanguage: session.request.language,
          scenario,
          roleplayHistory: toRuntimeMessages(roleplayMessages),
          coachHistory: [],
          userMessage: "",
          currentDraft: args.currentDraft,
          sessionStatus: session.status,
          review: session.review,
        });
      });
      event.endTiming("total").success();
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return content;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Situation reading failed");
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

async function generateReviewForSession(
  ctx: ActionCtx,
  args: { roleplaySessionId: Id<"roleplaySessions"> },
): Promise<Doc<"roleplaySessions"> | null> {
    const session = await ctx.runQuery(api.domains.roleplay.interface.get, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySessions"> | null;
    if (!session) throw new ConvexError("Roleplay not found");
    const scenario = requireScenario(session);
    const roleplayMessages = await ctx.runQuery(api.domains.roleplay.interface.listMessages, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplayMessages">[];
    if (!roleplayMessages.some((message) => message.role === "user" && message.content.trim())) {
      const empty = await ctx.runMutation(internal.domains.roleplay.interface.beginReview, { id: session._id });
      return empty.session;
    }
    const profile = await requireAiAccess(ctx, "roleplay_review", 50, session.learningProfileId);
    const pace = summarizeRoleplayPace(roleplayMessages);

    const transcript = roleplayMessages
      .map((message) => JSON.stringify({
        role: message.role,
        speakerName: message.speakerName,
        content: message.content,
        ...(message.role === "user" ? {
          messageId: message._id,
          actualInput: message.actualInput,
          supportFlags: message.supportFlags,
        } : {}),
      }))
      .join("\n");
    const storedLearningFocuses = await ctx.runQuery(api.domains.learning_plan.learning_focus_interface.listForReviewer, {
      learningProfileId: session.learningProfileId,
    }) as StoredLearningFocus[];
    const existingLearningFocuses = storedLearningFocuses.map((action, index) => ({
      matchKey: `existing_${index + 1}`,
      canonicalIssue: action.canonicalIssue,
      title: action.title,
      detail: action.detail,
      count: action.count,
    }));
    const learningFocusIds = new Map(existingLearningFocuses.map((action, index) => [
      action.matchKey,
      storedLearningFocuses[index].id,
    ]));
    const learningLanguageName = session.request.language;
    const l2PromptFoundation = [
      ...buildStableCoachContext(profile, session.request.language),
      { role: "system", content: `
CURRENT ACTIVITY: REVIEW A COMPLETED ROLEPLAY

The roleplay is over. Review what the learner actually understood, expressed, repaired, and accomplished in the transcript.

HOW TO REVIEW IT
- Be honest, specific, and not humiliating.
- Judge only from the completed transcript and reliable pace information. Do not raise or lower a score merely because of the learner's starting level estimate.
- Write learner-facing explanations in ${profile.proficiencyLevel <= 1 ? "clear English with short target-language examples" : learningLanguageName}, with English translations included in the structured fields where requested.
- Make the review useful for a retry: identify the most important thing that worked, the most important breakdown, and the clearest next move.
`.trim() },
    ] as const;

    const { learningFocusObservation, turnAnnotations, ...generatedReview } = await generateRoleplayReview({
      promptFoundation: l2PromptFoundation,
      learningLanguageName,
      proficiencyLevel: profile.proficiencyLevel,
      channel: session.channel,
      scenario,
      ...(session.request.learningFocus ? { learningTarget: session.request.learningFocus } : {}),
      exerciseRef: session.exerciseRef,
      pace: pace ?? null,
      transcript,
      existingLearningFocuses,
      accessPlanKey: profile.accessPlanKey,
    });

    const review = {
      ...generatedReview,
      ...(pace ? { pace } : {}),
      termCandidates: generatedReview.termCandidates.map((candidate) => ({
        term: candidate.term,
        meaning: candidate.meaning,
        ...(candidate.contextPhrase ? { contextPhrase: candidate.contextPhrase } : {}),
      })),
      practised: (generatedReview.practised ?? []).slice(0, 4).flatMap(({ label, status, example }) => label.trim()
        ? [{ label: label.trim().slice(0, 60), status, ...(example?.trim() ? { example: example.trim().slice(0, 160) } : {}) }] : []),
    };

    const criteria = review.criteria.map((criterion) => ({
      ...criterion,
      label: criterion.id === "comprehension"
        ? "Did you follow what they said?"
        : criterion.id === "response"
          ? "Did you get the job done?"
          : "Did you sound natural?",
    }));
    const score = calculateRoleplayReviewScore(criteria);
    return await ctx.runMutation(internal.domains.roleplay.interface.finalizeReview, {
      id: args.roleplaySessionId,
      review: { ...review, criteria, score },
      turnAnnotations: turnAnnotations?.map(({ messageId, excerpt, repairExample, ...annotation }) => ({
        ...annotation,
        messageId: messageId as Id<"roleplayMessages">,
        ...(excerpt !== null ? { excerpt } : {}),
        ...(repairExample !== null ? { repairExample } : {}),
      })),
      observation: learningFocusObservation
        ? (() => {
            const observation = learningFocusObservation;
            const learningFocusId = observation.matchKey ? learningFocusIds.get(observation.matchKey) : undefined;
            return {
              ...(learningFocusId ? { learningFocusId } : {}),
              canonicalIssue: observation.canonicalIssue,
              title: observation.title,
              detail: observation.detail,
              evidence: observation.evidence,
            };
          })()
        : null,
    }) as Doc<"roleplaySessions"> | null;
}

const generateReview = action({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
  },
  handler: async (ctx, args): Promise<Doc<"roleplaySessions"> | null> => {
    const claim = await ctx.runMutation(internal.domains.roleplay.interface.beginReview, { id: args.roleplaySessionId });
    if (!claim.shouldGenerate) return claim.session;
    const event = createConvexWideEvent("roleplay_review_generate")
      .set("roleplay.id", String(args.roleplaySessionId))
      .startTiming("total");
    const learningProfile = claim.session
      ? await ctx.runQuery(internal.domains.learning_profile.interface.getStored, { learningProfileId: claim.session.learningProfileId })
      : null;
    if (learningProfile) event.setUser(String(learningProfile.userId));
    try {
      const result = claim.session
        ? await withL2AiTrace(ctx, {
            actorId: String(learningProfile?.userId ?? claim.session.learningProfileId),
            feature: "roleplay_review",
            sessionId: String(args.roleplaySessionId),
          }, async (trace) => {
            event.set("ai.trace_id", trace.traceId);
            return await generateReviewForSession(ctx, args);
          })
        : await generateReviewForSession(ctx, args);
      event.endTiming("total").success();
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      await ctx.runMutation(internal.domains.roleplay.interface.failReview, {
        id: args.roleplaySessionId,
        error: error instanceof Error ? error.message : "Review generation failed.",
      });
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export {
  generateScenario,
  suggestSituation,
  sendRoleplayTurn,
  sendCoachMessage,
  readSituation,
  generateReview,
};
