import { query } from "../../_generated/server";
import { v } from "convex/values";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { todayLearningPlanOverview } from "../learning_plan/interface";
import { readingChatHomeSummary } from "../reading/chat_home_summary";
import { everydayJourneyProjectionForProfile } from "../vocabulary/everyday_journey";
import { vocabularyChatHomeSummary } from "../vocabulary/chat_home_summary";

function startOfLocalDay(timestamp: number, timezoneOffsetMinutes: number) {
  const offsetMs = timezoneOffsetMinutes * 60 * 1000;
  const localDate = new Date(timestamp - offsetMs);
  return Date.UTC(localDate.getUTCFullYear(), localDate.getUTCMonth(), localDate.getUTCDate()) + offsetMs;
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
    const now = args.now;
    const todayStart = startOfLocalDay(now, args.timezoneOffsetMinutes);
    const [vocabulary, reading] = await Promise.all([
      vocabularyChatHomeSummary(ctx, learningProfile._id, todayStart),
      readingChatHomeSummary(ctx, learningProfile._id, todayStart),
    ]);

    const [learningPlan, everydayJourney] = await Promise.all([
      todayLearningPlanOverview(ctx, {
        userId,
        learningProfileId: learningProfile._id,
        localDate: args.localDate,
        timeZone: args.timeZone,
        now,
        evidence: { terms: vocabulary.terms, deliveryReadings: reading.readings },
      }),
      everydayJourneyProjectionForProfile(
        ctx,
        learningProfile._id,
        args.localDate,
      ),
    ]);

    return {
      todayActivity: {
        reviewedTerms: vocabulary.reviewedToday,
        capturedTerms: vocabulary.capturedToday,
        completedPieces: reading.completedToday,
      },
      daysSinceActivity: learningPlan.daysSinceActivity,
      completedPieces: reading.completedPieces,
      termCount: vocabulary.termCount,
      unreadDelivered: reading.unreadDelivered,
      inboxItems: reading.inboxItems,
      learningPlan,
      everydayJourney,
    };
  },
});

export {
  get,
};
