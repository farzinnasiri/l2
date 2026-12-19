"use node";

import { v } from "convex/values";
import { z } from "zod";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import { internalAction } from "../../_generated/server";
import { structuredOutput } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import { proficiencyBand } from "../../../shared/learning-profile/proficiency";
import { buildCheckInPrompt, checkInFallback } from "./prompts/check-in.prompt";
import { dailyMoodLearnerName } from "./prompts/daily-mood.prompt";

const checkInMessageSchema = z.object({ message: z.string().min(1).max(400) });

export const write = internalAction({
  args: { runId: v.string() },
  returns: v.union(v.id("coachSessions"), v.null()),
  handler: async (ctx, args): Promise<Id<"coachSessions"> | null> => {
    const claim = await ctx.runQuery(internal.domains.coaching.check_ins_interface.claimed, args);
    if (!claim) return null;
    if (claim.facts.reason === "zone") {
      return await ctx.runMutation(internal.domains.coaching.check_ins_interface.deliver, { runId: args.runId, text: checkInFallback(claim.facts) });
    }
    const name = dailyMoodLearnerName(claim.displayName);
    const prompt = buildCheckInPrompt(claim.facts, {
      languageName: LANGUAGES[claim.language as keyof typeof LANGUAGES]?.label ?? claim.language,
      band: proficiencyBand(claim.proficiency),
      name: name === "The learner" ? undefined : name,
    });
    let text = checkInFallback(claim.facts);
    let traceId: string | undefined;
    try {
      const written = await withL2AiTrace(ctx, {
        actorId: String(claim.learningProfileId),
        feature: "l2_check_in",
        correlationId: args.runId,
        contentPolicy: "metadata_only",
        properties: { "check_in.reason": claim.facts.reason, ...("daysAway" in claim.facts ? { "check_in.days_away": claim.facts.daysAway } : { "check_in.days_left": claim.facts.daysLeft }) },
      }, (trace) => {
        traceId = trace.traceId;
        return structuredOutput(checkInMessageSchema, prompt, { name: "l2_check_in", model: "generalConversation", temperature: 0.7, maxTokens: 400 });
      });
      text = written.message;
    } catch (error) {
      console.error("check-in writing fell back", error instanceof Error ? error.message : error);
    }
    return await ctx.runMutation(internal.domains.coaching.check_ins_interface.deliver, { runId: args.runId, text, traceId });
  },
});
