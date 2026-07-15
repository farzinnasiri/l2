import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { internalQuery, mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { practiceModeValidator, practiceSizeValidator } from "./validators";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "./learningProfiles";
import { completeMasteryMission } from "./lib/mastery/evidence_adapters";
import { emitSuccess } from "./lib/observability";

const PRACTICE_LIMITS = {
  candidateTerms: 200,
  cooldownHours: 12,
  freshWindowHours: 48,
  srsIntervalsDays: [0, 1, 3, 7, 30],
  poolWeights: {
    overdue: 0.4,
    freshAdds: 0.2,
    bridge: 0.2,
    staleNew: 0.1,
  },
} as const;

type PracticeMode = "smart" | "newest" | "hardest" | "random";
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
      .take(PRACTICE_LIMITS.candidateTerms);

    return {
      terms: selectTerms(candidates.filter((term) => !term.isArchived), args.sessionSize, args.mode, Date.now()),
      hasTerms: candidates.some((term) => !term.isArchived),
    };
  },
});

export const startSession = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    sessionSize: practiceSizeValidator,
    mode: practiceModeValidator,
    masteryMissionId: v.optional(v.id("masteryMissions")),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    let mode = args.mode;
    let sessionSize = args.sessionSize;
    if (args.masteryMissionId) {
      const mission = await ctx.db.get(args.masteryMissionId);
      if (!mission || mission.learningProfileId !== learningProfile._id || mission.launch.kind !== "practice") throw new ConvexError("Practice Mission not found");
      if (mission.status === "completed" || mission.status === "replaced" || mission.status === "blocked") throw new ConvexError("Practice Mission is unavailable");
      mode = mission.launch.mode;
      sessionSize = mission.launch.size;
      if (mission.status === "pending") {
        await ctx.db.patch(mission._id, { status: "in_progress", startedAt: Date.now(), updatedAt: Date.now() });
      }
    }
    const candidates = await ctx.db.query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", learningProfile._id))
      .order("desc").take(PRACTICE_LIMITS.candidateTerms);
    const terms = selectTerms(candidates.filter((term) => !term.isArchived), sessionSize, mode, Date.now());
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
      masteryMissionId: args.masteryMissionId,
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
      "practice.from_mastery_mission": args.masteryMissionId !== undefined,
    });
    return { sessionId, terms, hasTerms: true };
  },
});

export const recordResult = mutation({
  args: {
    sessionId: v.id("practiceSessions"),
    termId: v.id("terms"),
    outcome: v.union(v.literal("promote"), v.literal("review")),
    difficult: v.boolean(),
  },
  handler: async (ctx, args) => {
    const [session, term] = await Promise.all([ctx.db.get(args.sessionId), ctx.db.get(args.termId)]);
    if (!session || session.status !== "active") throw new ConvexError("Practice session not found");
    const { userId } = await requireOwnedLearningProfile(ctx, session.learningProfileId);
    if (!term || term.learningProfileId !== session.learningProfileId || !session.termIds.includes(args.termId)) throw new ConvexError("Practice term not found");
    if (session.completedTermIds.includes(args.termId)) return null;
    const now = Date.now();
    const nextStatus = args.outcome === "promote" ? Math.min(4, term.status + 1) : term.status;
    await ctx.db.patch(term._id, {
      status: nextStatus as 0 | 1 | 2 | 3 | 4,
      reviewCount: term.reviewCount + 1,
      lastReviewedAt: now,
      lastPracticeSessionId: session._id,
      updatedAt: now,
    });
    const completedTermIds = [...session.completedTermIds, term._id];
    const promotedTermIds = args.outcome === "promote" ? [...session.promotedTermIds, term._id] : session.promotedTermIds;
    const difficultTermIds = args.difficult ? [...session.difficultTermIds, term._id] : session.difficultTermIds;
    const completed = completedTermIds.length >= session.termIds.length;
    await ctx.db.patch(session._id, {
      completedTermIds,
      promotedTermIds,
      difficultTermIds,
      status: completed ? "completed" : "active",
      completedAt: completed ? now : undefined,
    });
    if (completed) {
      await completeMasteryMission(ctx, { userId, learningProfileId: session.learningProfileId, missionId: session.masteryMissionId, sourceId: String(session._id) });
      await emitSuccess(ctx, "practice_session_complete", String(userId), {
        "practice.session_id": String(session._id),
        "practice.language": session.language,
        "practice.mode": session.mode,
        "practice.term_count": session.termIds.length,
        "practice.promoted_count": promotedTermIds.length,
        "practice.difficult_count": difficultTermIds.length,
      });
    }
    return null;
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

function selectTerms(
  allTerms: TermDoc[],
  sessionSize: 5 | 10,
  mode: PracticeMode,
  now: number,
): TermDoc[] {
  const eligible = allTerms.filter((term) => isOutsideCooldown(term, now));

  switch (mode) {
    case "newest":
      return eligible.slice(0, sessionSize);
    case "hardest":
      return selectHardestTerms(eligible, sessionSize);
    case "random":
      return shuffle(eligible).slice(0, sessionSize);
    case "smart":
      return selectSmartTerms(eligible, sessionSize, now);
  }
}

function isOutsideCooldown(term: TermDoc, now: number): boolean {
  if (term.lastReviewedAt === null) return true;

  const hoursSinceReview = (now - term.lastReviewedAt) / (1000 * 60 * 60);
  return hoursSinceReview >= PRACTICE_LIMITS.cooldownHours;
}

function isFreshlyAdded(term: TermDoc, now: number): boolean {
  const hoursSinceCreation = (now - term.createdAt) / (1000 * 60 * 60);
  return hoursSinceCreation <= PRACTICE_LIMITS.freshWindowHours;
}

function isOverdue(term: TermDoc, now: number): boolean {
  if (term.lastReviewedAt === null) return true;

  const daysSinceReview = (now - term.lastReviewedAt) / (1000 * 60 * 60 * 24);
  const interval = PRACTICE_LIMITS.srsIntervalsDays[term.status] ?? 0;
  return daysSinceReview >= interval;
}

function selectHardestTerms(eligible: TermDoc[], sessionSize: number): TermDoc[] {
  return [...eligible]
    .sort((a, b) => b.reviewCount / (b.status + 1) - a.reviewCount / (a.status + 1))
    .slice(0, sessionSize);
}

function selectSmartTerms(
  eligible: TermDoc[],
  sessionSize: number,
  now: number,
): TermDoc[] {
  const overdue = eligible.filter((term) => term.status > 0 && isOverdue(term, now));
  const freshAdds = eligible.filter((term) => term.status === 0 && isFreshlyAdded(term, now));
  const staleNew = eligible.filter((term) => term.status === 0 && !isFreshlyAdded(term, now));

  const selectedOverdue = shuffle(overdue).slice(
    0,
    Math.floor(sessionSize * PRACTICE_LIMITS.poolWeights.overdue),
  );
  const selectedFreshAdds = shuffle(freshAdds).slice(
    0,
    Math.floor(sessionSize * PRACTICE_LIMITS.poolWeights.freshAdds),
  );
  const selectedStaleNew = shuffle(staleNew).slice(
    0,
    Math.floor(sessionSize * PRACTICE_LIMITS.poolWeights.staleNew),
  );

  const selectedIds = new Set(
    [...selectedOverdue, ...selectedFreshAdds, ...selectedStaleNew].map((term) => term._id),
  );
  const bridgeCandidates = selectBridgeCandidates(
    [...selectedOverdue, ...selectedFreshAdds, ...selectedStaleNew],
    eligible.filter((term) => !selectedIds.has(term._id)),
  );
  const selectedBridge = shuffle(bridgeCandidates).slice(
    0,
    Math.floor(sessionSize * PRACTICE_LIMITS.poolWeights.bridge),
  );

  let selection = [
    ...selectedOverdue,
    ...selectedFreshAdds,
    ...selectedBridge,
    ...selectedStaleNew,
  ];

  if (selection.length < sessionSize) {
    const alreadySelected = new Set(selection.map((term) => term._id));
    const backfill = shuffle(eligible.filter((term) => !alreadySelected.has(term._id))).slice(
      0,
      sessionSize - selection.length,
    );
    selection = [...selection, ...backfill];
  }

  return shuffle(selection).slice(0, sessionSize);
}

function selectBridgeCandidates(selected: TermDoc[], candidates: TermDoc[]): TermDoc[] {
  const candidateById = new Map<TermDoc["_id"], TermDoc>();

  for (const selectedTerm of selected) {
    for (const meaning of selectedTerm.meanings) {
      const context = meaning.contextPhrase?.toLowerCase() ?? "";

      for (const candidate of candidates) {
        if (context.includes(candidate.termLower)) {
          candidateById.set(candidate._id, candidate);
        }
      }
    }
  }

  return [...candidateById.values()];
}

function shuffle<T>(array: T[]): T[] {
  return [...array].sort(() => Math.random() - 0.5);
}
