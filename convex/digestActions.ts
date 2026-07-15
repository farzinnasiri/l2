"use node";

import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  generateWebDigest,
  type DigestGenerationProfile,
  type GeneratedDigestInput,
} from "../src/lib/digest-generation";
import { digestLengthFor } from "../src/lib/digest-policy";
import { createConvexWideEvent, scheduleWideEvent } from "./lib/observability";
import { planDigestInterests, resolveDigestInterests } from "../src/lib/digest-interests";
import { withL2AiTrace } from "./lib/aiTelemetry";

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
      profile: DigestGenerationProfile & {
        domains: string[];
        interests: string[];
      };
    };

export const generateForProfile = internalAction({
  args: {
    learningProfileId: v.id("learningProfiles"),
  },
  handler: async (ctx, args): Promise<{ generated: number; reason: string }> => {
    const claim: PrepareResult = await ctx.runMutation(internal.digest.prepareGeneration, args);
    if (!claim.shouldGenerate) return { generated: 0, reason: claim.reason };

    const event = createConvexWideEvent("daily_digest_generation")
      .setUser(String(claim.userId), {
        proficiency: claim.profile.proficiency,
        targetLanguage: claim.profile.targetLanguage,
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
      }, async (trace): Promise<GeneratedDigestInput[]> => {
        event.set("ai.trace_id", trace.traceId);
        const generatedItems: GeneratedDigestInput[] = [];
        const { domains, interests, ...generationProfile } = claim.profile;
        const interestPlan = planDigestInterests({
          interestIds: interests,
          legacyDomainIds: domains,
          date: claim.date,
          count: claim.count,
          recentInterestIds: claim.recentInterestIds,
        });
        const allInterests = resolveDigestInterests(interests, domains);
        for (let start = 0; start < claim.count; start += 2) {
          const indexes = Array.from(
            { length: Math.min(2, claim.count - start) },
            (_, offset) => start + offset,
          );
          const batch = await Promise.all(indexes.map((index) => generateWebDigest({
            profile: generationProfile,
            interest: interestPlan[index],
            allInterests,
            itemIndex: index,
            length: digestLengthFor(generationProfile.proficiency, index),
            date: claim.date,
            recentTopics: [...claim.recentTopics, ...generatedItems.map((item) => item.topic)],
            entropyNonce: `${args.learningProfileId}:${claim.date}:${index}:${crypto.randomUUID()}`,
          })));
          generatedItems.push(...batch);
        }
        return generatedItems;
      });

      const saved: Array<{ _id: Id<"digestItems"> }> = await ctx.runMutation(
        internal.digest.completeGeneration,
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
      const message = error instanceof Error ? error.message : "Digest generation failed";
      await ctx.runMutation(internal.digest.failGeneration, {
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
