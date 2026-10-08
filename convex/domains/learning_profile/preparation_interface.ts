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

const ensure = mutation({
  args: { learningProfileId: v.id("learningProfiles"), retry: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedLearningProfile(
      ctx,
      args.learningProfileId,
    );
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
      preparation.readingIds?.length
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
      status: learningProfilePreparationIsReady(preparation)
        ? "ready" as const
        : preparation.status === "ready"
          ? "pending" as const
          : preparation.status,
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
          status: learningProfilePreparationIsReady(preparation)
            ? "ready" as const
            : preparation.status === "ready"
              ? "pending" as const
              : preparation.status,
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
    if (!preparation || preparation.status === "ready") {
      return { shouldRun: false as const, reason: "not_pending" };
    }
    if (preparation.status === "selected") {
      return { shouldRun: false as const, reason: "not_started" };
    }
    const running = preparation.status !== "pending" && preparation.status !== "failed";
    if (running && Date.now() - preparation.updatedAt < PREPARATION_LEASE_MS) {
      return { shouldRun: false as const, reason: "already_running" };
    }
    if (preparation.attemptCount >= (preparation.attemptLimit ?? PREPARATION_MAX_ATTEMPTS)) {
      return { shouldRun: false as const, reason: "attempts_exhausted" };
    }

    const [terms, schedule, accessPlanKey] = await Promise.all([
      ctx.db
        .query("terms")
        .withIndex("by_learningProfileId_and_createdAt", (q) =>
          q.eq("learningProfileId", learningProfile._id),
        )
        .take(500),
      ctx.db
        .query("coachSchedules")
        .withIndex("by_learningProfileId", (q) =>
          q.eq("learningProfileId", learningProfile._id),
        )
        .unique(),
      assignedAccessPlanKey(ctx, user._id),
    ]);
    const attemptCount = preparation.attemptCount + 1;
    const now = Date.now();
    await ctx.db.patch(preparation._id, {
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
      requestedReadingCount: preparation.requestedReadingCount,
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
    await ctx.db.patch(preparation._id, {
      status: "preparing_readings",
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
    learningPlanId: v.id("masteryPlans"),
  },
  handler: async (ctx, args) => {
    const [preparation, learningPlan] = await Promise.all([
      ctx.db
        .query("learningProfilePreparations")
        .withIndex("by_learningProfileId", (q) =>
          q.eq("learningProfileId", args.learningProfileId),
        )
        .unique(),
      ctx.db.get(args.learningPlanId),
    ]);
    if (
      !preparation
      || preparation.status !== "preparing_plan"
      || preparation.attemptCount !== args.attemptCount
      || learningPlan?.learningProfileId !== args.learningProfileId
    ) return false;
    const now = Date.now();
    await ctx.db.patch(preparation._id, {
      status: "ready",
      learningPlanId: args.learningPlanId,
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
