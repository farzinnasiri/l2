import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { internalQuery, mutation, query } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { practiceModeValidator, practiceSizeValidator, srsLevelValidator } from "../../schemaValidators";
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
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const candidates = await readPracticeCandidates(ctx, learningProfile._id);

    return {
      terms: selectPracticeTerms(candidates, args.sessionSize, args.mode, Date.now()),
      hasTerms: candidates.length > 0,
    };
  },
});

const startSession = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    sessionSize: practiceSizeValidator,
    mode: practiceModeValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
    termIds: v.optional(v.array(v.id("terms"))),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    let mode = args.mode;
    let sessionSize = args.sessionSize;
    if (args.learningActivityId) {
      const activity = await ctx.db.get(args.learningActivityId);
      if (!activity || activity.learningProfileId !== learningProfile._id || activity.launch.kind !== "practice") throw new ConvexError("Practice Activity not found");
      if (activity.status === "completed" || activity.status === "replaced" || activity.status === "blocked") throw new ConvexError("Practice Activity is unavailable");
      mode = activity.launch.mode;
      sessionSize = activity.launch.size;
      if (activity.status === "pending") {
        await ctx.db.patch(activity._id, { status: "in_progress", startedAt: Date.now(), updatedAt: Date.now() });
      }
    }
    let candidates: TermDoc[] | null = null;
    let terms: TermDoc[];
    if (args.termIds?.length) {
      const requestedIds = validateExplicitPracticeTermIds(args.termIds, sessionSize);
      const requestedTerms = await Promise.all(requestedIds.map((termId) => ctx.db.get(termId)));
      if (requestedTerms.some((term) => !term || term.learningProfileId !== learningProfile._id || term.isArchived)) {
        throw new ConvexError("Practice terms are unavailable");
      }
      terms = requestedTerms as TermDoc[];
    } else {
      candidates = await readPracticeCandidates(ctx, learningProfile._id);
      terms = selectPracticeTerms(candidates, sessionSize, mode, Date.now());
    }
    if (!terms.length) {
      const hasTerms = Boolean(candidates?.length);
      await emitSuccess(ctx, "practice_session_unavailable", String(userId), {
        "practice.language": learningProfile.language,
        "practice.mode": mode,
        "practice.requested_size": sessionSize,
        "practice.has_terms": hasTerms,
      });
      return { sessionId: null, terms, hasTerms };
    }
    const sessionId = await ctx.db.insert("practiceSessions", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      masteryMissionId: args.learningActivityId,
      mode,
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
      "practice.requested_size": sessionSize,
      "practice.term_count": terms.length,
      "practice.from_mastery_mission": args.learningActivityId !== undefined,
      "practice.from_reading_review": Boolean(args.termIds?.length),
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
    if (sessionResult.sessionCompleted) {
      await completeLearningActivity(ctx, { userId, learningProfileId: session.learningProfileId, activityId: session.masteryMissionId, sourceId: String(session._id) });
      await emitSuccess(ctx, "practice_session_complete", String(userId), {
        "practice.session_id": String(session._id),
        "practice.language": session.language,
        "practice.mode": session.mode,
        "practice.term_count": session.termIds.length,
        "practice.promoted_count": sessionResult.promotedCount,
        "practice.difficult_count": sessionResult.needsReviewCount,
      });
    }
    return {
      termId: term._id,
      previousLevel: transition.previousLevel,
      nextLevel: transition.nextLevel,
      promoted: transition.promoted,
      needsReview: args.needsReview,
      sessionCompleted: sessionResult.sessionCompleted,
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
