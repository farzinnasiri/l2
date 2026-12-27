import { assertTimeZone } from "../../platform/time/local_calendar";
import { ConvexError, v } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type MutationCtx } from "../../_generated/server";
import { learningGoal, type GoalChoice } from "../../../shared/learning-profile/goal";
import { overallLevelScore } from "../../../shared/learning-profile/learner_level";
import { checkedLevel, speakingWithSample } from "../../../shared/learning-profile/level_check/engine";
import { currentLevelScore, levelMeasuredNow } from "../learning_plan/evidence";
import { coachStyleValidator, goalChoiceValidator, languageValidator, levelCheckStartValidator } from "../../schemaValidators";
import { getOrCreateUserId, maybeUserId } from "../identity/interface";
import { emitSuccess } from "../../platform/observability/wide_events";
import { validatedInterests } from "./interests";
import {
  profileForLanguage,
  requireCompletedLearningProfile,
  requireOwnedLearningProfile,
} from "./ownership";
import { learningProfileView } from "./projection";
import { advanceLearnerDay, learnerDay } from "./clock";
import { selectLearningProfilePreparation } from "./preparation";

export { requireCompletedLearningProfile, requireOwnedLearningProfile };

const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return [];
    const profiles = await ctx.db
      .query("learningProfiles")
      .withIndex("by_userId_and_updatedAt", (q) => q.eq("userId", userId))
      .order("asc")
      .collect();
    return profiles.map(learningProfileView);
  },
});

const getActive = query({
  args: {},
  handler: async (ctx) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    if (!user?.activeLearningProfileId) return null;
    const learningProfile = await ctx.db.get(user.activeLearningProfileId);
    return learningProfile?.userId === userId ? learningProfileView(learningProfile) : null;
  },
});

const get = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const learningProfile = await ctx.db.get(args.learningProfileId);
    return learningProfile?.userId === userId ? learningProfileView(learningProfile) : null;
  },
});

const getStored = internalQuery({
  args: { learningProfileId: v.optional(v.id("learningProfiles")) },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    if (args.learningProfileId) {
      const learningProfile = await ctx.db.get(args.learningProfileId);
      return learningProfile?.userId === userId ? learningProfile : null;
    }
    const user = await ctx.db.get(userId);
    if (!user?.activeLearningProfileId) return null;
    const learningProfile = await ctx.db.get(user.activeLearningProfileId);
    return learningProfile?.userId === userId ? learningProfile : null;
  },
});

const create = mutation({
  args: { learningLanguage: languageValidator },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx);
    const existing = await profileForLanguage(ctx, userId, args.learningLanguage);
    if (existing) {
      await ctx.db.patch(userId, {
        activeLearningProfileId: existing._id,
        updatedAt: Date.now(),
      });
      return learningProfileView(existing);
    }

    const now = Date.now();
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: args.learningLanguage,
      setupStatus: "pending_setup",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(userId, {
      activeLearningProfileId: learningProfileId,
      updatedAt: now,
    });
    await emitSuccess(ctx, "learning_profile_created", String(userId), {
      "learning_profile.id": String(learningProfileId),
      "learning_profile.language": args.learningLanguage,
    });
    const created = await ctx.db.get(learningProfileId);
    return created ? learningProfileView(created) : null;
  },
});

const setActive = mutation({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireOwnedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    await ctx.db.patch(userId, {
      activeLearningProfileId: learningProfile._id,
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "learning_profile_activated", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "learning_profile.language": learningProfile.language,
    });
    return learningProfileView(learningProfile);
  },
});

const saveLevelCheck = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    start: v.union(v.literal("zero"), levelCheckStartValidator),
    answers: v.array(v.object({ itemId: v.string(), choice: v.number() })),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireOwnedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const measured = args.start === "zero"
      ? { understanding: 0, speaking: 0 }
      : checkedLevel(learningProfile.language, args.start, args.answers);
    await ctx.db.patch(learningProfile._id, {
      level: {
        ...await levelMeasuredNow(ctx, learningProfile, measured, now),
        source: args.start === "zero" ? "zero" : "check",
      },
      updatedAt: now,
    });
    await emitSuccess(ctx, "level_check_saved", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "level_check.start": args.start,
      "level_check.answers": args.answers.length,
      "level_check.understanding": measured.understanding,
      "level_check.speaking": measured.speaking,
    });
    return learningProfileView((await ctx.db.get(learningProfile._id))!);
  },
});

const applyWrittenSample = internalMutation({
  args: { learningProfileId: v.id("learningProfiles"), measuredAt: v.number(), sampleScore: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedLearningProfile(ctx, args.learningProfileId);
    const level = learningProfile.level;
    if (!level || level.measuredAt !== args.measuredAt) return null;
    await ctx.db.patch(learningProfile._id, {
      level: { ...level, speaking: speakingWithSample(level.speaking, args.sampleScore) },
      updatedAt: Date.now(),
    });
    return null;
  },
});

const completeSetup = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    interests: v.array(v.string()),
    goal: goalChoiceValidator,
    budgetTimeZone: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireOwnedLearningProfile(ctx, args.learningProfileId);
    if (!learningProfile.level) throw new ConvexError("Check your level first.");
    const now = Date.now();
    const budgetTimeZone = learningProfile.budgetTimeZone ?? assertTimeZone(args.budgetTimeZone);
    const goal = learningGoal(args.goal, {
      startScore: overallLevelScore(learningProfile.level),
      language: learningProfile.language,
      today: learnerDay({ budgetTimeZone }, now).localDate,
    });
    await ctx.db.patch(learningProfile._id, {
      budgetTimeZone,
      interests: validatedInterests(args.interests),
      goal,
      setupStatus: "completed",
      updatedAt: now,
    });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfile._id, updatedAt: now });
    const completed = (await ctx.db.get(learningProfile._id))!;
    await advanceLearnerDay(ctx, completed);
    await selectLearningProfilePreparation(ctx, completed);
    await emitSuccess(ctx, "learning_profile_setup_completed", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "learning_profile.language": learningProfile.language,
      "learning_profile.level_score": goal.startScore,
      "learning_profile.destination": goal.destination,
      "learning_profile.minutes_per_day": goal.minutesPerDay,
    });
    return learningProfileView(completed);
  },
});

const update = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    interests: v.optional(v.array(v.string())),
    goal: v.optional(goalChoiceValidator),
    coachStyle: v.optional(coachStyleValidator),
    voice: v.optional(v.string()),
    speed: v.optional(v.string()),
    l2CheckIns: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const { learningProfileId: _learningProfileId, interests, goal, coachStyle, ...updates } = args;
    void _learningProfileId;
    const now = Date.now();
    await ctx.db.patch(learningProfile._id, {
      ...updates,
      ...(interests === undefined ? {} : { interests: validatedInterests(interests) }),
      ...(goal === undefined ? {} : { goal: await changedGoal(ctx, learningProfile, goal, now) }),
      ...(coachStyle === undefined ? {} : { persona: coachStyle }),
      updatedAt: now,
    });
    await emitSuccess(ctx, "learning_profile_updated", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "learning_profile.changed_fields": Object.keys(args).filter((key) => key !== "learningProfileId"),
    });
    return learningProfileView((await ctx.db.get(learningProfile._id))!);
  },
});

async function changedGoal(ctx: MutationCtx, profile: Doc<"learningProfiles">, choice: GoalChoice, now: number) {
  const sameCourse = profile.goal?.destination === choice.destination && profile.goal.months === choice.months;
  if (profile.goal && sameCourse) return { ...profile.goal, priorities: choice.priorities, passive: choice.passive };
  return learningGoal(choice, {
    startScore: await currentLevelScore(ctx, profile, now),
    language: profile.language,
    today: learnerDay(profile, now).localDate,
  });
}

export {
  list,
  getActive,
  get,
  getStored,
  create,
  saveLevelCheck,
  applyWrittenSample,
  setActive,
  completeSetup,
  update,
};
