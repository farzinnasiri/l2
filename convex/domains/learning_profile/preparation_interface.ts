import { FEATURES } from "../../../src/constants/features";
import type { Doc, Id } from "../../_generated/dataModel";
import { v } from "convex/values";
import {
  internalMutation,
  mutation,
  query,
} from "../../_generated/server";
import { internal } from "../../_generated/api";
import { preparedTermValidator } from "../../schemaValidators";
import { assignedAccessPlanKey } from "../access/plans";
import { insertPreparedTerms } from "../vocabulary/preparation";
import { requireOwnedLearningProfile } from "./ownership";
import {
  ensureLearningProfilePreparation,
  learningProfilePreparationIsReady,
  PREPARATION_LEASE_MS,
  PREPARATION_MAX_ATTEMPTS,
} from "./preparation";
import { localDateAt } from "../../platform/time/local_calendar";
import { desiredLanguageSelfForCompletedProfile } from "./desired_language_self";

const PREPARATION_WITHOUT_READINGS = 2;

function needsReadingRetirement(preparation: Doc<"learningProfilePreparations">) {
  return !FEATURES.DAILY_DELIVERY_ENABLED
    && (preparation.preparationVersion ?? 1) < PREPARATION_WITHOUT_READINGS
    && !learningProfilePreparationIsReady(preparation);
}

function preparationStatus(preparation: Doc<"learningProfilePreparations">) {
  if (learningProfilePreparationIsReady(preparation)) return "ready" as const;
  // Existing clients call ensure when they see "selected". Let them restart an
  // interrupted V1 preparation immediately after Daily Delivery is retired.
  if (needsReadingRetirement(preparation)) return "selected" as const;
  return preparation.status === "ready" ? "pending" as const : preparation.status;
}

const retiredReadingFields = {
  preparationVersion: PREPARATION_WITHOUT_READINGS,
  requestedReadingCount: 0,
  generatedReadingCount: 0,
  readingIds: undefined,
};

const ensure = mutation({
  args: { learningProfileId: v.id("learningProfiles"), retry: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    if (!FEATURES.DAILY_DELIVERY_ENABLED && learningProfile.setupStatus === "completed") {
      const preparation = await ctx.db.query("learningProfilePreparations")
        .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfile._id))
        .unique();
      if (preparation && needsReadingRetirement(preparation)) {
        await ctx.db.patch(preparation._id, {
          ...retiredReadingFields,
          status: "pending",
          attemptLimit: Math.max(
            preparation.attemptLimit ?? PREPARATION_MAX_ATTEMPTS,
            preparation.attemptCount + 1,
          ),
          error: undefined,
          updatedAt: Date.now(),
        });
        await ctx.scheduler.runAfter(0, internal.domains.learning_profile.preparation_actions_interface.run, {
          learningProfileId: learningProfile._id,
        });
        return true;
      }
    }
    return await ensureLearningProfilePreparation(ctx, learningProfile, args.retry);
  },
});

const get = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedLearningProfile(
      ctx,
      args.learningProfileId,
    );

    const preparation = await ctx.db
      .query("learningProfilePreparations")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .unique();
    if (!preparation) return null;

    const [storedTerms, readings] = await Promise.all([
      ctx.db
        .query("terms")
        .withIndex("by_learningProfileId_and_createdAt", (q) =>
          q.eq("learningProfileId", learningProfile._id),
        )
        .order("desc")
        .take(preparation.generatedTermCount),
      needsReadingRetirement(preparation) || !preparation.requestedReadingCount ? [] : preparation.readingIds?.length
        ? Promise.all(preparation.readingIds.map((id) => ctx.db.get(id)))
            .then((items) => items.filter((item) => item !== null))
        : ctx.db
            .query("digestItems")
            .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) =>
              q.eq("learningProfileId", learningProfile._id).eq("isDeleted", false),
            )
            .order("desc")
            .take(preparation.requestedReadingCount),
    ]);
    return {
      status: preparationStatus(preparation),
      welcomeCompleted: preparation.welcomeCompletedAt !== undefined,
      error: preparation.error ?? null,
      terms: storedTerms.map((term) => {
        const meaning = term.meanings[0];
        const example = meaning?.examples[0];
        return {
          term: term.term,
          meaning: meaning?.translation ?? "",
          grammaticalContext: meaning?.grammaticalContext ?? "",
          contextPhrase: example?.text ?? "",
          contextTranslation: example?.translation ?? "",
        };
      }),
      readings: readings.map((reading) => ({
        id: reading._id,
        title: reading.title,
      })),
    };
  },
});

const getGate = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const preparation = await ctx.db
      .query("learningProfilePreparations")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .unique();
    return preparation
      ? {
          status: preparationStatus(preparation),
          welcomeCompleted: preparation.welcomeCompletedAt !== undefined,
        }
      : null;
  },
});

const completeWelcome = mutation({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const preparation = await ctx.db
      .query("learningProfilePreparations")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .unique();
    if (!preparation || !learningProfilePreparationIsReady(preparation)) {
      throw new Error("Your personalized setup is not ready yet");
    }
    if (preparation.welcomeCompletedAt === undefined) {
      const now = Date.now();
      await ctx.db.patch(preparation._id, {
        welcomeCompletedAt: now,
        updatedAt: now,
      });
    }
    return true;
  },
});

const claim = internalMutation({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile || learningProfile.setupStatus !== "completed") {
      return { shouldRun: false as const, reason: "profile_unavailable" };
    }
    const user = await ctx.db.get(learningProfile.userId);
    if (!user) return { shouldRun: false as const, reason: "profile_unavailable" };
    const preparation = await ctx.db
      .query("learningProfilePreparations")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .unique();
    if (!preparation || learningProfilePreparationIsReady(preparation)) {
      return { shouldRun: false as const, reason: "not_pending" };
    }
    if (preparation.status === "selected") {
      return { shouldRun: false as const, reason: "not_started" };
    }
    const retireReadings = needsReadingRetirement(preparation);
    const attemptLimit = preparation.attemptLimit ?? PREPARATION_MAX_ATTEMPTS;
    const running = preparation.status !== "pending" && preparation.status !== "failed";
    if (preparation.status === "ready" && !retireReadings) {
      return { shouldRun: false as const, reason: "not_pending" };
    }
    if (!retireReadings && running && Date.now() - preparation.updatedAt < PREPARATION_LEASE_MS) {
      return { shouldRun: false as const, reason: "already_running" };
    }
    if (!retireReadings && preparation.attemptCount >= attemptLimit) {
      return { shouldRun: false as const, reason: "attempts_exhausted" };
    }

    const [terms, schedule, accessPlanKey] = await Promise.all([
      ctx.db
        .query("terms")
        .withIndex("by_learningProfileId_and_createdAt", (q) =>
          q.eq("learningProfileId", learningProfile._id),
        )
        .take(500),
      FEATURES.DAILY_DELIVERY_ENABLED ? ctx.db
        .query("coachSchedules")
        .withIndex("by_learningProfileId", (q) =>
          q.eq("learningProfileId", learningProfile._id),
        )
        .unique() : null,
      assignedAccessPlanKey(ctx, user._id),
    ]);
    const attemptCount = preparation.attemptCount + 1;
    const now = Date.now();
    await ctx.db.patch(preparation._id, {
      ...(retireReadings ? {
        ...retiredReadingFields,
        attemptLimit: Math.max(attemptLimit, attemptCount),
      } : {}),
      status: "preparing_terms",
      attemptCount,
      startedAt: now,
      error: undefined,
      updatedAt: now,
    });
    return {
      shouldRun: true as const,
      userId: user._id,
      attemptCount,
      requestedTermCount: preparation.requestedTermCount,
      requestedReadingCount: retireReadings ? 0 : preparation.requestedReadingCount,
      termsPrepared: preparation.generatedTermCount >= preparation.requestedTermCount,
      generatedTermCount: preparation.generatedTermCount,
      existingTerms: terms.filter((term) => !term.isArchived).map((term) => term.term),
      localDate: localDateAt(now, schedule?.timeZone ?? "UTC"),
      profile: {
        learningProfileId: learningProfile._id,
        learningLanguage: learningProfile.language,
        proficiencyLevel: learningProfile.proficiency ?? 1,
        interestAreas: learningProfile.domains ?? [],
        interests: learningProfile.interests ?? [],
        coachStyle: learningProfile.persona ?? 1,
        desiredLanguageSelf: desiredLanguageSelfForCompletedProfile(learningProfile),
        trainingRhythm: learningProfile.trainingRhythm ?? "flow",
        exposureChannels: learningProfile.exposureChannels ?? ["l2_only"],
        accessPlanKey,
      },
    };
  },
});

const completeTerms = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    attemptCount: v.number(),
    terms: v.array(preparedTermValidator),
  },
  handler: async (ctx, args) => {
    const preparation = await ctx.db
      .query("learningProfilePreparations")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", args.learningProfileId),
      )
      .unique();
    if (
      !preparation
      || preparation.status !== "preparing_terms"
      || preparation.attemptCount !== args.attemptCount
    ) return null;

    let generatedTermCount = preparation.generatedTermCount;
    if (generatedTermCount < preparation.requestedTermCount) {
      if (args.terms.length !== preparation.requestedTermCount) {
        throw new Error("Term preparation did not return the requested count");
      }
      const learningProfile = await ctx.db.get(args.learningProfileId);
      if (!learningProfile || learningProfile.setupStatus !== "completed") {
        throw new Error("Learning Profile is unavailable");
      }
      await insertPreparedTerms(ctx, learningProfile, args.terms);
      generatedTermCount = args.terms.length;
    }
    const retireReadings = needsReadingRetirement(preparation);
    const skipReadings = retireReadings || preparation.preparationVersion === PREPARATION_WITHOUT_READINGS;
    await ctx.db.patch(preparation._id, {
      ...(retireReadings ? retiredReadingFields : {}),
      status: skipReadings ? "preparing_plan" : "preparing_readings",
      generatedTermCount,
      updatedAt: Date.now(),
    });
    return generatedTermCount;
  },
});

const completeReadings = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    attemptCount: v.number(),
    readingIds: v.array(v.id("digestItems")),
  },
  handler: async (ctx, args) => {
    const preparation = await ctx.db
      .query("learningProfilePreparations")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", args.learningProfileId),
      )
      .unique();
    const readings = await Promise.all(args.readingIds.map((id) => ctx.db.get(id)));
    const uniqueReadingIds = new Set(args.readingIds);
    if (
      !preparation
      || preparation.status !== "preparing_readings"
      || preparation.attemptCount !== args.attemptCount
      || readings.length !== preparation.requestedReadingCount
      || uniqueReadingIds.size !== preparation.requestedReadingCount
      || readings.some((reading) =>
        !reading
        || reading.learningProfileId !== args.learningProfileId
        || reading.isDeleted
      )
    ) return false;
    await ctx.db.patch(preparation._id, {
      status: "preparing_plan",
      generatedReadingCount: readings.length,
      readingIds: args.readingIds,
      updatedAt: Date.now(),
    });
    return true;
  },
});

const completePlan = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    attemptCount: v.number(),
    learningPlanId: v.optional(v.id("masteryPlans")),
  },
  handler: async (ctx, args): Promise<boolean> => {
    const preparation = await ctx.db.query("learningProfilePreparations")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", args.learningProfileId))
      .unique();
    if (
      !preparation
      || preparation.status !== "preparing_plan"
      || preparation.attemptCount !== args.attemptCount
    ) return false;

    let learningPlanId: Id<"masteryPlans"> | null;
    if (args.learningPlanId) {
      const existing = await ctx.db.get(args.learningPlanId);
      if (existing?.learningProfileId !== args.learningProfileId) return false;
      learningPlanId = existing._id;
    } else {
      learningPlanId = await ctx.runMutation(
        internal.domains.learning_plan.interface.ensureForPreparation,
        { learningProfileId: args.learningProfileId },
      );
      if (!learningPlanId) throw new Error("The first Learning Plan was not persisted");
    }
    const now = Date.now();
    await ctx.db.patch(preparation._id, {
      status: "ready",
      learningPlanId,
      completedAt: now,
      updatedAt: now,
    });
    return true;
  },
});

const fail = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    attemptCount: v.number(),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const preparation = await ctx.db
      .query("learningProfilePreparations")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", args.learningProfileId),
      )
      .unique();
    if (
      !preparation
      || preparation.status === "ready"
      || (preparation.status === "pending" && preparation.preparationVersion === PREPARATION_WITHOUT_READINGS)
      || preparation.attemptCount !== args.attemptCount
    ) return false;
    await ctx.db.patch(preparation._id, {
      status: "failed",
      error: args.error.slice(0, 1000),
      updatedAt: Date.now(),
    });
    if (preparation.attemptCount < (preparation.attemptLimit ?? PREPARATION_MAX_ATTEMPTS)) {
      await ctx.scheduler.runAfter(
        Math.min(preparation.attemptCount, PREPARATION_MAX_ATTEMPTS) * 5_000,
        internal.domains.learning_profile.preparation_actions_interface.run,
        { learningProfileId: args.learningProfileId },
      );
    }
    return true;
  },
});

export {
  ensure,
  get,
  getGate,
  completeWelcome,
  claim,
  completeTerms,
  completeReadings,
  completePlan,
  fail,
};
