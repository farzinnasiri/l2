import { v } from "convex/values";
import { internalQuery, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { languageValidator } from "./validators";
import { requireUserId } from "./users";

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

const practiceModeValidator = v.union(
  v.literal("smart"),
  v.literal("newest"),
  v.literal("hardest"),
  v.literal("random"),
);

const sessionSizeValidator = v.union(v.literal(5), v.literal(10));

type PracticeMode = "smart" | "newest" | "hardest" | "random";
type TermDoc = Doc<"terms">;

export const selectSessionTerms = query({
  args: {
    language: languageValidator,
    sessionSize: sessionSizeValidator,
    mode: practiceModeValidator,
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const candidates = await ctx.db
      .query("terms")
      .withIndex("by_userId_and_language_and_createdAt", (q) =>
        q.eq("userId", userId).eq("language", args.language),
      )
      .order("desc")
      .take(PRACTICE_LIMITS.candidateTerms);

    return {
      terms: selectTerms(candidates.filter((term) => !term.isArchived), args.sessionSize, args.mode, Date.now()),
      hasTerms: candidates.some((term) => !term.isArchived),
    };
  },
});

export const getTermsForTaskGeneration = internalQuery({
  args: {
    termIds: v.array(v.id("terms")),
    language: languageValidator,
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const terms = await Promise.all(args.termIds.map((termId) => ctx.db.get(termId)));
    return terms.filter((term): term is TermDoc => (
      term !== null && term.userId === userId && term.language === args.language && !term.isArchived
    ));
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
