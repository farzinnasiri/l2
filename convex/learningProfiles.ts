import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  exposureChannelValidator,
  languageValidator,
  missionValidator,
  personaValidator,
  proficiencyValidator,
  trainingRhythmValidator,
  coachScheduleDraftValidator,
} from "./validators";
import { getOrCreateUserId, maybeUserId } from "./users";
import { emitSuccess } from "./platform/observability/wide_events";
import { ensureScheduleForSetup } from "./domains/coach_access/setup";
import { validatedInterests } from "./domains/learning_profile/interests";
import {
  profileForLanguage,
  requireCompletedLearningProfile,
  requireOwnedLearningProfile,
} from "./domains/learning_profile/ownership";

export { requireCompletedLearningProfile, requireOwnedLearningProfile };

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return [];
    return await ctx.db
      .query("learningProfiles")
      .withIndex("by_userId_and_updatedAt", (q) => q.eq("userId", userId))
      .order("asc")
      .collect();
  },
});

export const getActive = query({
  args: {},
  handler: async (ctx) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    if (!user?.activeLearningProfileId) return null;
    const learningProfile = await ctx.db.get(user.activeLearningProfileId);
    return learningProfile?.userId === userId ? learningProfile : null;
  },
});

export const get = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const learningProfile = await ctx.db.get(args.learningProfileId);
    return learningProfile?.userId === userId ? learningProfile : null;
  },
});

export const create = mutation({
  args: { language: languageValidator },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx);
    const existing = await profileForLanguage(ctx, userId, args.language);
    if (existing) {
      await ctx.db.patch(userId, {
        activeLearningProfileId: existing._id,
        updatedAt: Date.now(),
      });
      return existing;
    }

    const now = Date.now();
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: args.language,
      setupStatus: "pending_setup",
      commitmentCompleted: false,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(userId, {
      activeLearningProfileId: learningProfileId,
      updatedAt: now,
    });
    await emitSuccess(ctx, "learning_profile_created", String(userId), {
      "learning_profile.id": String(learningProfileId),
      "learning_profile.language": args.language,
    });
    return await ctx.db.get(learningProfileId);
  },
});

export const setActive = mutation({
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
    return learningProfile;
  },
});

export const completeSetup = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    proficiency: proficiencyValidator,
    domains: v.array(v.string()),
    interests: v.array(v.string()),
    persona: personaValidator,
    learningGoals: v.array(missionValidator),
    trainingRhythm: trainingRhythmValidator,
    exposureChannels: v.array(exposureChannelValidator),
    voice: v.optional(v.string()),
    speed: v.optional(v.string()),
    coachSchedule: coachScheduleDraftValidator,
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireOwnedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const { learningProfileId: _learningProfileId, interests, coachSchedule, ...profile } = args;
    void _learningProfileId;
    await ctx.db.patch(learningProfile._id, {
      ...profile,
      interests: validatedInterests(interests),
      setupStatus: "completed",
      commitmentCompleted: true,
      updatedAt: Date.now(),
    });
    await ctx.db.patch(userId, {
      activeLearningProfileId: learningProfile._id,
      updatedAt: Date.now(),
    });
    const existingSchedule = await ctx.db.query("coachSchedules").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfile._id)).unique();
    if (!existingSchedule) await ensureScheduleForSetup(ctx, { learningProfileId: learningProfile._id, userId, draft: coachSchedule });
    await emitSuccess(ctx, "learning_profile_setup_completed", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "learning_profile.language": learningProfile.language,
      "learning_profile.proficiency": args.proficiency,
      "commitment.completed": true,
    });
    return await ctx.db.get(learningProfile._id);
  },
});

export const update = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    proficiency: v.optional(proficiencyValidator),
    domains: v.optional(v.array(v.string())),
    interests: v.optional(v.array(v.string())),
    persona: v.optional(personaValidator),
    learningGoals: v.optional(v.array(missionValidator)),
    trainingRhythm: v.optional(trainingRhythmValidator),
    exposureChannels: v.optional(v.array(exposureChannelValidator)),
    voice: v.optional(v.string()),
    speed: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireOwnedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const { learningProfileId: _learningProfileId, interests, ...updates } = args;
    void _learningProfileId;
    await ctx.db.patch(learningProfile._id, {
      ...updates,
      ...(interests === undefined ? {} : { interests: validatedInterests(interests) }),
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "learning_profile_updated", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "learning_profile.changed_fields": Object.keys(args).filter(
        (key) => key !== "learningProfileId",
      ),
    });
    return await ctx.db.get(learningProfile._id);
  },
});
