"use node";

import { v } from "convex/values";
import { internalAction, type ActionCtx } from "../../_generated/server";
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
  | {
      shouldGenerate: false;
      reason: string;
      generatedCount?: number;
      generatedItemIds?: Id<"digestItems">[];
    }
  | {
      shouldGenerate: true;
      userId: Id<"users">;
      count: number;
      date: string;
      claimDate: string;
      attemptCount: number;
      allowsBacklogOverflow: boolean;
      recentTopics: string[];
      recentInterestIds: string[];
      vocabularySeeds: string[];
      profile: ReadingGenerationProfile & {
        interestAreas: string[];
        interests: string[];
      };
    };

export async function generateDailyDelivery(
  ctx: ActionCtx,
  args: {
    learningProfileId: Id<"learningProfiles">;
    requestedCount?: number;
    date?: string;
    claimKey?: string;
  },
): Promise<{
  generated: number;
  readingIds: Id<"digestItems">[];
  reason: string;
}> {
    const claim: PrepareResult = await ctx.runMutation(internal.domains.reading.interface.prepareGeneration, args);
    if (!claim.shouldGenerate) {
      return {
        generated: claim.generatedCount ?? 0,
        readingIds: claim.generatedItemIds ?? [],
        reason: claim.reason,
      };
    }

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
            vocabularySeeds: claim.vocabularySeeds
              .filter((_, seedIndex) => seedIndex % claim.count === index)
              .slice(0, 8),
            entropyNonce: `${args.learningProfileId}:${claim.date}:${index}:${crypto.randomUUID()}`,
          })));
          generatedItems.push(...batch);
        }
        return generatedItems;
      });

      const saved: Array<{ _id: Id<"digestItems"> }> = await ctx.runMutation(
        internal.domains.reading.interface.completeGeneration,
        {
          learningProfileId: args.learningProfileId,
          date: claim.date,
          claimDate: claim.claimDate,
          attemptCount: claim.attemptCount,
          allowsBacklogOverflow: claim.allowsBacklogOverflow,
          items,
        },
      );
      event
        .endTiming("generation")
        .set("digest.generated_count", saved.length)
        .set("digest.topics", items.map((item) => item.topic))
        .success();
      await scheduleWideEvent(ctx, event);
      return {
        generated: saved.length,
        readingIds: saved.map((reading) => reading._id),
        reason: "complete",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Daily reading generation failed";
      await ctx.runMutation(internal.domains.reading.interface.failGeneration, {
        learningProfileId: args.learningProfileId,
        date: claim.date,
        claimDate: claim.claimDate,
        attemptCount: claim.attemptCount,
        error: message,
      });
      event.endTiming("generation").failure(message);
      await scheduleWideEvent(ctx, event);
      return { generated: 0, readingIds: [], reason: "failed" };
    }
}

const generateForProfile = internalAction({
  args: {
    learningProfileId: v.id("learningProfiles"),
    requestedCount: v.optional(v.number()),
    date: v.optional(v.string()),
    claimKey: v.optional(v.string()),
  },
  handler: generateDailyDelivery,
});

export {
  generateForProfile,
};
