import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { internalQuery, mutation, query } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { practiceModeValidator, practiceScopeValidator, practiceSizeValidator, srsLevelValidator } from "../../schemaValidators";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "../learning_profile/interface";
import { completeLearningActivity } from "../learning_plan/evidence";
import {
  PRACTICE_SELECTION_LIMITS,
  selectPracticeTerms,
} from "./selection";
import {
  appendPracticeSessionResult,
  projectRecordedPracticeTermResult,
} from "./results";
import { applyPracticeReview } from "../vocabulary/review";
import { emitSuccess } from "../../platform/observability/wide_events";
import {
  completeEverydayJourneySession,
  readEverydayPracticeCandidates,
} from "../vocabulary/everyday_journey";
import { validatedLocalDate } from "../../platform/time/local_calendar";
import { everydayJourneyActivityForDate } from "../learning_plan/everyday_activity";
type TermDoc = Doc<"terms">;

export function validateExplicitPracticeTermIds(
  termIds: Id<"terms">[],
  sessionSize: 5 | 10,
) {
  const requestedIds = [...new Set(termIds)];
  if (requestedIds.length !== termIds.length) {
    throw new ConvexError("Practice terms must be unique");
  }
  if (requestedIds.length > sessionSize) {
    throw new ConvexError(`Choose at most ${sessionSize} practice terms`);
  }
  return requestedIds;
}

async function readPracticeCandidates(
  ctx: Pick<QueryCtx, "db"> | Pick<MutationCtx, "db">,
  learningProfileId: Id<"learningProfiles">,
) {
  const byId = new Map<Id<"terms">, TermDoc>();
  const fairnessQuery = ctx.db
    .query("terms")
    .withIndex("by_learningProfileId_and_lastReviewedAt", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .order("asc");

  for await (const term of fairnessQuery) {
    if (!term.isArchived) byId.set(term._id, term);
    if (byId.size >= PRACTICE_SELECTION_LIMITS.fairnessCandidates) break;
  }

  const newestQuery = ctx.db
    .query("terms")
    .withIndex("by_learningProfileId_and_createdAt", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .order("desc");
  let activeNewest = 0;
  for await (const term of newestQuery) {
    if (!term.isArchived) {
      byId.set(term._id, term);
      activeNewest += 1;
    }
    if (activeNewest >= PRACTICE_SELECTION_LIMITS.newestCandidates) break;
  }

  return [...byId.values()];
}

const selectSessionTerms = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    sessionSize: practiceSizeValidator,
    mode: practiceModeValidator,
    scope: v.optional(practiceScopeValidator),
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const everyday = args.scope === "everyday_1000"
      ? await readEverydayPracticeCandidates(ctx, learningProfile._id)
      : null;
    const candidates = args.scope === "everyday_1000"
      ? everyday?.terms ?? []
      : await readPracticeCandidates(ctx, learningProfile._id);

    return {
      terms: selectPracticeTerms(candidates, args.sessionSize, args.mode, Date.now(), {
        ignoreCooldown: args.scope === "everyday_1000",
      }),
      hasTerms: candidates.length > 0,
    };
  },
});

const startSession = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    sessionSize: practiceSizeValidator,
    mode: practiceModeValidator,
    scope: v.optional(practiceScopeValidator),
    localDate: v.optional(v.string()),
    timeZone: v.optional(v.string()),
    learningActivityId: v.optional(v.id("masteryMissions")),
    termIds: v.optional(v.array(v.id("terms"))),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    let mode = args.mode;
    let scope = args.scope ?? "all";
    let sessionSize = args.sessionSize;
    let explicitTermIds = args.termIds;
    if (args.learningActivityId) {
      const activity = await ctx.db.get(args.learningActivityId);
      if (!activity || activity.learningProfileId !== learningProfile._id || activity.launch.kind !== "practice") throw new ConvexError("Practice Activity not found");
      if (activity.status === "completed" || activity.status === "replaced" || activity.status === "blocked") throw new ConvexError("Practice Activity is unavailable");
      mode = activity.launch.mode;
      scope = activity.launch.scope ?? "all";
      sessionSize = activity.launch.size;
      // A lock-in's Words part practises exactly its phrases.
      explicitTermIds = activity.launch.termIds ?? explicitTermIds;
      if (activity.status === "pending") {
        await ctx.db.patch(activity._id, { status: "in_progress", startedAt: Date.now(), updatedAt: Date.now() });
      }
    }
    if (scope === "everyday_1000" && explicitTermIds?.length) {
      throw new ConvexError("Everyday 1000 Practice chooses its Journey Terms");
    }
    let candidates: TermDoc[] | null = null;
    let everydayJourney: Awaited<ReturnType<typeof readEverydayPracticeCandidates>> = null;
    let terms: TermDoc[];
    if (explicitTermIds?.length) {
      const requestedIds = validateExplicitPracticeTermIds(explicitTermIds, sessionSize);
      const requestedTerms = await Promise.all(requestedIds.map((termId) => ctx.db.get(termId)));
      const available = requestedTerms.filter((term): term is TermDoc =>
        term !== null && term.learningProfileId === learningProfile._id && !term.isArchived);
      // A planned set skips phrases archived since it was planned; a hand-picked set must be whole.
      if (!args.termIds?.length ? available.length === 0 : available.length !== requestedTerms.length) {
        throw new ConvexError("Practice terms are unavailable");
      }
      terms = available;
    } else {
      everydayJourney = scope === "everyday_1000"
        ? await readEverydayPracticeCandidates(ctx, learningProfile._id)
        : null;
      if (scope === "everyday_1000" && !everydayJourney) {
        throw new ConvexError("Start the Everyday 1000 Journey before practicing it");
      }
      candidates = everydayJourney?.terms ?? await readPracticeCandidates(ctx, learningProfile._id);
      terms = selectPracticeTerms(candidates, sessionSize, mode, Date.now(), {
        ignoreCooldown: scope === "everyday_1000",
      });
    }
    if (!terms.length) {
      const hasTerms = Boolean(candidates?.length);
      await emitSuccess(ctx, "practice_session_unavailable", String(userId), {
        "practice.language": learningProfile.language,
        "practice.mode": mode,
        "practice.scope": scope,
        "practice.requested_size": sessionSize,
        "practice.has_terms": hasTerms,
      });
      return { sessionId: null, terms, hasTerms };
    }
    const localDate = scope === "everyday_1000"
      ? validatedLocalDate(args.localDate ?? "", args.timeZone ?? "UTC", Date.now())
      : undefined;
    const journeyActivity = !args.learningActivityId && localDate && sessionSize === 10
      ? await everydayJourneyActivityForDate(ctx, learningProfile._id, localDate)
      : null;
    const masteryMissionId = args.learningActivityId ?? journeyActivity?._id;
    if (journeyActivity?.status === "pending") {
      await ctx.db.patch(journeyActivity._id, {
        status: "in_progress",
        startedAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    const sessionId = await ctx.db.insert("practiceSessions", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      masteryMissionId,
      mode,
      scope,
      everydayPriority: everydayJourney?.journey.activePriority,
      everydayStep: everydayJourney?.journey.activeStep,
      localDate,
      requestedSize: sessionSize,
      termIds: terms.map((term) => term._id),
      completedTermIds: [],
      promotedTermIds: [],
      difficultTermIds: [],
      status: "active",
      startedAt: Date.now(),
    });
    await emitSuccess(ctx, "practice_session_start", String(userId), {
      "practice.session_id": String(sessionId),
      "practice.language": learningProfile.language,
      "practice.mode": mode,
      "practice.scope": scope,
      "practice.requested_size": sessionSize,
      "practice.term_count": terms.length,
      "practice.from_mastery_mission": args.learningActivityId !== undefined,
      "practice.from_reading_review": Boolean(args.termIds?.length),
      ...(everydayJourney ? {
        "everyday.priority": everydayJourney.journey.activePriority,
        "everyday.step": everydayJourney.journey.activeStep,
      } : {}),
    });
    return { sessionId, terms, hasTerms: true };
  },
});

const recordResult = mutation({
  args: {
    sessionId: v.id("practiceSessions"),
    termId: v.id("terms"),
    outcome: v.union(v.literal("promote"), v.literal("review")),
    needsReview: v.boolean(),
  },
  returns: v.object({
    termId: v.id("terms"),
    previousLevel: srsLevelValidator,
    nextLevel: srsLevelValidator,
    promoted: v.boolean(),
    needsReview: v.boolean(),
    sessionCompleted: v.boolean(),
    journeyCompleted: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const [session, term] = await Promise.all([ctx.db.get(args.sessionId), ctx.db.get(args.termId)]);
    if (!session) throw new ConvexError("Practice session not found");
    const { userId } = await requireOwnedLearningProfile(ctx, session.learningProfileId);
    if (!term || term.learningProfileId !== session.learningProfileId || !session.termIds.includes(args.termId)) throw new ConvexError("Practice term not found");
    if (session.completedTermIds.includes(args.termId)) {
      return projectRecordedPracticeTermResult(session, term);
    }
    if (session.status !== "active") throw new ConvexError("Practice session is not active");
    const now = Date.now();
    const transition = await applyPracticeReview(ctx, {
      term,
      userId,
      outcome: args.outcome,
      practiceSessionId: session._id,
      reviewedAt: now,
    });
    const sessionResult = await appendPracticeSessionResult(ctx, {
      session,
      termId: term._id,
      promoted: transition.promoted,
      needsReview: args.needsReview,
      recordedAt: now,
    });
    if (
      transition.journeyCompleted
      && transition.journeyPriority
      && transition.journeyMastered !== undefined
    ) {
      await ctx.db.patch(session._id, { everydayJourneyCompleted: true });
    }
    if (sessionResult.sessionCompleted) {
      const everydayProgress = await completeEverydayJourneySession(ctx, session);
      if (everydayProgress) {
        await emitSuccess(ctx, "everyday_1000_step_complete", String(userId), {
          "learning_profile.id": String(session.learningProfileId),
          "practice.session_id": String(session._id),
          "everyday.priority": everydayProgress.priority,
          "everyday.completed_step": everydayProgress.completedStep,
          "everyday.active_step": everydayProgress.activeStep,
          "everyday.terms_introduced": everydayProgress.termsIntroduced,
          "everyday.introduced": everydayProgress.introduced,
          "everyday.journey_complete": everydayProgress.journeyComplete,
          "everyday.local_date": session.localDate ?? "unknown",
        });
      }
      if (session.scope !== "everyday_1000" || everydayProgress) {
        await completeLearningActivity(ctx, {
          userId,
          learningProfileId: session.learningProfileId,
          activityId: session.masteryMissionId,
          family: "retrieval",
          launchKind: "practice",
          sourceKind: "practice_session",
          sourceId: String(session._id),
          credits: session.requestedSize === 10 ? 3 : 2,
          occurredAt: now,
        });
      } else if (session.masteryMissionId) {
        const activity = await ctx.db.get(session.masteryMissionId);
        if (activity?.status === "in_progress") {
          await ctx.db.patch(activity._id, {
            status: "pending",
            startedAt: undefined,
            updatedAt: Date.now(),
          });
        }
      }
      await emitSuccess(ctx, "practice_session_complete", String(userId), {
        "practice.session_id": String(session._id),
        "practice.language": session.language,
        "practice.mode": session.mode,
        "practice.scope": session.scope ?? "all",
        "practice.term_count": session.termIds.length,
        "practice.promoted_count": sessionResult.promotedCount,
        "practice.difficult_count": sessionResult.needsReviewCount,
        "everyday.journey_completed_during_session": (
          session.everydayJourneyCompleted === true || transition.journeyCompleted
        ),
        ...(session.everydayPriority && session.everydayStep ? {
          "everyday.priority": session.everydayPriority,
          "everyday.step": session.everydayStep,
          "everyday.step_progressed": everydayProgress !== null,
          "everyday.journey_complete": everydayProgress?.journeyComplete ?? false,
        } : {}),
      });
    }
    return {
      termId: term._id,
      previousLevel: transition.previousLevel,
      nextLevel: transition.nextLevel,
      promoted: transition.promoted,
      needsReview: args.needsReview,
      sessionCompleted: sessionResult.sessionCompleted,
      journeyCompleted: session.everydayJourneyCompleted === true || transition.journeyCompleted,
    };
  },
});

const getTermsForTaskGeneration = internalQuery({
  args: {
    sessionId: v.id("practiceSessions"),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new ConvexError("Practice session not found");
    const { userId } = await requireOwnedLearningProfile(ctx, session.learningProfileId);
    const terms = await Promise.all(session.termIds.map((termId) => ctx.db.get(termId)));
    const hasUnavailableTerm = terms.some((term) => (
      term === null ||
      term.learningProfileId !== session.learningProfileId ||
      term.isArchived
    ));
    if (hasUnavailableTerm) throw new ConvexError("Practice terms changed. Start a new session");
    return {
      userId,
      language: session.language,
      terms: terms as TermDoc[],
    };
  },
});

export {
  selectSessionTerms,
  startSession,
  recordResult,
  getTermsForTaskGeneration,
};
