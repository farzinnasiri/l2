"use node";

import { ConvexError, v } from "convex/values";
import { z } from "zod";
import { action, type ActionCtx } from "./_generated/server";
import { api, internal } from "./_generated/api";
import {
  learningTargetValidator,
  roleplayCoachToolTypeValidator,
  roleplayDifficultyValidator,
  roleplayCastModeValidator,
  roleplayPressureValidator,
} from "./validators";
import { generateRoleplayScenario } from "../src/lib/roleplay/roleplay-generation";
import { compileRoleplaySimulationPrompt } from "../src/lib/roleplay/roleplay-prompt-compiler";
import { generateRoleplayTurn } from "../src/lib/roleplay/roleplay-runtime";
import { generateRoleplayCoachReply, type RoleplayCoachToolType } from "../src/lib/roleplay/roleplay-coach-runtime";
import {
  calculateRoleplayPaceTargetMs,
  normalizeRoleplayResponseTiming,
  summarizeRoleplayPace,
} from "../src/lib/roleplay/roleplay-pace";
import { structuredOutput } from "../src/lib/ai-service";
import { buildCoachPromptStack } from "../src/domains/coaching/prompt-stack";
import type { Doc, Id } from "./_generated/dataModel";
import type { RoleplayScenario } from "../src/types/roleplay";
import type { RoleplayRuntimeMessage } from "../src/lib/roleplay/roleplay-runtime";
import { LANGUAGES } from "../src/domains/learning-profile/languages";
import { boundedText, requireAiAccess } from "./lib/aiAccess";
import { calculateRoleplayReviewScore } from "../src/lib/roleplay/roleplay-domain";
import { createConvexWideEvent, scheduleWideEvent } from "./lib/observability";
import { withL2AiTrace } from "./lib/aiTelemetry";

type StoredLearningAction = {
  id: Id<"learningActions">;
  canonicalIssue: string;
  title: string;
  detail: string;
  count: number;
};

const reviewCriterionSchema = z.object({
  id: z.enum(["comprehension", "response", "expression"]),
  label: z.string(),
  score: z.number().min(0).max(10),
  rationale: z.string(),
  rationaleTranslation: z.string(),
  evidence: z.string(),
});

const reviewTermCandidateSchema = z.object({
  term: z.string(),
  meaning: z.string(),
  contextPhrase: z.string().nullable(),
});

const reviewNextActionProposalSchema = z.object({
  matchKey: z.string().nullable(),
  canonicalIssue: z.string(),
  title: z.string(),
  detail: z.string().nullable(),
});

const reviewSchema = z.object({
  summary: z.string(),
  survived: z.boolean(),
  score: z.number().min(0).max(10),
  criteria: z.array(reviewCriterionSchema).length(3),
  strengths: z.array(z.string()).min(1).max(6),
  weakPoints: z.array(z.string()).min(1).max(6),
  suggestedDrills: z.array(z.string()).min(1).max(6),
  understood: z.array(z.string()).min(1).max(4),
  missed: z.array(z.string()).min(1).max(4),
  bestProducedPhrase: z.string(),
  repairMoment: z.string(),
  priority: z.string(),
  retryDrill: z.string(),
  termCandidates: z.array(reviewTermCandidateSchema).min(2).max(5),
  nextActionProposals: z.array(reviewNextActionProposalSchema).min(1).max(2),
});

const ROLEPLAY_GRACE_TURNS = 2;

const situationSuggestionSchema = z.object({
  situation: z.string(),
});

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

function situationSuggestionInstructions(args: {
  mode: "surprise" | "remix" | "shape";
  bucket?: string;
  baseSituation: string;
  variation?: { timing: string; socialContext: string; friction: string };
}) {
  const variation = args.variation
    ? `\nVariation brief:\n- Timing: ${args.variation.timing}\n- Social context: ${args.variation.socialContext}\n- Friction: ${args.variation.friction}`
    : "";

  if (args.mode === "surprise") {
    return `
Create a fresh situation from this randomly selected starting point. Do not infer or preserve any previous user selection.

Selected area: ${args.bucket ?? "not specified"}
Starting point: ${args.baseSituation}${variation}

Use the starting point and variation brief together. Do not drift into a familiar restaurant, sandwich, tuna, station, or counter-order scenario unless the starting point itself requires it.
`.trim();
  }

  if (args.mode === "remix") {
    return `
Create a new concrete incident for the same selected challenge, rather than a paraphrase of it.

Selected area: ${args.bucket ?? "not specified"}
Challenge: ${args.baseSituation}${variation}

Keep the learning purpose, but make the place, people, and practical complication follow the variation brief. Do not recycle the same recognizable item, venue, or service flow.

The selected challenge is deliberately generic. Do not invent a sandwich, panino, tuna, tramezzino, railway station, or counter order unless the challenge itself names it.
`.trim();
  }

  return `
Turn this learner-written idea into one specific, usable roleplay situation. Preserve its core intent; expand it rather than replacing it with a different task.

Learner's idea: ${args.baseSituation}
`.trim();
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

export const generateScenario = action({
  args: {
    chatSessionId: v.id("chatSessions"),
    situation: v.string(),
    learningFocus: v.optional(learningTargetValidator),
    pressure: roleplayPressureValidator,
    difficulty: v.optional(roleplayDifficultyValidator),
    castMode: roleplayCastModeValidator,
    masteryMissionId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
  },
  handler: async (ctx, args): Promise<Doc<"roleplaySessions"> | null> => {
    const learningProfile = await ctx.runQuery(internal.chat.getSessionLearningProfile, {
      sessionId: args.chatSessionId,
    });
    const reservation = await ctx.runMutation(internal.coachAccess.reserve, {
      learningProfileId: learningProfile._id,
      capability: "roleplay_start",
      accessKey: `roleplay-start:${args.chatSessionId}:${args.clientRequestId}`,
    });
    const profile = reservation.profile;
    const language = LANGUAGES[learningProfile.language].label;
    const event = createConvexWideEvent("roleplay_scenario_generate")
      .setUser(String(profile._id), { proficiency: profile.proficiency })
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
      const pendingResult = await ctx.runMutation(internal.roleplay.createPending, {
        chatSessionId: args.chatSessionId,
        clientRequestId: args.clientRequestId,
        request: {
          situation,
          ...(learningFocus ? { learningFocus } : {}),
          pressure: args.pressure,
          ...(args.difficulty ? { difficulty: args.difficulty } : {}),
          castMode: args.castMode,
          language,
        },
        masteryMissionId: args.masteryMissionId,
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
          await ctx.runMutation(internal.coachAccess.settleByAccessKey, {
            accessKey: `roleplay-start:${args.chatSessionId}:${args.clientRequestId}`,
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

      const completed = await ctx.runMutation(internal.roleplay.completeScenario, {
        id: activePending._id as Id<"roleplaySessions">,
        scenario,
        prompt,
        coachAccessClaimId: reservation.claimId,
      }) as Doc<"roleplaySessions"> | null;
      event.endTiming("total").set("roleplay.id", String(activePending._id)).success();
      await ctx.runMutation(internal.coachAccess.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return completed;
    } catch (error) {
      if (pending) {
        await ctx.runMutation(internal.roleplay.fail, {
          id: pending._id as Id<"roleplaySessions">,
          error: error instanceof Error ? error.message : "Roleplay generation failed.",
        });
      }
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await ctx.runMutation(internal.coachAccess.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export const suggestSituation = action({
  args: {
    chatSessionId: v.id("chatSessions"),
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
    const learningProfile = await ctx.runQuery(internal.chat.getSessionLearningProfile, {
      sessionId: args.chatSessionId,
    });
    const reservation = await ctx.runMutation(internal.coachAccess.reserve, {
      learningProfileId: learningProfile._id,
      capability: "roleplay_suggestion",
      accessKey: `roleplay-suggestion:${args.chatSessionId}:${args.clientRequestId}`,
    });
    const profile = reservation.profile;
    const language = LANGUAGES[learningProfile.language].label;
    const baseSituation = boundedText(args.baseSituation, "Situation", 1200);
    const event = createConvexWideEvent("roleplay_situation_suggest")
      .setUser(String(profile._id), { proficiency: profile.proficiency })
      .set("suggestion.mode", args.mode)
      .set("suggestion.has_variation", args.variation !== undefined)
      .startTiming("total");

    try {
      const domains = profile.domains?.length ? profile.domains.join(", ") : "daily life, work, food, travel";
      const parsed = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "roleplay_suggestion",
        properties: {
          "suggestion.mode": args.mode,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await structuredOutput(
          situationSuggestionSchema,
          `
Write one concrete roleplay situation for a live ${language} conversation.

Participant interests/domains: ${domains}
Target speech complexity: ${profile.proficiency ?? "unknown"}

${situationSuggestionInstructions({ ...args, baseSituation })}

Rules:
- Make it specific, real-world, and survivability-oriented.
- Include place, social context, participant goal, and one likely complication.
- Do not write a title. Write one sentence, 18-35 words.
- Avoid generic textbook situations.
`.trim(),
          { model: "fast", name: "roleplay_situation_suggestion" },
        );
      });

      event.endTiming("total").success();
      await ctx.runMutation(internal.coachAccess.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return parsed.situation;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Suggestion failed");
      await ctx.runMutation(internal.coachAccess.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export const sendRoleplayTurn = action({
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
    const persistedTurn = await ctx.runQuery(internal.roleplay.getTurnByClientId, {
      roleplaySessionId: args.roleplaySessionId,
      clientTurnId: args.clientTurnId,
    });
    if (persistedTurn) {
      await ctx.runMutation(internal.coachAccess.settleByAccessKey, {
        accessKey: `roleplay-turn:${args.roleplaySessionId}:${args.clientTurnId}`,
      });
      return persistedTurn;
    }
    const session = await ctx.runQuery(api.roleplay.get, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySessions"> | null;
    if (!session) throw new ConvexError("Roleplay not found");
    const reservation = await ctx.runMutation(internal.coachAccess.reserve, {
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

    const historyDocs = await ctx.runQuery(api.roleplay.listMessages, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplayMessages">[];
    const simulationPromptDoc = await ctx.runQuery(internal.roleplay.getSimulationPrompt, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySimulationPrompts"> | null;
    const coachMessages = await ctx.runQuery(api.roleplay.listCoachMessages, {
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
        });
      });
      event.endTiming("ai_call");
    } catch (error) {
      event.endTiming("ai_call").endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      await ctx.runMutation(internal.coachAccess.release, { claimId: reservation.claimId });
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
      const result = await ctx.runMutation(internal.roleplay.appendTurn, {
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
      await ctx.runMutation(internal.coachAccess.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await ctx.runMutation(internal.coachAccess.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export const sendCoachMessage = action({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
    content: v.string(),
    clientMessageId: v.string(),
    toolType: v.optional(roleplayCoachToolTypeValidator),
    currentDraft: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<unknown> => {
    const content = boundedText(args.content, "Coach message", 4000);
    const persisted = await ctx.runQuery(internal.roleplay.getCoachTurnByClientId, { roleplaySessionId: args.roleplaySessionId, clientMessageId: args.clientMessageId });
    if (persisted?.coachMessage) {
      await ctx.runMutation(internal.coachAccess.settleByAccessKey, { accessKey: `roleplay-coach:${args.roleplaySessionId}:${args.clientMessageId}` });
      return persisted;
    }
    const session = await ctx.runQuery(api.roleplay.get, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySessions"> | null;
    if (!session) throw new ConvexError("Roleplay not found");
    const reservation = await ctx.runMutation(internal.coachAccess.reserve, {
      learningProfileId: session.learningProfileId,
      capability: "roleplay_coach_help",
      accessKey: `roleplay-coach:${args.roleplaySessionId}:${args.clientMessageId}`,
      coachSessionId: session.coachSessionId,
    });
    const profile = reservation.profile;
    const event = createConvexWideEvent("roleplay_coach_turn")
      .setUser(String(profile._id), { proficiency: profile.proficiency })
      .set("roleplay.id", String(args.roleplaySessionId))
      .set("coach.tool_type", args.toolType ?? "none")
      .startTiming("total");

    try {
      const scenario = requireScenario(session);
      const roleplayMessages = await ctx.runQuery(api.roleplay.listMessages, {
        roleplaySessionId: args.roleplaySessionId,
      }) as Doc<"roleplayMessages">[];
      const coachMessages = await ctx.runQuery(api.roleplay.listCoachMessages, {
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
          targetLanguage: session.request.language,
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

      const result = await ctx.runMutation(internal.roleplay.appendCoachTurn, {
        id: args.roleplaySessionId,
        userContent: content,
        coachContent,
        ...(args.toolType ? { toolType: args.toolType } : {}),
        helpedBeforeTurnIndex: session.turnCount + 1,
        clientMessageId: args.clientMessageId,
        coachAccessClaimId: reservation.claimId,
      });
      event.endTiming("total").success();
      await ctx.runMutation(internal.coachAccess.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Coach message failed");
      await ctx.runMutation(internal.coachAccess.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

async function generateReviewForSession(
  ctx: ActionCtx,
  args: { roleplaySessionId: Id<"roleplaySessions"> },
): Promise<Doc<"roleplaySessions"> | null> {
    const session = await ctx.runQuery(api.roleplay.get, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplaySessions"> | null;
    if (!session) throw new ConvexError("Roleplay not found");
    const profile = await requireAiAccess(ctx, "roleplay_review", 50, session.learningProfileId);
    const scenario = requireScenario(session);
    const roleplayMessages = await ctx.runQuery(api.roleplay.listMessages, {
      roleplaySessionId: args.roleplaySessionId,
    }) as Doc<"roleplayMessages">[];
    const pace = summarizeRoleplayPace(roleplayMessages);

    const transcript = roleplayMessages
      .map((message) => `[${message.role === "npc" ? message.speakerName : message.role}] ${message.content}`)
      .join("\n");
    const storedLearningActions = await ctx.runQuery(api.learningActions.listForReviewer, {
      learningProfileId: session.learningProfileId,
    }) as StoredLearningAction[];
    const existingLearningActions = storedLearningActions.map((action, index) => ({
      matchKey: `existing_${index + 1}`,
      canonicalIssue: action.canonicalIssue,
      title: action.title,
      detail: action.detail,
      count: action.count,
    }));
    const learningActionIds = new Map(existingLearningActions.map((action, index) => [
      action.matchKey,
      storedLearningActions[index].id,
    ]));
    const targetLanguageName = session.request.language;
    const l2PromptFoundation = promptStackText(buildCoachPromptStack({
      profile,
      targetLanguage: session.request.language,
      flowPrompt: `
FLOW: ROLEPLAY REVIEWER

You are L2 reviewing a completed roleplay. Use the same base identity, profile awareness, adaptive language policy, tone, and correction judgment you use in normal coaching.

Review stance:
- Be honest, specific, and not humiliating.
- Evaluate evidence from the completed roleplay transcript, not from hopes or generic level assumptions.
- Write learner-facing review text in ${targetLanguageName}, with English translations included in the structured fields where requested.
- Keep the review useful for a retry: one clear diagnosis, one clear next move.
`.trim(),
      userMessage: "Review the completed roleplay transcript using the required schema.",
    }));

    const generatedReview = await structuredOutput(
      reviewSchema,
      `
Use this exact L2 prompt foundation before judging the roleplay:

${l2PromptFoundation}

Now create a concise evidence-based review for this language roleplay.

Scenario: ${scenario.title}
Objective: ${scenario.objective}
${session.request.learningFocus ? `Selected learning focus: ${session.request.learningFocus.label}
Practical focus goal: ${session.request.learningFocus.outcome}
Judge whether the learner used this capability across the scenario's different contexts. Reflect concrete evidence in the existing response and expression criteria, without adding a fourth criterion or rewarding attempts that failed the real-world objective.` : ""}

Precalculated conversation pace evidence:
${pace
  ? pace.turns.map((turn) => (
      `Turn ${turn.turnIndex}: ${Math.round(turn.activeMs / 1000)}s active / ${Math.round(turn.targetMs / 1000)}s expected (${turn.ratio}x), ${turn.band}${turn.assisted ? ", assisted" : ""}`
    )).join("\n")
  : "No reliable timing evidence is available for this roleplay."}

Transcript:
${transcript}

Existing learning actions for ${targetLanguageName}:
${JSON.stringify(existingLearningActions)}

Score the learner on exactly these three criteria from 0 to 10 and return exactly these criterion ids/labels:
1. id "comprehension", label "Did you follow what they said?": understood the character, situation, options, implications, and task constraints.
2. id "response", label "Did you get the job done?": achieved the real-world objective with useful target-language replies under pressure, even if imperfect.
3. id "expression", label "Did you sound natural?": produced natural, idiomatic, socially plausible phrasing for their level, including grammar, word choice, register, and fluency.

Set score to the rounded average of the three criteria scores. Do not inflate it.

Use conversation pace only as supporting evidence for the response criterion. A fast but useless answer is not successful, and an accurate answer should not collapse solely because it needed time. Do not penalize model latency. Treat assisted turns as evidence of current support needs, not as failure.

For each criterion:
- rationale must be in ${targetLanguageName}.
- rationaleTranslation must be the English translation/explanation of that same rationale.
- If the criterion score is below 7, rationale must explain the problem more concretely and include 1-2 better ${targetLanguageName} alternatives the learner could have said.
- For expression especially, include natural replacement phrases when the score is below 8.

Also include:
- Did the learner achieve the real-world objective?
- What did they seem to understand?
- What did they miss or fail to answer?
- What was their best produced target-language phrase?
- Where did repair, clarification, or conversational recovery break down or succeed?
- What is the single grammar/vocabulary priority?
- What is one short retry drill?
- 2-5 termCandidates worth saving. Prefer useful target-language phrases from the character/NPC lines; include learner-produced or corrected learner phrases only when they are genuinely high value. Each candidate must include a short English meaning for display and, when possible, the source sentence as contextPhrase. Do not provide grammatical analysis or a context translation.
- 1-2 distinct nextActionProposals. These are durable practice/memory items, not praise. Write both the title and detail in English. Include target-language words or phrases only where an example or correction makes the action actionable, for example: "Use accents in common questions and replies" / "Write C'è and Sì consistently before focusing on speed."
  - If an existing learning action covers the same underlying issue, return its exact matchKey and canonicalIssue. You may refine title or detail only when new evidence makes the wording more precise.
  - If no existing action covers the issue, return matchKey as null and a stable lowercase kebab-case canonicalIssue.
  - Never invent a matchKey. Do not propose the same action twice. Do not return a count; the backend owns counts.

Be honest, specific, and not humiliating.
Write criterion rationales in ${targetLanguageName}. English belongs in rationaleTranslation.
Keep every field short:
- summary: 1 sentence
- each criterion rationale: 1-3 compact sentences, with examples when the score is weak
- each criterion rationaleTranslation/evidence: 1-2 short sentences
- understood/missed/strengths/weakPoints/suggestedDrills: short fragments, not paragraphs
- bestProducedPhrase: one target-language phrase only
- repairMoment/priority/retryDrill: 1 short sentence each
- termCandidates: target-language phrase plus plain English meaning
- nextActionProposals: matchKey or null, stable canonicalIssue, short English title, and one-line English detail with target-language examples only when required
Do not use mock scores. Base all scores and answers on the transcript above.
`.trim(),
      { model: "roleplayReviewer", temperature: 0.2, reasoningEffort: "low", name: "roleplay_review" },
    );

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
    return await ctx.runMutation(internal.roleplay.finalizeReview, {
      id: args.roleplaySessionId,
      review: { ...review, criteria, score },
      proposals: generatedReview.nextActionProposals.map((proposal) => {
        const actionId = proposal.matchKey ? learningActionIds.get(proposal.matchKey) : undefined;
        return {
          ...(actionId ? { actionId } : {}),
          canonicalIssue: proposal.canonicalIssue,
          title: proposal.title,
          detail: proposal.detail ?? "",
        };
      }),
    }) as Doc<"roleplaySessions"> | null;
}

export const generateReview = action({
  args: {
    roleplaySessionId: v.id("roleplaySessions"),
  },
  handler: async (ctx, args): Promise<Doc<"roleplaySessions"> | null> => {
    const claim = await ctx.runMutation(internal.roleplay.beginReview, { id: args.roleplaySessionId });
    if (!claim.shouldGenerate) return claim.session;
    const event = createConvexWideEvent("roleplay_review_generate")
      .set("roleplay.id", String(args.roleplaySessionId))
      .startTiming("total");
    const learningProfile = claim.session
      ? await ctx.runQuery(api.learningProfiles.get, { learningProfileId: claim.session.learningProfileId })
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
      await ctx.runMutation(internal.roleplay.failReview, {
        id: args.roleplaySessionId,
        error: error instanceof Error ? error.message : "Review generation failed.",
      });
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});
