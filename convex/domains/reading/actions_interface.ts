"use node";

import { v } from "convex/values";
import { internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import {
  generateDailyReading,
  type ReadingGenerationProfile,
  type GeneratedReadingInput,
} from "../../platform/ai/reading_generation";
import { dailyReadingLength } from "../../../src/domains/reading/delivery-policy";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { planDeliveryInterests, resolveDeliveryInterests } from "../../../src/domains/reading/delivery-interests";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";

type PrepareResult =
  | { shouldGenerate: false; reason: string }
  | {
      shouldGenerate: true;
      userId: Id<"users">;
      count: number;
      date: string;
      attemptCount: number;
      recentTopics: string[];
      recentInterestIds: string[];
      profile: ReadingGenerationProfile & {
        interestAreas: string[];
        interests: string[];
      };
    };

const generateForProfile = internalAction({
  args: {
    learningProfileId: v.id("learningProfiles"),
  },
  handler: async (ctx, args): Promise<{ generated: number; reason: string }> => {
    const claim: PrepareResult = await ctx.runMutation(internal.domains.reading.interface.prepareGeneration, args);
    if (!claim.shouldGenerate) return { generated: 0, reason: claim.reason };

    const event = createConvexWideEvent("daily_digest_generation")
      .setUser(String(claim.userId), {
        proficiencyLevel: claim.profile.proficiencyLevel,
        learningLanguage: claim.profile.learningLanguage,
      })
      .set("digest.date", claim.date)
      .set("digest.requested_count", claim.count)
      .startTiming("generation");

    try {
      const items = await withL2AiTrace({
        actorId: String(claim.userId),
        feature: "daily_digest_generation",
        sessionId: `digest:${args.learningProfileId}:${claim.date}`,
        properties: {
          "digest.date": claim.date,
          "digest.requested_count": claim.count,
        },
      }, async (trace): Promise<GeneratedReadingInput[]> => {
        event.set("ai.trace_id", trace.traceId);
        const generatedItems: GeneratedReadingInput[] = [];
        const { interestAreas, interests, ...generationProfile } = claim.profile;
        const interestPlan = planDeliveryInterests({
          interestIds: interests,
          legacyDomainIds: interestAreas,
          date: claim.date,
          count: claim.count,
          recentInterestIds: claim.recentInterestIds,
        });
        const allInterests = resolveDeliveryInterests(interests, interestAreas);
        for (let start = 0; start < claim.count; start += 2) {
          const indexes = Array.from(
            { length: Math.min(2, claim.count - start) },
            (_, offset) => start + offset,
          );
          const batch = await Promise.all(indexes.map((index) => generateDailyReading({
            profile: generationProfile,
            interest: interestPlan[index],
            allInterests,
            itemIndex: index,
            length: dailyReadingLength(generationProfile.proficiencyLevel, index),
            date: claim.date,
            recentTopics: [...claim.recentTopics, ...generatedItems.map((item) => item.topic)],
            entropyNonce: `${args.learningProfileId}:${claim.date}:${index}:${crypto.randomUUID()}`,
          })));
          generatedItems.push(...batch);
        }
        return generatedItems;
      });

      const saved: Array<{ _id: Id<"digestItems"> }> = await ctx.runMutation(
        internal.domains.reading.interface.completeGeneration,
        { learningProfileId: args.learningProfileId, date: claim.date, attemptCount: claim.attemptCount, items },
      );
      event
        .endTiming("generation")
        .set("digest.generated_count", saved.length)
        .set("digest.topics", items.map((item) => item.topic))
        .success();
      await scheduleWideEvent(ctx, event);
      return { generated: saved.length, reason: "complete" };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Daily reading generation failed";
      await ctx.runMutation(internal.domains.reading.interface.failGeneration, {
        learningProfileId: args.learningProfileId,
        date: claim.date,
        attemptCount: claim.attemptCount,
        error: message,
      });
      event.endTiming("generation").failure(message);
      await scheduleWideEvent(ctx, event);
      return { generated: 0, reason: "failed" };
    }
  },
});

export {
  generateForProfile,
};
