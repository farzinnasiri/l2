import { ConvexError, v } from "convex/values";
import { mutation } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { collectLearningPlanState } from "./evidence";
import { validatedLocalDate } from "./time";
import { emitSuccess } from "../../platform/observability/wide_events";
import { comprehensionLevelValidator, exposureSourceValidator } from "../../schemaValidators";
import { dailyExposureTarget, EXPOSURE_POLICY_VERSION, sourceHasVisuals } from "../../../src/domains/learning-plan/exposure";

const MAX_DURATION_MINUTES = 12 * 60;
const MAX_TOPICS = 8;
const MAX_TOPIC_LENGTH = 40;
const MAX_NOTE_LENGTH = 500;

function cleanTopics(values: string[]) {
  const topics = [...new Set(values.map((value) => value.trim()).filter(Boolean))];
  if (topics.length > MAX_TOPICS || topics.some((topic) => topic.length > MAX_TOPIC_LENGTH)) {
    throw new ConvexError("Choose up to 8 short topics");
  }
  return topics;
}

const log = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    localDate: v.string(),
    timeZone: v.string(),
    durationMinutes: v.number(),
    comprehensionLevel: comprehensionLevelValidator,
    source: v.optional(exposureSourceValidator),
    topics: v.array(v.string()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    if (!Number.isInteger(args.durationMinutes) || args.durationMinutes < 5 || args.durationMinutes > MAX_DURATION_MINUTES) {
      throw new ConvexError("Duration must be between 5 minutes and 12 hours");
    }
    const topics = cleanTopics(args.topics);
    const note = args.note?.trim() || undefined;
    if (note && note.length > MAX_NOTE_LENGTH) throw new ConvexError("Keep the note under 500 characters");

    const now = Date.now();
    const localDate = validatedLocalDate(args.localDate, args.timeZone, now);
    const existing = await ctx.db.query("exposureEntries")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("localDate", localDate),
      )
      .take(24);
    let targetEffectiveMinutes = existing[0]?.targetEffectiveMinutes;
    if (!targetEffectiveMinutes) {
      const state = await collectLearningPlanState(ctx, {
        userId,
        learningProfileId: learningProfile._id,
        localDate,
        timeZone: args.timeZone,
        now,
      });
      targetEffectiveMinutes = dailyExposureTarget(state).targetEffectiveMinutes;
    }

    const entryId = await ctx.db.insert("exposureEntries", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      localDate,
      timeZone: args.timeZone,
      durationMinutes: args.durationMinutes,
      comprehensionLevel: args.comprehensionLevel,
      targetEffectiveMinutes,
      source: args.source,
      hadVisuals: sourceHasVisuals(args.source),
      topics,
      note,
      policyVersion: EXPOSURE_POLICY_VERSION,
      createdAt: now,
      updatedAt: now,
    });
    await emitSuccess(ctx, "outside_l2_exposure_logged", String(userId), {
      "exposure.entry_id": String(entryId),
      "exposure.duration_minutes": args.durationMinutes,
      "exposure.comprehension_level": args.comprehensionLevel,
      "exposure.source": args.source ?? "unspecified",
      "exposure.had_visuals": sourceHasVisuals(args.source) ?? "unspecified",
      "exposure.topic_count": topics.length,
    });
    return entryId;
  },
});

const remove = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    entryId: v.id("exposureEntries"),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const entry = await ctx.db.get(args.entryId);
    if (!entry || entry.learningProfileId !== learningProfile._id) throw new ConvexError("Exposure entry not found");
    await ctx.db.delete(entry._id);
    await emitSuccess(ctx, "outside_l2_exposure_removed", String(userId), {
      "exposure.entry_id": String(entry._id),
    });
    return null;
  },
});

export {
  log,
  remove,
};
