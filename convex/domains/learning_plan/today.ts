import type { Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { learnerDay } from "../learning_profile/clock";
import { instantForLocal } from "../../platform/time/local_calendar";
import { readingChatHomeSummary } from "../reading/chat_home_summary";
import { vocabularyChatHomeSummary } from "../vocabulary/chat_home_summary";
import { everydayJourneyProjectionForProfile } from "../vocabulary/everyday_journey";
import { conversationStarters } from "../coaching/chat_suggestions";
import { todayLearningPlanOverview } from "./interface";
import { currentLockIn } from "./challenges_interface";

export async function learnerToday(ctx: QueryCtx, learningProfileId: Id<"learningProfiles">) {
  const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, learningProfileId);
  const { localDate, timeZone } = learnerDay(learningProfile);
  const todayStart = instantForLocal(localDate, 0, timeZone);
  const [vocabulary, reading] = await Promise.all([
    vocabularyChatHomeSummary(ctx, learningProfile._id, todayStart),
    readingChatHomeSummary(ctx, learningProfile._id, todayStart),
  ]);
  const [learningPlan, everydayJourney, lockIn] = await Promise.all([
    todayLearningPlanOverview(ctx, {
      userId,
      learningProfileId: learningProfile._id,
      localDate,
      timeZone,
      evidence: { terms: vocabulary.terms, deliveryReadings: reading.readings },
    }),
    everydayJourneyProjectionForProfile(ctx, learningProfile._id, localDate),
    currentLockIn(ctx, learningProfile),
  ]);
  return {
    localDate,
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
    lockIn,
    everydayJourney,
    conversationStarters: conversationStarters(learningProfile, localDate),
  };
}
