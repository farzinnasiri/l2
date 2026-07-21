import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { internalQuery, mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { practiceModeValidator, practiceSizeValidator, srsLevelValidator } from "./schemaValidators";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "./learningProfiles";
import { completeLearningActivity } from "./domains/learning_plan/evidence";
import {
  PRACTICE_SELECTION_LIMITS,
  selectPracticeTerms,
} from "./domains/practice/selection";
import { nextSrsLevel } from "./domains/vocabulary/policy";
import { emitSuccess } from "./platform/observability/wide_events";
import type { PracticeTermResult } from "../src/domains/practice/logic";
type TermDoc = Doc<"terms">;

export const selectSessionTerms = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    sessionSize: practiceSizeValidator,
    mode: practiceModeValidator,
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const candidates = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .order("desc")
      .take(PRACTICE_SELECTION_LIMITS.candidateTerms);

    return {
      terms: selectPracticeTerms(candidates.filter((term) => !term.isArchived), args.sessionSize, args.mode, Date.now()),
      hasTerms: candidates.some((term) => !term.isArchived),
    };
  },
});

export const startSession = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    sessionSize: practiceSizeValidator,
    mode: practiceModeValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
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
    const candidates = await ctx.db.query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", learningProfile._id))
      .order("desc").take(PRACTICE_SELECTION_LIMITS.candidateTerms);
    const terms = selectPracticeTerms(candidates.filter((term) => !term.isArchived), sessionSize, mode, Date.now());
    if (!terms.length) {
      const hasTerms = candidates.some((term) => !term.isArchived);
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
    });
    return { sessionId, terms, hasTerms: true };
  },
});

export const recordResult = mutation({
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
  handler: async (ctx, args): Promise<PracticeTermResult & { termId: Doc<"terms">["_id"] }> => {
    const [session, term] = await Promise.all([ctx.db.get(args.sessionId), ctx.db.get(args.termId)]);
    if (!session) throw new ConvexError("Practice session not found");
    const { userId } = await requireOwnedLearningProfile(ctx, session.learningProfileId);
    if (!term || term.learningProfileId !== session.learningProfileId || !session.termIds.includes(args.termId)) throw new ConvexError("Practice term not found");
    if (session.completedTermIds.includes(args.termId)) {
      const promoted = session.promotedTermIds.includes(args.termId);
      return {
        termId: term._id,
        previousLevel: promoted ? Math.max(0, term.status - 1) as Doc<"terms">["status"] : term.status,
        nextLevel: term.status,
        promoted,
        needsReview: session.difficultTermIds.includes(args.termId),
        sessionCompleted: session.status === "completed",
      };
    }
    if (session.status !== "active") throw new ConvexError("Practice session is not active");
    const now = Date.now();
    const nextStatus = nextSrsLevel(term.status, args.outcome);
    const promoted = nextStatus > term.status;
    await ctx.db.patch(term._id, {
      status: nextStatus,
      reviewCount: term.reviewCount + 1,
      lastReviewedAt: now,
      lastPracticeSessionId: session._id,
      updatedAt: now,
    });
    const completedTermIds = [...session.completedTermIds, term._id];
    const promotedTermIds = promoted ? [...session.promotedTermIds, term._id] : session.promotedTermIds;
    const difficultTermIds = args.needsReview ? [...session.difficultTermIds, term._id] : session.difficultTermIds;
    const completed = completedTermIds.length >= session.termIds.length;
    await ctx.db.patch(session._id, {
      completedTermIds,
      promotedTermIds,
      difficultTermIds,
      status: completed ? "completed" : "active",
      completedAt: completed ? now : undefined,
    });
    if (completed) {
      await completeLearningActivity(ctx, { userId, learningProfileId: session.learningProfileId, activityId: session.masteryMissionId, sourceId: String(session._id) });
      await emitSuccess(ctx, "practice_session_complete", String(userId), {
        "practice.session_id": String(session._id),
        "practice.language": session.language,
        "practice.mode": session.mode,
        "practice.term_count": session.termIds.length,
        "practice.promoted_count": promotedTermIds.length,
        "practice.difficult_count": difficultTermIds.length,
      });
    }
    return {
      termId: term._id,
      previousLevel: term.status,
      nextLevel: nextStatus,
      promoted,
      needsReview: args.needsReview,
      sessionCompleted: completed,
    };
  },
});

export const getTermsForTaskGeneration = internalQuery({
  args: {
    sessionId: v.id("practiceSessions"),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new ConvexError("Practice session not found");
    const { userId } = await requireOwnedLearningProfile(ctx, session.learningProfileId);
    const terms = await Promise.all(session.termIds.map((termId) => ctx.db.get(termId)));
    return {
      userId,
      language: session.language,
      terms: terms.filter((term): term is TermDoc => (
        term !== null &&
        term.learningProfileId === session.learningProfileId &&
        !term.isArchived
      )),
    };
  },
});
