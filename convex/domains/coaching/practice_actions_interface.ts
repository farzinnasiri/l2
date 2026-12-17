"use node";

import { v } from "convex/values";
import { internal } from "../../_generated/api";
import { action } from "../../_generated/server";
import { boundedText, requireAiAccess } from "../../platform/ai/access";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import type { PracticeExplanation, PracticeSayHelp } from "../../../shared/coaching/practice";
import { sceneExplanationValidator, sceneSayHelpValidator } from "../../schemaValidators";
import { explainPracticeReply, practiceSayHelp } from "./prompts/practice-help.prompt";

const HELP_DAILY_LIMIT = 300;

/**
 * Private help above the composer in Learn with L2 and Roleplay: the hint ladder, and "Why?" on
 * one of L2's replies. None of it becomes a message, a turn or something a character can hear.
 */
export const help = action({
  args: {
    coachSessionId: v.id("coachSessions"),
    request: v.union(
      v.object({ kind: v.literal("say"), meaning: v.optional(v.string()), draft: v.optional(v.string()) }),
      v.object({ kind: v.literal("why"), messageId: v.string() }),
    ),
  },
  returns: v.union(
    v.object({ kind: v.literal("say"), help: sceneSayHelpValidator }),
    v.object({ kind: v.literal("why"), explanation: sceneExplanationValidator }),
  ),
  handler: async (ctx, { coachSessionId, request }): Promise<
    { kind: "say"; help: PracticeSayHelp } | { kind: "why"; explanation: PracticeExplanation }
  > => {
    const context = await ctx.runQuery(internal.domains.coaching.practice_interface.getHelpContext, {
      coachSessionId,
      messageId: request.kind === "why" ? request.messageId : undefined,
    });
    const meaning = request.kind === "say" && request.meaning?.trim() ? boundedText(request.meaning, "Meaning", 500) : undefined;
    const profile = await requireAiAccess(ctx, "production_assistance", HELP_DAILY_LIMIT, context.learningProfileId);
    const event = createConvexWideEvent("practice_help")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("practice.surface", context.surface)
      .set("practice.help", request.kind)
      .startTiming("total");
    const input = { ...context, profile, workload: "practiceHelp" as const };
    try {
      const result = await withL2AiTrace(ctx, {
        actorId: String(profile._id),
        feature: "practice_help",
        sessionId: String(coachSessionId),
        properties: { "practice.surface": context.surface, "practice.help": request.kind },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return request.kind === "why"
          ? { kind: "why" as const, explanation: await explainPracticeReply(input) }
          : { kind: "say" as const, help: await practiceSayHelp({ ...input, meaning, draft: request.draft?.trim().slice(0, 500) || undefined }) };
      });
      event.endTiming("total").success();
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});
