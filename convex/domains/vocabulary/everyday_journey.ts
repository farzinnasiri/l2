import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { emitSuccess } from "../../platform/observability/wide_events";
import { advanceLearnerDay, learnerDay, legacyClientClockArgs } from "../learning_profile/clock";
import { catalogMeanings } from "./meanings";
import {
  completeCurrentEverydayJourneyActivity,
  ensureEverydayJourneyActivityForDate,
} from "../learning_plan/everyday_activity";
import {
  EVERYDAY_JOURNEY_POLICY,
  type EverydayPriority,
} from "../../../shared/vocabulary/everyday_bands";
type Journey = Doc<"everydayTermJourneys">;
type Term = Doc<"terms">;
type EverydayMasteryTransition = {
  journeyCompleted: boolean;
  priority?: EverydayPriority;
  mastered?: number;
};

function bandCounts(journey: Journey, priority: EverydayPriority) {
  switch (priority) {
    case 1:
      return { introduced: journey.priority1Introduced, mastered: journey.priority1Mastered };
    case 2:
      return { introduced: journey.priority2Introduced, mastered: journey.priority2Mastered };
    case 3:
      return { introduced: journey.priority3Introduced, mastered: journey.priority3Mastered };
    case 4:
      return { introduced: journey.priority4Introduced, mastered: journey.priority4Mastered };
  }
}

function introducedPatch(priority: EverydayPriority, introduced: number) {
  switch (priority) {
    case 1: return { priority1Introduced: introduced };
    case 2: return { priority2Introduced: introduced };
    case 3: return { priority3Introduced: introduced };
    case 4: return { priority4Introduced: introduced };
  }
}

function masteredPatch(priority: EverydayPriority, mastered: number) {
  switch (priority) {
    case 1: return { priority1Mastered: mastered };
    case 2: return { priority2Mastered: mastered };
    case 3: return { priority3Mastered: mastered };
    case 4: return { priority4Mastered: mastered };
  }
}

function projectJourney(journey: Journey, localDate: string) {
  const active = bandCounts(journey, journey.activePriority);
  const canUnlockNext = journey.activePriority < 4
    && active.introduced >= EVERYDAY_JOURNEY_POLICY.termsPerPriority
    && active.mastered >= EVERYDAY_JOURNEY_POLICY.masteredToUnlock;
  return {
    id: journey._id,
    status: journey.status,
    activePriority: journey.activePriority,
    activeStep: journey.activeStep,
    completedToday: (journey.lastPracticedOn ?? journey.lastStepCompletedOn) === localDate,
    canUnlockNext,
    bands: ([1, 2, 3, 4] as const).map((priority) => ({
      priority,
      ...bandCounts(journey, priority),
      unlocked: priority <= journey.activePriority,
      active: priority === journey.activePriority,
    })),
    policy: EVERYDAY_JOURNEY_POLICY,
  };
}

export async function journeyForProfile(
  ctx: Pick<QueryCtx, "db"> | Pick<MutationCtx, "db">,
  learningProfileId: Id<"learningProfiles">,
) {
  return await ctx.db
    .query("everydayTermJourneys")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId))
    .unique();
}

export async function everydayJourneyProjectionForProfile(
  ctx: Pick<QueryCtx, "db"> | Pick<MutationCtx, "db">,
  learningProfileId: Id<"learningProfiles">,
  localDate: string,
) {
  const journey = await journeyForProfile(ctx, learningProfileId);
  return journey ? projectJourney(journey, localDate) : null;
}

export async function readEverydayPracticeCandidates(
  ctx: Pick<QueryCtx, "db"> | Pick<MutationCtx, "db">,
  learningProfileId: Id<"learningProfiles">,
) {
  const journey = await journeyForProfile(ctx, learningProfileId);
  if (!journey) return null;
  const terms = await ctx.db
    .query("terms")
    .withIndex("by_learningProfileId_and_catalogPriority_and_catalogStep", q =>
      q.eq("learningProfileId", learningProfileId)
        .eq("catalogPriority", journey.activePriority)
        .lte("catalogStep", journey.activeStep))
    .take(EVERYDAY_JOURNEY_POLICY.termsPerPriority);
  return { journey, terms: terms.filter(term => term.catalogTrack === "everyday_1000" && !term.isArchived) };
}

async function catalogEntriesForStep(
  ctx: Pick<MutationCtx, "db">,
  language: Doc<"learningProfiles">["language"],
  priority: EverydayPriority,
  step: number,
) {
  const firstOrder = (step - 1) * EVERYDAY_JOURNEY_POLICY.termsPerStep + 1;
  const lastOrder = step * EVERYDAY_JOURNEY_POLICY.termsPerStep;
  const entries = await ctx.db
    .query("termCatalogEntries")
    .withIndex("by_language_and_priority_and_priorityOrder", (q) =>
      q
        .eq("language", language)
        .eq("priority", priority)
        .gte("priorityOrder", firstOrder)
        .lte("priorityOrder", lastOrder),
    )
    .take(EVERYDAY_JOURNEY_POLICY.termsPerStep);
  if (entries.length !== EVERYDAY_JOURNEY_POLICY.termsPerStep) {
    throw new ConvexError("This Everyday 1000 step is not available yet");
  }
  return entries;
}

async function matchingTerm(
  ctx: Pick<MutationCtx, "db">,
  learningProfileId: Id<"learningProfiles">,
  language: Doc<"learningProfiles">["language"],
  term: string,
  termLower: string,
) {
  const matches = await ctx.db
    .query("terms")
    .withIndex("by_learningProfileId_and_termLower", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("termLower", termLower),
    )
    .take(8);
  const exact = matches.find((candidate) => candidate.term === term);
  if (exact) return exact;
  return language === "de" ? null : matches[0] ?? null;
}

async function importStep(
  ctx: MutationCtx,
  learningProfile: Doc<"learningProfiles">,
  journey: Journey,
  priority: EverydayPriority,
  step: number,
) {
  const entries = await catalogEntriesForStep(ctx, learningProfile.language, priority, step);
  const now = Date.now();
  let newlyIntroduced = 0;
  let alreadyMastered = 0;

  for (const [index, entry] of entries.entries()) {
    const existing = await matchingTerm(
      ctx,
      learningProfile._id,
      learningProfile.language,
      entry.term,
      entry.termLower,
    );
    const catalogFields = {
      catalogTrack: "everyday_1000" as const,
      catalogPriority: priority,
      catalogRank: entry.rank,
      catalogOrder: entry.priorityOrder,
      catalogStep: step,
      catalogExamples: entry.examples,
    };

    if (existing && (!existing.catalogTrack || existing.catalogRank === entry.rank)) {
      if (!existing.catalogTrack) {
        newlyIntroduced += 1;
        if (existing.status === 4) alreadyMastered += 1;
      }
      await ctx.db.patch(existing._id, {
        ...catalogFields,
        isArchived: false,
        updatedAt: now,
      });
      continue;
    }

    await ctx.db.insert("terms", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      term: entry.term,
      termLower: entry.termLower,
      meanings: catalogMeanings(entry),
      notes: "",
      favorite: false,
      isArchived: false,
      status: 0,
      reviewCount: 0,
      lastReviewedAt: null,
      ...catalogFields,
      createdAt: now + index,
      updatedAt: now + index,
    });
    newlyIntroduced += 1;
  }

  const current = bandCounts(journey, priority);
  await ctx.db.patch(journey._id, {
    activePriority: priority,
    activeStep: step,
    ...introducedPatch(priority, current.introduced + newlyIntroduced),
    ...masteredPatch(priority, current.mastered + alreadyMastered),
    updatedAt: now,
  });
}

export async function applyEverydayMasteryTransition(
  ctx: MutationCtx,
  term: Term,
  nextStatus: Term["status"],
  context: {
    userId: Id<"users">;
    source: "practice" | "term_update";
    practiceSessionId?: Id<"practiceSessions">;
  },
): Promise<EverydayMasteryTransition> {
  if (term.catalogTrack !== "everyday_1000" || !term.catalogPriority) {
    return { journeyCompleted: false };
  }
  const wasMastered = term.status === 4;
  const isMastered = nextStatus === 4;
  if (wasMastered === isMastered) return { journeyCompleted: false };
  const journey = await journeyForProfile(ctx, term.learningProfileId);
  if (!journey) return { journeyCompleted: false };
  const current = bandCounts(journey, term.catalogPriority);
  const mastered = Math.max(0, current.mastered + (isMastered ? 1 : -1));
  const complete = term.catalogPriority === 4
    && current.introduced >= EVERYDAY_JOURNEY_POLICY.termsPerPriority
    && mastered >= EVERYDAY_JOURNEY_POLICY.masteredToUnlock;
  const journeyCompleted = complete && journey.status !== "complete";
  await ctx.db.patch(journey._id, {
    ...masteredPatch(term.catalogPriority, mastered),
    ...(complete ? { status: "complete" as const } : {}),
    updatedAt: Date.now(),
  });
  if (journeyCompleted) {
    await completeCurrentEverydayJourneyActivity(ctx, {
      learningProfileId: term.learningProfileId,
      sourceId: context.practiceSessionId
        ? String(context.practiceSessionId)
        : String(term._id),
    });
    await emitSuccess(ctx, "everyday_1000_complete", String(context.userId), {
      "learning_profile.id": String(term.learningProfileId),
      "everyday.priority": term.catalogPriority,
      "everyday.mastered": mastered,
      "everyday.completion_source": context.source,
      ...(context.practiceSessionId ? {
        "practice.session_id": String(context.practiceSessionId),
      } : {}),
    });
  }
  return {
    journeyCompleted,
    priority: term.catalogPriority,
    mastered,
  };
}

export async function completeEverydayJourneySession(
  ctx: MutationCtx,
  session: Doc<"practiceSessions">,
) {
  if (
    session.scope !== "everyday_1000"
    || !session.termIds.length
    || !session.everydayPriority
    || !session.everydayStep
    || !session.localDate
  ) return null;
  const sessionTerms = await Promise.all(session.termIds.map((termId) => ctx.db.get(termId)));
  if (sessionTerms.some((term) => (
    !term
    || term.learningProfileId !== session.learningProfileId
    || term.catalogTrack !== "everyday_1000"
    || term.catalogPriority !== session.everydayPriority
  ))) return null;
  const journey = await journeyForProfile(ctx, session.learningProfileId);
  if (
    !journey
    || (journey.status !== "active" && journey.status !== "complete")
    || journey.activePriority !== session.everydayPriority
    || journey.activeStep !== session.everydayStep
    || (journey.lastStepCompletedOn && journey.lastStepCompletedOn >= session.localDate)
    || (journey.lastPracticedOn && journey.lastPracticedOn > session.localDate)
  ) return null;

  const previousCounts = bandCounts(journey, journey.activePriority);
  const stepTerms = await ctx.db.query("terms")
    .withIndex("by_learningProfileId_and_catalogPriority_and_catalogStep", q =>
      q.eq("learningProfileId", session.learningProfileId)
        .eq("catalogPriority", journey.activePriority)
        .eq("catalogStep", journey.activeStep))
    .take(EVERYDAY_JOURNEY_POLICY.termsPerStep);
  if (stepTerms.some(term => !term.isArchived && term.reviewCount === 0)) {
    if (journey.lastPracticedOn === session.localDate) return null;
    await ctx.db.patch(journey._id, { lastPracticedOn: session.localDate, updatedAt: Date.now() });
    return {
      priority: session.everydayPriority,
      completedStep: null,
      activeStep: journey.activeStep,
      termsIntroduced: 0,
      introduced: previousCounts.introduced,
      journeyComplete: journey.status === "complete",
    };
  }
  let progressedJourney = journey;
  if (journey.activeStep < EVERYDAY_JOURNEY_POLICY.stepsPerPriority) {
    const learningProfile = await ctx.db.get(session.learningProfileId);
    if (!learningProfile) return null;
    await importStep(
      ctx,
      learningProfile,
      journey,
      journey.activePriority,
      journey.activeStep + 1,
    );
    progressedJourney = await ctx.db.get(journey._id) ?? journey;
  }
  const counts = bandCounts(progressedJourney, progressedJourney.activePriority);
  const complete = progressedJourney.activePriority === 4
    && counts.introduced >= EVERYDAY_JOURNEY_POLICY.termsPerPriority
    && counts.mastered >= EVERYDAY_JOURNEY_POLICY.masteredToUnlock;
  await ctx.db.patch(journey._id, {
    lastStepCompletedOn: session.localDate,
    lastPracticedOn: session.localDate,
    ...(complete ? { status: "complete" as const } : {}),
    updatedAt: Date.now(),
  });
  return {
    priority: session.everydayPriority,
    completedStep: session.everydayStep,
    activeStep: progressedJourney.activeStep,
    termsIntroduced: counts.introduced - previousCounts.introduced,
    introduced: counts.introduced,
    journeyComplete: complete || journey.status === "complete",
  };
}

const get = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    ...legacyClientClockArgs,
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await everydayJourneyProjectionForProfile(
      ctx,
      args.learningProfileId,
      learnerDay(learningProfile).localDate,
    );
  },
});

const activate = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    ...legacyClientClockArgs,
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const existing = await journeyForProfile(ctx, learningProfile._id);
    const { localDate } = await advanceLearnerDay(ctx, learningProfile);
    if (existing) {
      if (localDate) {
        await ensureEverydayJourneyActivityForDate(ctx, learningProfile._id, localDate);
      }
      return projectJourney(existing, "");
    }
    const now = Date.now();
    const journeyId = await ctx.db.insert("everydayTermJourneys", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      status: "active",
      activePriority: 1,
      activeStep: 1,
      priority1Introduced: 0,
      priority1Mastered: 0,
      priority2Introduced: 0,
      priority2Mastered: 0,
      priority3Introduced: 0,
      priority3Mastered: 0,
      priority4Introduced: 0,
      priority4Mastered: 0,
      createdAt: now,
      updatedAt: now,
    });
    const journey = await ctx.db.get(journeyId);
    if (!journey) throw new ConvexError("Could not start the Everyday 1000 Journey");
    await importStep(ctx, learningProfile, journey, 1, 1);
    await emitSuccess(ctx, "everyday_1000_activate", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "everyday.priority": 1,
      "everyday.step": 1,
    });
    const updated = await ctx.db.get(journeyId);
    if (!updated) throw new ConvexError("Could not start the Everyday 1000 Journey");
    if (localDate) {
      await ensureEverydayJourneyActivityForDate(ctx, learningProfile._id, localDate);
    }
    return projectJourney(updated, "");
  },
});

const unlockNextPriority = mutation({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const journey = await journeyForProfile(ctx, learningProfile._id);
    if (!journey || journey.status !== "active") throw new ConvexError("Everyday 1000 Journey is unavailable");
    const current = bandCounts(journey, journey.activePriority);
    if (
      journey.activePriority >= 4
      || current.introduced < EVERYDAY_JOURNEY_POLICY.termsPerPriority
      || current.mastered < EVERYDAY_JOURNEY_POLICY.masteredToUnlock
    ) {
      throw new ConvexError(
        `Master ${EVERYDAY_JOURNEY_POLICY.masteredToUnlock} introduced Terms before unlocking the next band`,
      );
    }
    const nextPriority = (journey.activePriority + 1) as EverydayPriority;
    await importStep(ctx, learningProfile, journey, nextPriority, 1);
    await ctx.db.patch(journey._id, {
      lastStepCompletedOn: undefined,
      lastPracticedOn: undefined,
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "everyday_1000_priority_unlock", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "everyday.previous_priority": journey.activePriority,
      "everyday.previous_introduced": current.introduced,
      "everyday.previous_mastered": current.mastered,
      "everyday.priority": nextPriority,
      "everyday.step": 1,
    });
    const updated = await ctx.db.get(journey._id);
    if (!updated) throw new ConvexError("Everyday 1000 Journey is unavailable");
    return projectJourney(updated, "");
  },
});

export { get, activate, unlockNextPriority };
