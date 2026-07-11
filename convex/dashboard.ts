import { query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { languageValidator } from "./validators";
import { maybeUserId } from "./users";

const DAY_MS = 24 * 60 * 60 * 1000;
const HEATMAP_WEEKS = 16;
const HEATMAP_DAYS = HEATMAP_WEEKS * 7;
const BATTERY_DAYS = 14;

type ActivityBuckets = {
  heatmap: number[];
  dailyScores: number[];
};

function startOfUtcDay(timestamp: number) {
  const date = new Date(timestamp);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function startOfUtcWeek(timestamp: number) {
  const dayStart = startOfUtcDay(timestamp);
  const weekday = new Date(dayStart).getUTCDay();
  const mondayOffset = weekday === 0 ? 6 : weekday - 1;
  return dayStart - mondayOffset * DAY_MS;
}

function addActivity(scoreByDay: Map<number, number>, timestamp: number | null, score: number) {
  if (timestamp === null) return;
  const day = startOfUtcDay(timestamp);
  scoreByDay.set(day, (scoreByDay.get(day) ?? 0) + score);
}

function heatmapLevel(score: number) {
  if (score <= 0) return 0;
  if (score <= 1) return 1;
  if (score <= 3) return 2;
  if (score <= 6) return 3;
  return 4;
}

function buildActivityBuckets(terms: Doc<"terms">[], digestItems: Doc<"digestItems">[], now: number): ActivityBuckets {
  const scoreByDay = new Map<number, number>();

  for (const term of terms) {
    addActivity(scoreByDay, term.createdAt, 1);
    addActivity(scoreByDay, term.lastReviewedAt, 2);
  }

  for (const item of digestItems) {
    if (item.status === "complete") {
      addActivity(scoreByDay, item.completedAt ?? item.lastReadAt ?? item.createdAt, 3);
    }
  }

  const currentWeekStart = startOfUtcWeek(now);
  const heatmapStart = currentWeekStart - (HEATMAP_WEEKS - 1) * 7 * DAY_MS;
  const today = startOfUtcDay(now);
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

  return { heatmap, dailyScores };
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

function digestPreview(item: Doc<"digestItems"> | undefined) {
  if (!item) return "No unread digest yet. L2 will surface the next useful piece here.";
  return item.hook || item.paragraphs[0]?.text || item.topic || "Continue the next unread piece from L2.";
}

export const get = query({
  args: { language: languageValidator },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;

    const terms = await ctx.db
      .query("terms")
      .withIndex("by_userId_and_language_and_createdAt", (q) =>
        q.eq("userId", userId).eq("language", args.language),
      )
      .order("desc")
      .take(500);

    const digestItems = await ctx.db
      .query("digestItems")
      .withIndex("by_userId_and_isDeleted_and_createdAt", (q) =>
        q.eq("userId", userId).eq("isDeleted", false),
      )
      .order("desc")
      .take(200);

    const activeTerms = terms.filter((term) => !term.isArchived);
    const unreadItems = digestItems
      .filter((item) => item.status !== "complete")
      .sort((a, b) => b.createdAt - a.createdAt);
    const nextDigest = unreadItems[0] ?? digestItems[0];
    const inboxItems = unreadItems.slice(0, 3).map((item) => ({
      id: item._id,
      title: item.title,
      preview: digestPreview(item),
    }));
    const activity = buildActivityBuckets(activeTerms, digestItems, Date.now());

    return {
      battery: languageBattery(activity.dailyScores),
      heatmap: activity.heatmap,
      activeVocabulary: activeTerms.filter((term) => term.status >= 1 || term.reviewCount > 0).length,
      masteredPhrases: activeTerms.filter((term) => term.status >= 4).length,
      completedPieces: digestItems.filter((item) => item.status === "complete").length,
      unreadDelivered: unreadItems.length,
      nextDigestTitle: nextDigest?.title ?? "A short reading from L2 is ready",
      nextDigestPreview: digestPreview(nextDigest),
      inboxItems,
      recentTerms: terms.slice(0, 4),
    };
  },
});
