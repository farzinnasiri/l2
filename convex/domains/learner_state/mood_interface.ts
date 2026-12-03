import { v } from "convex/values";
import { internalQuery, mutation, query } from "../../_generated/server";
import { dailyMoodResponseValidator } from "../../schemaValidators";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";
import {
  assertTimeZone,
  localDateAt,
  validatedLocalDate,
} from "../../platform/time/local_calendar";
import { emitSuccess } from "../../platform/observability/wide_events";
import { LOCK_IN_LIGHT_DAY_MOODS } from "../../../src/domains/challenges/lock-in";
import { lightenLockInDay } from "../learning_plan/lock_in";

const getForToday = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    localDate: v.string(),
    timeZone: v.string(),
  },
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const timeZone = assertTimeZone(args.timeZone);
    const localDate = validatedLocalDate(args.localDate, timeZone, Date.now());
    const checkIn = await ctx.db.query("dailyMoodCheckIns")
      .withIndex("by_learningProfileId_and_localDate", (q) => q
        .eq("learningProfileId", args.learningProfileId)
        .eq("localDate", localDate))
      .unique();
    return checkIn
      ? { response: checkIn.response, localDate: checkIn.localDate, updatedAt: checkIn.updatedAt }
      : null;
  },
});

const respond = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    localDate: v.string(),
    timeZone: v.string(),
    response: dailyMoodResponseValidator,
  },
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const timeZone = assertTimeZone(args.timeZone);
    const localDate = validatedLocalDate(args.localDate, timeZone, now);
    const existing = await ctx.db.query("dailyMoodCheckIns")
      .withIndex("by_learningProfileId_and_localDate", (q) => q
        .eq("learningProfileId", args.learningProfileId)
        .eq("localDate", localDate))
      .unique();
    const value = {
      timeZone,
      response: args.response,
      updatedAt: now,
    };
    if (existing) await ctx.db.patch(existing._id, value);
    else {
      await ctx.db.insert("dailyMoodCheckIns", {
        learningProfileId: args.learningProfileId,
        localDate,
        createdAt: now,
        ...value,
      });
    }
    // A low day keeps the lock-in's deadline but drops today's unstarted Learn part.
    if (LOCK_IN_LIGHT_DAY_MOODS.has(args.response)) await lightenLockInDay(ctx, args.learningProfileId, localDate);
    await emitSuccess(ctx, "daily_mood_check_in", String(userId), {
      "daily_mood.learning_profile_id": String(args.learningProfileId),
      "daily_mood.value": args.response,
      "daily_mood.local_date": localDate,
      "daily_mood.time_zone": timeZone,
    });
    return { response: args.response, localDate, updatedAt: now };
  },
});

const getCurrentForPrompt = internalQuery({
  args: {
    learningProfileId: v.id("learningProfiles"),
    presentationNow: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = args.presentationNow ?? Date.now();
    const checkIn = await ctx.db.query("dailyMoodCheckIns")
      .withIndex("by_learningProfileId_and_updatedAt", (q) => q
        .eq("learningProfileId", args.learningProfileId))
      .order("desc")
      .first();
    if (!checkIn || checkIn.response === "dismissed") return null;
    if (localDateAt(now, checkIn.timeZone) !== checkIn.localDate) return null;
    return { mood: checkIn.response, localDate: checkIn.localDate };
  },
});

export { getCurrentForPrompt, getForToday, respond };
