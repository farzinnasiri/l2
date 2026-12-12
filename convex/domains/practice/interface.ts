import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { internalQuery, mutation, query } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { practiceDifficultyValidator, practiceModeValidator, practiceScopeValidator, practiceSizeValidator, srsLevelValidator } from "../../schemaValidators";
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
import { wordsForPracticeContexts } from "./planner";
import { applyPracticeReview } from "../vocabulary/review";
import { emitSuccess } from "../../platform/observability/wide_events";
import {
  completeEverydayJourneySession,
  readEverydayPracticeCandidates,
} from "../vocabulary/everyday_journey";
import { advanceLearnerDay, legacyClientClockArgs } from "../learning_profile/clock";
import { everydayJourneyActivityForDate } from "../learning_plan/everyday_activity";
type TermDoc = Doc<"terms">;

export function validateExplicitPracticeTermIds(
  termIds: Id<"terms">[],
  sessionSize: Doc<"practiceSessions">["requestedSize"],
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

async function readFamiliarWords(
  ctx: MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  terms: TermDoc[],
) {
  const words = wordsForPracticeContexts(terms);
  const familiar = await Promise.all([...words].slice(0, 250).map(async word => {
    const matches = await ctx.db.query("terms")
      .withIndex("by_learningProfileId_and_termLower", q =>
        q.eq("learningProfileId", learningProfileId).eq("termLower", word))
      .take(4);
    return matches.some(term => term.status >= 2 && !term.isArchived) ? word : null;
  }));
  return familiar.filter(word => word !== null);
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
        everydayJourney: args.scope === "everyday_1000",
      }),
      hasTerms: candidates.length > 0,
    };
  },
});

const preferences = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, { learningProfileId }) => {
    await requireCompletedLearningProfile(ctx, learningProfileId);
    const latest = await ctx.db.query("practiceSessions")
      .withIndex("by_learningProfileId_and_startedAt", q => q.eq("learningProfileId", learningProfileId))
      .order("desc").first();
    return {
      sessionSize: latest?.requestedSize ?? 10,
      difficulty: latest?.difficulty ?? "balanced",
    } as const;
  },
});

const startSession = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    sessionSize: practiceSizeValidator,
    mode: practiceModeValidator,
    scope: v.optional(practiceScopeValidator),
    difficulty: v.optional(practiceDifficultyValidator),
    ...legacyClientClockArgs,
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
    const sessionSize = args.sessionSize;
    const difficulty = args.difficulty ?? "balanced";
    let explicitTermIds = args.termIds;
    if (args.learningActivityId) {
      const activity = await ctx.db.get(args.learningActivityId);
      if (!activity || activity.learningProfileId !== learningProfile._id || activity.launch.kind !== "practice") throw new ConvexError("Practice Activity not found");
      if (activity.status === "completed" || activity.status === "replaced" || activity.status === "blocked") throw new ConvexError("Practice Activity is unavailable");
      mode = activity.launch.mode;
      scope = activity.launch.scope ?? "all";
      explicitTermIds = activity.launch.termIds?.slice(0, sessionSize) ?? explicitTermIds;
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
        everydayJourney: scope === "everyday_1000",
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
      ? (await advanceLearnerDay(ctx, learningProfile)).localDate
      : undefined;
    const journeyActivity = !args.learningActivityId && localDate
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
    const familiarWords = await readFamiliarWords(ctx, learningProfile._id, terms);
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
      difficulty,
      familiarWords,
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
      "practice.difficulty": difficulty,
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
    outcome: v.union(v.literal("promote"), v.literal("review"), v.literal("unassessed")),
    recalled: v.optional(v.boolean()),
    needsReview: v.boolean(),
  },
  returns: v.object({
    termId: v.id("terms"),
    previousLevel: srsLevelValidator,
    nextLevel: srsLevelValidator,
    promoted: v.boolean(),
    held: v.union(v.literal("not_due"), v.literal("needs_recall"), v.literal("unassessed"), v.null()),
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
    const transition = args.outcome === "unassessed" ? {
      previousLevel: term.status,
      nextLevel: term.status,
      promoted: false,
      held: "unassessed" as const,
      journeyCompleted: false,
      journeyPriority: undefined,
      journeyMastered: undefined,
    } : await applyPracticeReview(ctx, {
      term,
      userId,
      outcome: args.outcome,
      recalled: args.recalled === true,
      practiceSessionId: session._id,
      reviewedAt: now,
    });
    const sessionResult = await appendPracticeSessionResult(ctx, {
      session,
      termId: term._id,
      promoted: transition.promoted,
      needsReview: args.needsReview,
      unassessed: args.outcome === "unassessed",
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
      const everydayProgress = sessionResult.assessedCount ? await completeEverydayJourneySession(ctx, session) : null;
      if (everydayProgress?.completedStep) {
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
      if (sessionResult.assessedCount && (session.scope !== "everyday_1000" || everydayProgress)) {
        await completeLearningActivity(ctx, {
          userId,
          learningProfileId: session.learningProfileId,
          activityId: session.masteryMissionId,
          family: "retrieval",
          launchKind: "practice",
          sourceKind: "practice_session",
          sourceId: String(session._id),
          credits: sessionResult.assessedCount >= 10 ? 3 : 2,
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
        "practice.assessed_count": sessionResult.assessedCount,
        "practice.promoted_count": sessionResult.promotedCount,
        "practice.difficult_count": sessionResult.needsReviewCount,
        "everyday.journey_completed_during_session": (
          session.everydayJourneyCompleted === true || transition.journeyCompleted
        ),
        ...(session.everydayPriority && session.everydayStep ? {
          "everyday.priority": session.everydayPriority,
          "everyday.step": session.everydayStep,
          "everyday.step_progressed": Boolean(everydayProgress?.completedStep),
          "everyday.journey_complete": everydayProgress?.journeyComplete ?? false,
        } : {}),
      });
    }
    return {
      termId: term._id,
      previousLevel: transition.previousLevel,
      nextLevel: transition.nextLevel,
      promoted: transition.promoted,
      held: transition.held,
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
      difficulty: session.difficulty,
      familiarWords: session.familiarWords,
      terms: terms as TermDoc[],
    };
  },
});

export {
  selectSessionTerms,
  preferences,
  startSession,
  recordResult,
  getTermsForTaskGeneration,
};
