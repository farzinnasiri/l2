"use node";

import { ConvexError, v } from "convex/values";
import { action, type ActionCtx } from "../../_generated/server";
import { api, internal } from "../../_generated/api";
import {
  learningTargetValidator,
  roleplayCoachToolTypeValidator,
  roleplayDifficultyValidator,
  roleplayCastModeValidator,
  roleplayPressureValidator,
} from "../../schemaValidators";
import { generateRoleplayScenario } from "./prompts/scenario.prompt";
import { compileRoleplaySimulationPrompt } from "./prompts/character.prompt";
import { generateRoleplayTurn } from "./prompts/turn.prompt";
import { generateRoleplayCoachReply, type RoleplayCoachToolType } from "./prompts/coach.prompt";
import { generateRoleplaySuggestion } from "./prompts/suggestion.prompt";
import { generateRoleplayReview } from "./prompts/review.prompt";
import {
  calculateRoleplayPaceTargetMs,
  normalizeRoleplayResponseTiming,
  summarizeRoleplayPace,
} from "../../../src/domains/roleplay/pace";
import { buildCoachPromptStack } from "../../../src/domains/coaching/prompts/stack";
import type { Doc, Id } from "../../_generated/dataModel";
import type { RoleplayScenario } from "../../../src/domains/roleplay/model";
import type { RoleplayRuntimeMessage } from "./prompts/turn.prompt";
import { LANGUAGES } from "../../../src/domains/learning-profile/languages";
import {
  boundedText,
  MAX_CHAT_MESSAGE_CHARACTERS,
  requireAiAccess,
} from "../../platform/ai/access";
import { calculateRoleplayReviewScore } from "../../../src/domains/roleplay/policy";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";

type StoredLearningFocus = {
  id: Id<"learningActions">;
  canonicalIssue: string;
  title: string;
  detail: string;
  count: number;
};

const ROLEPLAY_GRACE_TURNS = 2;

const situationSuggestionModeValidator = v.union(
  v.literal("surprise"),
  v.literal("remix"),
  v.literal("shape"),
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

function promptStackText(messages: Array<{ role: "system" | "user" | "assistant"; content: string }>) {
  return messages.map((message) => `[${message.role.toUpperCase()}]\n${message.content}`).join("\n\n");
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
      .set("request.learning_focus", args.learningFocus?.id ?? "none")
      .startTiming("total");
    let pending: Doc<"roleplaySessions"> | null = null;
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
        appointmentOccurrenceId: reservation.appointmentId,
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
      const { scenario, prompt } = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "roleplay_setup",
        sessionId: String(activePending._id),
        properties: {
          "roleplay.pressure": args.pressure,
          "roleplay.cast_mode": args.castMode,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        const generatedScenario = await generateRoleplayScenario(profile, {
          situation,
          learningFocus,
          pressure: args.pressure,
          difficulty: args.difficulty,
          castMode: args.castMode,
          language,
        });
        const simulationPrompt = await compileRoleplaySimulationPrompt(profile, generatedScenario, {
          situation,
          pressure: args.pressure,
          difficulty: args.difficulty,
          castMode: args.castMode,
          language,
        });
        return { scenario: generatedScenario, prompt: simulationPrompt };
      });

      const completed = await ctx.runMutation(internal.domains.roleplay.interface.completeScenario, {
        id: activePending._id as Id<"roleplaySessions">,
        scenario,
        prompt,
        coachAccessClaimId: reservation.claimId,
      }) as Doc<"roleplaySessions"> | null;
      event.endTiming("total").set("roleplay.id", String(activePending._id)).success();
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return completed;
    } catch (error) {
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
      const suggestion = await withL2AiTrace({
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
  },
  handler: async (ctx, args): Promise<unknown> => {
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
    const responseTiming = args.responseMs === undefined
      ? undefined
      : normalizeRoleplayResponseTiming({
          wallMs: args.responseMs,
          activeMs: args.activeResponseMs,
          targetMs: responseTargetMs,
          systemWaitMs: args.systemWaitMs,
          usedCoach,
          usedTranslation: args.usedTranslation ?? false,
        });

    let output;
    try {
      output = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "roleplay_turn",
        sessionId: String(args.roleplaySessionId),
        correlationId: args.clientTurnId,
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateRoleplayTurn({
          scenario,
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
    toolType: v.optional(roleplayCoachToolTypeValidator),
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
      const coachContent = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "roleplay_coach",
        sessionId: String(args.roleplaySessionId),
        properties: {
          "coach.tool_type": args.toolType ?? "none",
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateRoleplayCoachReply({
          profile,
          learningLanguage: session.request.language,
          scenario,
          roleplayHistory: toRuntimeMessages(roleplayMessages),
          coachHistory: coachMessages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
          userMessage: content,
          toolType: args.toolType as RoleplayCoachToolType | undefined,
          currentDraft: args.currentDraft,
          sessionStatus: session.status,
          review: session.review,
        });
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

async function generateReviewForSession(
  ctx: ActionCtx,
  args: { roleplaySessionId: Id<"roleplaySessions"> },
): Promise<Doc<"roleplaySessions"> | null> {
    const session = await ctx.runQuery(api.domains.roleplay.interface.get, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySessions"> | null;
    if (!session) throw new ConvexError("Roleplay not found");
    const profile = await requireAiAccess(ctx, "roleplay_review", 50, session.learningProfileId);
    const scenario = requireScenario(session);
    const roleplayMessages = await ctx.runQuery(api.domains.roleplay.interface.listMessages, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplayMessages">[];
    const pace = summarizeRoleplayPace(roleplayMessages);

    const transcript = roleplayMessages
      .map((message) => `[${message.role === "npc" ? message.speakerName : message.role}] ${message.content}`)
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
    const l2PromptFoundation = promptStackText(buildCoachPromptStack({
      profile,
      learningLanguage: session.request.language,
      flowPrompt: `
FLOW: ROLEPLAY REVIEWER

You are L2 reviewing a completed roleplay. Use the same base identity, profile awareness, adaptive language policy, tone, and correction judgment you use in normal coaching.

Review stance:
- Be honest, specific, and not humiliating.
- Evaluate evidence from the completed roleplay transcript, not from hopes or generic level assumptions.
- Write learner-facing review text in ${learningLanguageName}, with English translations included in the structured fields where requested.
- Keep the review useful for a retry: one clear diagnosis, one clear next move.
`.trim(),
      userMessage: "Review the completed roleplay transcript using the required schema.",
    }));

    const generatedReview = await generateRoleplayReview({
      promptFoundation: l2PromptFoundation,
      learningLanguageName,
      scenario,
      ...(session.request.learningFocus ? { learningTarget: session.request.learningFocus } : {}),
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
    };
    delete (review as { nextActionProposals?: unknown }).nextActionProposals;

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
      proposals: generatedReview.nextActionProposals.map((proposal) => {
        const learningFocusId = proposal.matchKey ? learningFocusIds.get(proposal.matchKey) : undefined;
        return {
          ...(learningFocusId ? { learningFocusId } : {}),
          canonicalIssue: proposal.canonicalIssue,
          title: proposal.title,
          detail: proposal.detail ?? "",
        };
      }),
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
        ? await withL2AiTrace({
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
  generateReview,
};
