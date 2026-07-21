import { query } from "../../_generated/server";
import type { Doc } from "../../_generated/dataModel";
import { v } from "convex/values";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { learningPlanOverview } from "../learning_plan/overview";

const DAY_MS = 24 * 60 * 60 * 1000;
const HEATMAP_WEEKS = 16;
const HEATMAP_DAYS = HEATMAP_WEEKS * 7;
const BATTERY_DAYS = 14;

type ActivityBuckets = {
  heatmap: number[];
  dailyScores: number[];
  daysSinceActivity: number | null;
};

function startOfLocalDay(timestamp: number, timezoneOffsetMinutes: number) {
  const offsetMs = timezoneOffsetMinutes * 60 * 1000;
  const localDate = new Date(timestamp - offsetMs);
  return Date.UTC(localDate.getUTCFullYear(), localDate.getUTCMonth(), localDate.getUTCDate()) + offsetMs;
}

function startOfLocalWeek(timestamp: number, timezoneOffsetMinutes: number) {
  const dayStart = startOfLocalDay(timestamp, timezoneOffsetMinutes);
  const weekday = new Date(dayStart - timezoneOffsetMinutes * 60 * 1000).getUTCDay();
  const mondayOffset = weekday === 0 ? 6 : weekday - 1;
  return dayStart - mondayOffset * DAY_MS;
}

function addActivity(
  scoreByDay: Map<number, number>,
  timestamp: number | null,
  score: number,
  timezoneOffsetMinutes: number,
) {
  if (timestamp === null) return;
  const day = startOfLocalDay(timestamp, timezoneOffsetMinutes);
  scoreByDay.set(day, (scoreByDay.get(day) ?? 0) + score);
}

function heatmapLevel(score: number) {
  if (score <= 0) return 0;
  if (score <= 1) return 1;
  if (score <= 3) return 2;
  if (score <= 6) return 3;
  return 4;
}

function buildActivityBuckets(
  terms: Doc<"terms">[],
  readings: Doc<"digestItems">[],
  now: number,
  timezoneOffsetMinutes: number,
): ActivityBuckets {
  const scoreByDay = new Map<number, number>();

  for (const term of terms) {
    addActivity(scoreByDay, term.createdAt, 1, timezoneOffsetMinutes);
    addActivity(scoreByDay, term.lastReviewedAt, 2, timezoneOffsetMinutes);
  }

  for (const item of readings) {
    if (item.status === "complete") {
      addActivity(scoreByDay, item.completedAt ?? item.lastReadAt ?? item.createdAt, 3, timezoneOffsetMinutes);
    }
  }

  const currentWeekStart = startOfLocalWeek(now, timezoneOffsetMinutes);
  const heatmapStart = currentWeekStart - (HEATMAP_WEEKS - 1) * 7 * DAY_MS;
  const today = startOfLocalDay(now, timezoneOffsetMinutes);
  const heatmap = Array.from({ length: HEATMAP_DAYS }, (_, index) => {
    const day = heatmapStart + index * DAY_MS;
    if (day > today) return 0;
    return heatmapLevel(scoreByDay.get(day) ?? 0);
  });

  const dailyScores = Array.from({ length: BATTERY_DAYS }, (_, index) => {
    const daysAgo = BATTERY_DAYS - 1 - index;
    const day = today - daysAgo * DAY_MS;
    return scoreByDay.get(day) ?? 0;
  });

  let daysSinceActivity: number | null = null;
  for (let index = dailyScores.length - 1; index >= 0; index -= 1) {
    if (dailyScores[index] > 0) {
      daysSinceActivity = dailyScores.length - 1 - index;
      break;
    }
  }

  return {
    heatmap,
    dailyScores,
    daysSinceActivity,
  };
}

function languageBattery(dailyScores: number[]) {
  const weightedActivity = dailyScores.reduce((sum, score, index) => {
    const recencyWeight = 0.5 + (index / Math.max(1, dailyScores.length - 1)) * 0.5;
    return sum + score * recencyWeight;
  }, 0);
  const activeDays = dailyScores.filter((score) => score > 0).length;
  const todayScore = dailyScores[dailyScores.length - 1] ?? 0;

  const activityScore = Math.min(1, weightedActivity / 28) * 55;
  const activeDaysScore = Math.min(1, activeDays / 10) * 30;
  const todayMomentum = Math.min(1, todayScore / 3) * 15;

  return Math.round(Math.min(100, activityScore + activeDaysScore + todayMomentum));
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
    const activity = buildActivityBuckets(activeTerms, readings, now, args.timezoneOffsetMinutes);
    const todayStart = startOfLocalDay(now, args.timezoneOffsetMinutes);
    const todayActivity = {
      reviewedTerms: activeTerms.filter((term) => term.lastReviewedAt !== null && term.lastReviewedAt >= todayStart).length,
      capturedTerms: activeTerms.filter((term) => term.createdAt >= todayStart).length,
      completedPieces: readings.filter((item) =>
        item.status === "complete" && (item.completedAt ?? item.lastReadAt ?? item.createdAt) >= todayStart
      ).length,
    };

    const learningPlan = await learningPlanOverview(ctx, {
      userId,
      learningProfileId: learningProfile._id,
      localDate: args.localDate,
      timeZone: args.timeZone,
      now,
      evidence: { terms, deliveryReadings: readings },
    });

    return {
      battery: languageBattery(activity.dailyScores),
      todayActivity,
      daysSinceActivity: activity.daysSinceActivity,
      heatmap: activity.heatmap,
      activeVocabulary: activeTerms.filter((term) => term.status >= 1 || term.reviewCount > 0).length,
      masteredPhrases: activeTerms.filter((term) => term.status >= 4).length,
      completedPieces: readings.filter((item) => item.status === "complete").length,
      termCount: activeTerms.length,
      unreadDelivered: unreadReadings.length,
      nextReadingTitle: nextReading?.title ?? "A short reading from L2 is ready",
      nextReadingPreview: readingPreview(nextReading),
      inboxItems,
      recentTerms: terms.slice(0, 4),
      learningPlan,
    };
  },
});

export {
  get,
};
