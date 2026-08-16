import { query } from "../../_generated/server";
import type { Doc } from "../../_generated/dataModel";
import { v } from "convex/values";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { learningPlanOverview } from "../learning_plan/overview";
import { everydayJourneyProjectionForProfile } from "../vocabulary/everyday_journey";

function startOfLocalDay(timestamp: number, timezoneOffsetMinutes: number) {
  const offsetMs = timezoneOffsetMinutes * 60 * 1000;
  const localDate = new Date(timestamp - offsetMs);
  return Date.UTC(localDate.getUTCFullYear(), localDate.getUTCMonth(), localDate.getUTCDate()) + offsetMs;
}

function readingPreview(item: Doc<"digestItems"> | undefined) {
  if (!item) return "No unread reading yet. L2 will surface the next useful piece here.";
  return item.hook || item.paragraphs[0]?.text || item.topic || "Continue the next unread piece from L2.";
}

const get = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    timezoneOffsetMinutes: v.number(),
    localDate: v.string(),
    timeZone: v.string(),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);

    const terms = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .order("desc")
      .take(500);

    const readings = await ctx.db
      .query("digestItems")
      .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false),
      )
      .order("desc")
      .take(200);

    const activeTerms = terms.filter((term) => !term.isArchived);
    const unreadReadings = readings
      .filter((item) => item.status !== "complete")
      .sort((a, b) => b.createdAt - a.createdAt);
    const nextReading = unreadReadings[0] ?? readings[0];
    const inboxItems = unreadReadings.slice(0, 3).map((item) => ({
      id: item._id,
      title: item.title,
      preview: readingPreview(item),
    }));
    const now = args.now;
    const todayStart = startOfLocalDay(now, args.timezoneOffsetMinutes);
    const todayActivity = {
      reviewedTerms: activeTerms.filter((term) => term.lastReviewedAt !== null && term.lastReviewedAt >= todayStart).length,
      capturedTerms: activeTerms.filter((term) => term.createdAt >= todayStart).length,
      completedPieces: readings.filter((item) =>
        item.status === "complete" && (item.completedAt ?? item.lastReadAt ?? item.createdAt) >= todayStart
      ).length,
    };

    const [learningPlan, everydayJourney] = await Promise.all([
      learningPlanOverview(ctx, {
        userId,
        learningProfileId: learningProfile._id,
        localDate: args.localDate,
        timeZone: args.timeZone,
        now,
        evidence: { terms, deliveryReadings: readings },
      }),
      everydayJourneyProjectionForProfile(
        ctx,
        learningProfile._id,
        args.localDate,
      ),
    ]);

    return {
      battery: learningPlan.languageBattery,
      todayActivity,
      daysSinceActivity: learningPlan.daysSinceActivity,
      heatmap: learningPlan.heatmap,
      activeVocabulary: activeTerms.filter((term) => term.status >= 1 || term.reviewCount > 0).length,
      masteredPhrases: activeTerms.filter((term) => term.status >= 4).length,
      completedPieces: readings.filter((item) => item.status === "complete").length,
      termCount: activeTerms.length,
      unreadDelivered: unreadReadings.length,
      nextReadingTitle: nextReading?.title ?? "A short reading from L2 is ready",
      nextReadingPreview: readingPreview(nextReading),
      inboxItems,
      learningPlan,
      everydayJourney,
    };
  },
});

export {
  get,
};
