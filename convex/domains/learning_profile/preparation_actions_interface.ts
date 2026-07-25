"use node";

import { v } from "convex/values";
import { internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { generateDailyDelivery } from "../reading/actions_interface";
import { generatePreparedTerms } from "../vocabulary/prompts/preparation.prompt";
import { validatedPreparedTerms } from "../vocabulary/preparation";
import type { PreparedTerm } from "../../../src/domains/vocabulary/preparation";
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
        const generated = await withL2AiTrace({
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
      const delivery = await generateDailyDelivery(ctx, {
        learningProfileId: args.learningProfileId,
        requestedCount: claim.requestedReadingCount,
        date: claim.localDate,
        claimKey: "learning_profile_preparation",
      });
      if (delivery.reason === "failed") {
        throw new Error("Daily Delivery generation failed");
      }
      const generatedReadingCount = delivery.generated;
      if (
        generatedReadingCount < claim.requestedReadingCount
        || delivery.readingIds.length < claim.requestedReadingCount
      ) {
        throw new Error("Daily Delivery did not persist the requested Readings");
      }
      const readingsAdvanced = await ctx.runMutation(
        internal.domains.learning_profile.preparation_interface.completeReadings,
        {
          learningProfileId: args.learningProfileId,
          attemptCount: claim.attemptCount,
          readingIds: delivery.readingIds,
        },
      );
      if (!readingsAdvanced) throw new Error("Daily Delivery preparation lost its active claim");

      const planId = await ctx.runMutation(
        internal.domains.learning_plan.interface.ensureForPreparation,
        { learningProfileId: args.learningProfileId },
      );
      if (!planId) throw new Error("The first Learning Plan was not persisted");
      const ready = await ctx.runMutation(
        internal.domains.learning_profile.preparation_interface.completePlan,
        {
          learningProfileId: args.learningProfileId,
          attemptCount: claim.attemptCount,
          learningPlanId: planId,
        },
      );
      if (!ready) throw new Error("Learning Plan preparation lost its active claim");
      event
        .endTiming("preparation")
        .set("preparation.generated_terms", generatedTermCount)
        .set("preparation.generated_readings", generatedReadingCount)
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
