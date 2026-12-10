"use node";

import { v } from "convex/values";
import { internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { generatePreparedTerms } from "../vocabulary/prompts/preparation.prompt";
import { validatedPreparedTerms } from "../vocabulary/preparation";
import type { PreparedTerm } from "../../../shared/vocabulary/prepared_term";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import {
  createConvexWideEvent,
  scheduleWideEvent,
} from "../../platform/observability/wide_events";

const run = internalAction({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args): Promise<{ status: string }> => {
    const claim = await ctx.runMutation(
      internal.domains.learning_profile.preparation_interface.claim,
      args,
    );
    if (!claim.shouldRun) return { status: claim.reason };
    const event = createConvexWideEvent("learning_profile_preparation")
      .setUser(String(claim.userId))
      .set("learning_profile.id", String(args.learningProfileId))
      .set("preparation.attempt", claim.attemptCount)
      .set("preparation.term_count", claim.requestedTermCount)
      .set("preparation.reading_count", claim.requestedReadingCount)
      .startTiming("preparation");

    try {
      let preparedTerms: PreparedTerm[] = [];
      if (!claim.termsPrepared) {
        const generated = await withL2AiTrace(ctx, {
          actorId: String(claim.userId),
          feature: "initial_term_preparation",
          sessionId: `term-preparation:${args.learningProfileId}:${claim.attemptCount}`,
          properties: {
            "learning_profile.id": String(args.learningProfileId),
            "learning.language": claim.profile.learningLanguage,
            "terms.requested_count": claim.requestedTermCount,
          },
        }, async () => await generatePreparedTerms(
          claim.profile,
          claim.requestedTermCount,
          claim.existingTerms,
        ));
        preparedTerms = validatedPreparedTerms(
          generated,
          claim.requestedTermCount,
          claim.existingTerms,
        );
      }

      const generatedTermCount = await ctx.runMutation(
        internal.domains.learning_profile.preparation_interface.completeTerms,
        {
          learningProfileId: args.learningProfileId,
          attemptCount: claim.attemptCount,
          terms: preparedTerms,
        },
      );
      if (generatedTermCount === null) {
        throw new Error("Term preparation lost its active claim");
      }
      const ready = await ctx.runMutation(
        internal.domains.learning_profile.preparation_interface.completePlan,
        { learningProfileId: args.learningProfileId, attemptCount: claim.attemptCount },
      );
      if (!ready) throw new Error("Learning Plan preparation lost its active claim");
      event
        .endTiming("preparation")
        .set("preparation.generated_terms", generatedTermCount)
        .set("preparation.generated_readings", 0)
        .success();
      await scheduleWideEvent(ctx, event);
      return { status: "ready" };
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : "Learning Profile Preparation failed";
      await ctx.runMutation(
        internal.domains.learning_profile.preparation_interface.fail,
        {
          learningProfileId: args.learningProfileId,
          attemptCount: claim.attemptCount,
          error: message,
        },
      );
      event.endTiming("preparation").failure(message);
      await scheduleWideEvent(ctx, event);
      return { status: "failed" };
    }
  },
});

export {
  run,
};
