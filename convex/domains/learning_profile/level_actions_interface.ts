"use node";

import { ConvexError, v } from "convex/values";
import { internal } from "../../_generated/api";
import { action } from "../../_generated/server";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import { sampleQuestion } from "../../../shared/learning-profile/level_check/items";
import { boundedText } from "../../platform/ai/access";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { writtenSampleScore } from "./prompts/level-sample.prompt";

const SAMPLES_PER_DAY = 10;

export const readWrittenSample = action({
  args: { learningProfileId: v.id("learningProfiles"), text: v.string() },
  returns: v.object({ moved: v.boolean() }),
  handler: async (ctx, args): Promise<{ moved: boolean }> => {
    const text = boundedText(args.text, "Your answer", 600);
    const [account, profile] = await Promise.all([
      ctx.runQuery(internal.domains.access.access_plans_interface.getCurrentAccount, {}),
      ctx.runQuery(internal.domains.learning_profile.interface.getStored, { learningProfileId: args.learningProfileId }),
    ]);
    if (!account || !profile?.level) throw new ConvexError("Check your level first.");
    const level = profile.level;
    await ctx.runMutation(internal.domains.coach_access.ai_usage_interface.consume, {
      date: new Date().toISOString().slice(0, 10), kind: "level_sample", limit: SAMPLES_PER_DAY,
    });
    const event = createConvexWideEvent("level_sample")
      .setUser(String(profile.userId))
      .set("learning_profile.id", String(profile._id))
      .set("level_check.tapped", level.speaking)
      .startTiming("total");
    try {
      const score = await withL2AiTrace(ctx, {
        actorId: String(profile.userId),
        feature: "level_sample",
        sessionId: `level-sample:${profile._id}`,
        properties: { "learning.language": profile.language },
      }, async () => await writtenSampleScore({
        language: LANGUAGES[profile.language].label,
        question: sampleQuestion(profile.language, level.speaking).text,
        text,
        accessPlanKey: account.accessPlanKey,
      }));
      if (score !== null) {
        await ctx.runMutation(internal.domains.learning_profile.interface.applyWrittenSample, {
          learningProfileId: profile._id, measuredAt: level.measuredAt, sampleScore: score,
        });
      }
      event.endTiming("total").set("level_check.sample", score ?? -1).success();
      await scheduleWideEvent(ctx, event);
      return { moved: score !== null };
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error.message : "Level sample failed");
      await scheduleWideEvent(ctx, event);
      return { moved: false };
    }
  },
});
