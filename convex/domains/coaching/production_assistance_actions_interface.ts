"use node";

import { v } from "convex/values";
import { action } from "../../_generated/server";
import { boundedText, requireAiAccess } from "../../platform/ai/access";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import {
  createConvexWideEvent,
  scheduleWideEvent,
} from "../../platform/observability/wide_events";
import type {
  ProductionAssistanceResult,
} from "../../../src/domains/coaching/production-assistance";
import {
  checkDraft,
  expressMeaning,
  generateNextStep,
} from "./prompts/production-assistance.prompt";

const intentValidator = v.union(
  v.literal("next_step"),
  v.literal("check"),
  v.literal("express_meaning"),
);

const surfaceValidator = v.union(
  v.literal("general_chat"),
  v.literal("guided_learning"),
  v.literal("reading_lab"),
  v.literal("roleplay"),
  v.literal("scene_description"),
  v.literal("partner"),
);

const suggestionBase = {
  label: v.string(),
  text: v.string(),
  translation: v.string(),
  assistanceDepth: v.union(v.literal("chunk"), v.literal("frame"), v.literal("rescue")),
  insertion: v.union(v.literal("append"), v.literal("replace")),
};

const suggestionValidator = v.union(
  v.object({
    ...suggestionBase,
    completion: v.literal("ready"),
    slot: v.null(),
  }),
  v.object({
    ...suggestionBase,
    completion: v.literal("requires_input"),
    slot: v.object({
      prompt: v.string(),
      instruction: v.string(),
      hints: v.array(v.string()),
    }),
  }),
);

const resultValidator = v.union(
  v.object({
    kind: v.literal("next_step"),
    options: v.array(suggestionValidator),
  }),
  v.object({
    kind: v.literal("check"),
    verdict: v.union(v.literal("clear"), v.literal("suggestion"), v.literal("fix")),
    label: v.string(),
    title: v.string(),
    explanation: v.string(),
    replacement: v.union(v.string(), v.null()),
  }),
  v.object({
    kind: v.literal("express_meaning"),
    options: v.array(suggestionValidator),
  }),
);

const request = action({
  args: {
    learningProfileId: v.id("learningProfiles"),
    intent: intentValidator,
    surface: surfaceValidator,
    draft: v.string(),
    meaning: v.optional(v.string()),
    conversationContext: v.optional(v.string()),
    learningTarget: v.optional(v.string()),
    requestId: v.string(),
  },
  returns: resultValidator,
  handler: async (ctx, args): Promise<ProductionAssistanceResult> => {
    const event = createConvexWideEvent("production_assistance")
      .set("event.source", "server")
      .set("request.id", args.requestId.slice(0, 128))
      .set("assistance.intent", args.intent)
      .set("assistance.category", args.intent === "check" ? "evaluation" : "generation")
      .set("assistance.surface", args.surface)
      .set("draft.character_count", Math.min(args.draft.length, 2_000))
      .set("meaning.character_count", Math.min(args.meaning?.length ?? 0, 2_000))
      .set(
        "context.character_count",
        args.intent === "check" ? 0 : Math.min(args.conversationContext?.length ?? 0, 1_200),
      )
      .set("context.has_learning_target", Boolean(args.learningTarget?.trim()))
      .startTiming("access");

    try {
      const draft = args.draft.trim().slice(0, 2_000);
      const meaning = args.meaning
        ? boundedText(args.meaning, "Meaning", 2_000)
        : undefined;
      const conversationContext = args.conversationContext?.trim().slice(0, 1_200);
      const promptConversationContext = args.intent === "check" ? undefined : conversationContext;
      const learningTarget = args.learningTarget?.trim().slice(0, 300);
      const requestId = boundedText(args.requestId, "Request ID", 128);

      if (args.intent === "check" && !draft) throw new Error("Write something first.");
      if (args.intent === "express_meaning" && !meaning) {
        throw new Error("Tell L2 what you want to say first.");
      }

      const profile = await requireAiAccess(
        ctx,
        "production_assistance",
        300,
        args.learningProfileId,
      );
      event
        .endTiming("access")
        .setUser(String(profile._id), {
          proficiencyLevel: profile.proficiencyLevel,
          learningLanguage: profile.learningLanguage,
        })
        .startTiming("ai_call");

      const result = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "production_assistance",
        correlationId: requestId,
        contentPolicy: "metadata_only",
        properties: {
          "assistance.intent": args.intent,
          "assistance.category": args.intent === "check" ? "evaluation" : "generation",
          "assistance.surface": args.surface,
          "learner.proficiency": profile.proficiencyLevel,
          "draft.character_count": draft.length,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        const input = {
          profile,
          surface: args.surface,
          draft,
          meaning,
          conversationContext: promptConversationContext,
          learningTarget,
        };
        if (args.intent === "next_step") return await generateNextStep(input);
        if (args.intent === "check") return await checkDraft(input);
        return await expressMeaning(input);
      });

      const resultDepths = "options" in result
        ? [...new Set(result.options.map((option) => option.assistanceDepth))].join(",")
        : "none";
      const requiredInputCount = "options" in result
        ? result.options.filter((option) => option.completion === "requires_input").length
        : 0;
      const slotHintCount = "options" in result
        ? result.options.reduce(
          (total, option) => total + (option.completion === "requires_input" ? option.slot.hints.length : 0),
          0,
        )
        : 0;

      event
        .endTiming("ai_call")
        .set("result.kind", result.kind)
        .set("result.option_count", "options" in result ? result.options.length : 0)
        .set("result.verdict", result.kind === "check" ? result.verdict : "none")
        .set("result.assistance_depths", resultDepths)
        .set("result.ready_count", "options" in result ? result.options.length - requiredInputCount : 0)
        .set("result.required_input_count", requiredInputCount)
        .set("result.slot_hint_count", slotHintCount)
        .success();
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      event
        .endTiming("access")
        .endTiming("ai_call")
        .failure(
          error instanceof Error ? error : "Production assistance failed",
          `production-assistance-${args.intent.replaceAll("_", "-")}-failed`,
        );
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export { request };
