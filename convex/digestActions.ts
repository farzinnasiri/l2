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
import { createWideEvent } from "../src/lib/wide-events";
import { planDigestInterests, resolveDigestInterests } from "../src/lib/digest-interests";

type PrepareResult =
  | { shouldGenerate: false; reason: string }
  | {
      shouldGenerate: true;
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

export const generateForUser = internalAction({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<{ generated: number; reason: string }> => {
    const claim: PrepareResult = await ctx.runMutation(internal.digest.prepareGeneration, args);
    if (!claim.shouldGenerate) return { generated: 0, reason: claim.reason };

    const event = createWideEvent("daily_digest_generation")
      .setUser(String(args.userId), {
        proficiency: claim.profile.proficiency,
        targetLanguage: claim.profile.targetLanguage,
      })
      .set("digest.date", claim.date)
      .set("digest.requested_count", claim.count)
      .startTiming("generation");

    try {
      const items: GeneratedDigestInput[] = [];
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
            recentTopics: [...claim.recentTopics, ...items.map((item) => item.topic)],
            entropyNonce: `${args.userId}:${claim.date}:${index}:${crypto.randomUUID()}`,
        })));
        items.push(...batch);
      }

      const saved: Array<{ _id: Id<"digestItems"> }> = await ctx.runMutation(
        internal.digest.completeGeneration,
        { userId: args.userId, date: claim.date, attemptCount: claim.attemptCount, items },
      );
      event
        .endTiming("generation")
        .set("digest.generated_count", saved.length)
        .set("digest.topics", items.map((item) => item.topic))
        .success()
        .emit();
      return { generated: saved.length, reason: "complete" };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Digest generation failed";
      await ctx.runMutation(internal.digest.failGeneration, {
        userId: args.userId,
        date: claim.date,
        attemptCount: claim.attemptCount,
        error: message,
      });
      event.endTiming("generation").failure(message).emit();
      return { generated: 0, reason: "failed" };
    }
  },
});
