import { ConvexError, v } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import { mutation, type MutationCtx } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { collectLearningPlanState } from "./evidence";
import { validatedLocalDate } from "../../platform/time/local_calendar";
import { emitSuccess } from "../../platform/observability/wide_events";
import {
  comprehensionLevelValidator,
  exposureAttentionModeValidator,
  exposureSourceValidator,
  exposureSubtitleModeValidator,
} from "../../schemaValidators";
import {
  dailyExposureCredits,
  dailyExposureTarget,
  effectiveExposureMinutes,
  EXPOSURE_POLICY_VERSION,
  sourceHasVisuals,
} from "../../../src/domains/learning-plan/exposure";
import { completeLearningActivity } from "./evidence";
import { removeActivityEvidence } from "./activity_evidence";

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

async function recalculateExposureEvidenceCredits(
  ctx: MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  localDate: string,
) {
  const entries = await ctx.db.query("exposureEntries")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("localDate", localDate),
    )
    .take(24);
  let effectiveMinutes = 0;
  let credited = 0;
  for (const entry of entries) {
    effectiveMinutes += effectiveExposureMinutes(
      entry.durationMinutes,
      entry.comprehensionLevel,
    );
    const nextCredits = dailyExposureCredits(
      effectiveMinutes,
      entry.targetEffectiveMinutes,
    );
    const evidence = await ctx.db.query("activityEvidence")
      .withIndex("by_sourceKind_and_sourceId", (q) => q
        .eq("sourceKind", "exposure_entry")
        .eq("sourceId", String(entry._id)))
      .unique();
    if (evidence) await ctx.db.patch(evidence._id, { credits: nextCredits - credited });
    credited = nextCredits;
  }
}

const log = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    localDate: v.string(),
    timeZone: v.string(),
    durationMinutes: v.number(),
    comprehensionLevel: v.optional(comprehensionLevelValidator),
    attentionMode: v.optional(exposureAttentionModeValidator),
    source: v.optional(exposureSourceValidator),
    subtitleMode: v.optional(exposureSubtitleModeValidator),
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
    if (args.subtitleMode !== undefined && args.source !== "film_tv") {
      throw new ConvexError("Subtitles can only be recorded for film or TV");
    }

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
      attentionMode: args.attentionMode,
      targetEffectiveMinutes,
      source: args.source,
      subtitleMode: args.subtitleMode,
      hadVisuals: sourceHasVisuals(args.source),
      topics,
      note,
      policyVersion: EXPOSURE_POLICY_VERSION,
      createdAt: now,
      updatedAt: now,
    });
    const effectiveBefore = existing.reduce(
      (total, entry) => total + effectiveExposureMinutes(
        entry.durationMinutes,
        entry.comprehensionLevel,
      ),
      0,
    );
    const creditsBefore = dailyExposureCredits(effectiveBefore, targetEffectiveMinutes);
    const creditsAfter = dailyExposureCredits(
      effectiveBefore + effectiveExposureMinutes(args.durationMinutes, args.comprehensionLevel),
      targetEffectiveMinutes,
    );
    if (args.comprehensionLevel !== undefined) {
      await completeLearningActivity(ctx, {
        userId,
        learningProfileId: learningProfile._id,
        family: "input",
        launchKind: "exposure",
        sourceKind: "exposure_entry",
        sourceId: String(entryId),
        credits: creditsAfter - creditsBefore,
        occurredAt: now,
      });
    }
    await emitSuccess(ctx, "outside_l2_exposure_logged", String(userId), {
      "exposure.entry_id": String(entryId),
      "exposure.duration_minutes": args.durationMinutes,
      "exposure.comprehension_level": args.comprehensionLevel ?? "unrated",
      "exposure.attention_mode": args.attentionMode ?? "unspecified",
      "exposure.source": args.source ?? "unspecified",
      "exposure.subtitle_mode": args.subtitleMode ?? "unspecified",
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
    const now = Date.now();
    await ctx.db.delete(entry._id);
    await removeActivityEvidence(ctx, {
      learningProfileId: learningProfile._id,
      sourceKind: "exposure_entry",
      sourceId: String(entry._id),
      now,
    });
    await recalculateExposureEvidenceCredits(
      ctx,
      learningProfile._id,
      entry.localDate,
    );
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
