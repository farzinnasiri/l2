import { query } from "../../_generated/server";
import { v } from "convex/values";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { todayLearningPlanOverview } from "../learning_plan/interface";
import { readingChatHomeSummary } from "../reading/chat_home_summary";
import { instantForLocal } from "../../platform/time/local_calendar";
import { learnerDay, legacyClientClockArgs } from "../learning_profile/clock";
import { everydayJourneyProjectionForProfile } from "../vocabulary/everyday_journey";
import { vocabularyChatHomeSummary } from "../vocabulary/chat_home_summary";
import { conversationStarters } from "./chat_suggestions";

const get = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    ...legacyClientClockArgs,
    timezoneOffsetMinutes: v.optional(v.number()),
    now: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const { localDate, timeZone } = learnerDay(learningProfile);
    const todayStart = instantForLocal(localDate, 0, timeZone);
    const [vocabulary, reading] = await Promise.all([
      vocabularyChatHomeSummary(ctx, learningProfile._id, todayStart),
      readingChatHomeSummary(ctx, learningProfile._id, todayStart),
    ]);

    const [learningPlan, everydayJourney] = await Promise.all([
      todayLearningPlanOverview(ctx, {
        userId,
        learningProfileId: learningProfile._id,
        localDate,
        timeZone,
        evidence: { terms: vocabulary.terms, deliveryReadings: reading.readings },
      }),
      everydayJourneyProjectionForProfile(
        ctx,
        learningProfile._id,
        localDate,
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
      localDate,
      conversationStarters: conversationStarters(learningProfile, localDate),
    };
  },
});

export {
  get,
};
