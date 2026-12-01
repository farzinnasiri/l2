import { FEATURES } from "../../../src/constants/features";
import { assertTimeZone } from "../../platform/time/local_calendar";
import { ConvexError, v } from "convex/values";
import { internalQuery, mutation, query } from "../../_generated/server";
import {
  exposureChannelValidator,
  languageValidator,
  desiredLanguageSelfValidator,
  languageArchetypeValidator,
  coachStyleValidator,
  proficiencyLevelValidator,
  trainingRhythmValidator,
  coachScheduleDraftValidator,
} from "../../schemaValidators";
import { getOrCreateUserId, maybeUserId } from "../identity/interface";
import { emitSuccess } from "../../platform/observability/wide_events";
import { ensureScheduleForSetup } from "../coach_access/setup";
import { validatedInterests } from "./interests";
import {
  profileForLanguage,
  requireCompletedLearningProfile,
  requireOwnedLearningProfile,
} from "./ownership";
import { learningProfileView } from "./projection";
import { selectLearningProfilePreparation } from "./preparation";
import { validatedDesiredLanguageSelf } from "./desired_language_self";
import { validatedLanguageArchetype } from "./language_archetype";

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

const completeSetup = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    proficiencyLevel: proficiencyLevelValidator,
    interestAreas: v.array(v.string()),
    interests: v.array(v.string()),
    coachStyle: coachStyleValidator,
    desiredLanguageSelf: desiredLanguageSelfValidator,
    languageArchetype: v.optional(languageArchetypeValidator),
    trainingRhythm: trainingRhythmValidator,
    exposureChannels: v.array(exposureChannelValidator),
    voice: v.optional(v.string()),
    speed: v.optional(v.string()),
    coachSchedule: v.optional(coachScheduleDraftValidator),
    budgetTimeZone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireOwnedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const {
      learningProfileId: _learningProfileId,
      proficiencyLevel,
      interestAreas,
      interests,
      coachStyle,
      desiredLanguageSelf,
      languageArchetype,
      coachSchedule,
      budgetTimeZone,
      ...profile
    } = args;
    void _learningProfileId;
    const calendarGated = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
    if (calendarGated && !coachSchedule) throw new ConvexError({ code: "COACH_SCHEDULE_REQUIRED" });
    const existingSchedule = await ctx.db.query("coachSchedules")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfile._id))
      .unique();
    const pinnedTimeZone = calendarGated ? undefined : (
      learningProfile.budgetTimeZone ?? assertTimeZone(budgetTimeZone ?? existingSchedule?.timeZone ?? coachSchedule?.timeZone ?? "UTC")
    );
    await ctx.db.patch(learningProfile._id, {
      ...(pinnedTimeZone === undefined ? {} : { budgetTimeZone: pinnedTimeZone }),
      ...profile,
      proficiency: proficiencyLevel,
      domains: interestAreas,
      interests: validatedInterests(interests),
      persona: coachStyle,
      desiredLanguageSelf: validatedDesiredLanguageSelf(desiredLanguageSelf),
      languageArchetype: validatedLanguageArchetype(learningProfile.language, languageArchetype),
      setupStatus: "completed",
      commitmentCompleted: true,
      updatedAt: Date.now(),
    });
    await ctx.db.patch(userId, {
      activeLearningProfileId: learningProfile._id,
      updatedAt: Date.now(),
    });
    if (calendarGated && coachSchedule && !existingSchedule) {
      await ensureScheduleForSetup(ctx, { learningProfileId: learningProfile._id, userId, draft: coachSchedule });
    }
    const completed = await ctx.db.get(learningProfile._id);
    if (completed) {
      await selectLearningProfilePreparation(ctx, completed);
    }
    await emitSuccess(ctx, "learning_profile_setup_completed", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "learning_profile.language": learningProfile.language,
      "learning_profile.proficiency": args.proficiencyLevel,
      "commitment.completed": true,
      "learning_profile.language_archetype": languageArchetype ?? "none",
    });
    return completed ? learningProfileView(completed) : null;
  },
});

const update = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    proficiencyLevel: v.optional(proficiencyLevelValidator),
    interestAreas: v.optional(v.array(v.string())),
    interests: v.optional(v.array(v.string())),
    coachStyle: v.optional(coachStyleValidator),
    desiredLanguageSelf: v.optional(desiredLanguageSelfValidator),
    languageArchetype: v.optional(languageArchetypeValidator),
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
    const {
      learningProfileId: _learningProfileId,
      proficiencyLevel,
      interestAreas,
      interests,
      coachStyle,
      desiredLanguageSelf,
      languageArchetype,
      ...updates
    } = args;
    void _learningProfileId;
    await ctx.db.patch(learningProfile._id, {
      ...updates,
      ...(proficiencyLevel === undefined ? {} : { proficiency: proficiencyLevel, examinationProgress: undefined }),
      ...(interestAreas === undefined ? {} : { domains: interestAreas }),
      ...(interests === undefined ? {} : { interests: validatedInterests(interests) }),
      ...(coachStyle === undefined ? {} : { persona: coachStyle }),
      ...(languageArchetype === undefined ? {} : {
        languageArchetype: validatedLanguageArchetype(learningProfile.language, languageArchetype),
      }),
      ...(desiredLanguageSelf === undefined ? {} : {
        desiredLanguageSelf: validatedDesiredLanguageSelf(desiredLanguageSelf),
      }),
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "learning_profile_updated", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "learning_profile.changed_fields": Object.keys(args).filter(
        (key) => key !== "learningProfileId",
      ),
    });
    const updated = await ctx.db.get(learningProfile._id);
    return updated ? learningProfileView(updated) : null;
  },
});

export {
  list,
  getActive,
  get,
  getStored,
  create,
  setActive,
  completeSetup,
  update,
};
