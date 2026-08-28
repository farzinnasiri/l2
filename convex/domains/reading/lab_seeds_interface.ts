import { v } from "convex/values";
import { internalQuery } from "../../_generated/server";
import {
  readingLabDifficultyValidator,
  readingLabLengthValidator,
} from "../../schemaValidators";
import { stableScore } from "../../../src/domains/reading/lab/random";
import type { Doc } from "../../_generated/dataModel";

const READING_SEED_POOL_LIMIT = 200;

type ReadingSeedTerm = {
  term: string;
  termLower: string;
  meanings: Doc<"terms">["meanings"];
  favorite: boolean;
  status: 0 | 1 | 2 | 3 | 4;
  reviewCount: number;
  lastReviewedAt: number | null;
  createdAt: number;
};

function readingSeedTargetCount(
  length: "short" | "medium" | "long",
  difficulty: "simple" | "adaptive" | "challenge",
) {
  const base = length === "short" ? 4 : length === "medium" ? 6 : 9;
  if (difficulty === "simple") return Math.max(3, base - 1);
  if (difficulty === "challenge") return base + 1;
  return base;
}

function ranked<T extends ReadingSeedTerm>(terms: T[], seed: string, bucket: string) {
  return [...terms].sort((a, b) => stableScore(seed, `${bucket}:${a.termLower}`) - stableScore(seed, `${bucket}:${b.termLower}`));
}

function seedText(term: ReadingSeedTerm) {
  const meaning = term.meanings[0];
  const example = meaning?.examples[0];
  const translation = meaning?.translation ? ` — ${meaning.translation}` : "";
  const context = example?.text ? `; example: ${example.text}` : "";
  return `${term.term}${translation}${context}`;
}

function pushUnique(target: ReadingSeedTerm[], seen: Set<string>, terms: ReadingSeedTerm[], count: number) {
  for (const term of terms) {
    if (target.length >= count) return;
    if (seen.has(term.termLower)) continue;
    seen.add(term.termLower);
    target.push(term);
  }
}

const selectSeeds = internalQuery({
  args: {
    learningProfileId: v.id("learningProfiles"),
    length: readingLabLengthValidator,
    difficulty: readingLabDifficultyValidator,
    seed: v.string(),
  },
  handler: async (ctx, args) => {
    const targetCount = readingSeedTargetCount(args.length, args.difficulty);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", args.learningProfileId),
      )
      .order("desc")
      .take(READING_SEED_POOL_LIMIT);

    const activeTerms = terms.filter((term) => !term.isArchived);
    if (activeTerms.length === 0) return [];

    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent = activeTerms.filter((term) => term.createdAt >= oneWeekAgo);
    const oldUnreviewed = activeTerms
      .filter((term) => term.reviewCount === 0 && term.createdAt < oneWeekAgo)
      .sort((a, b) => a.createdAt - b.createdAt);
    const activeReviewed = activeTerms
      .filter((term) => term.status > 0 && term.status < 4)
      .sort((a, b) => (a.lastReviewedAt ?? 0) - (b.lastReviewedAt ?? 0));
    const mastered = terms
      .filter((term) => term.status === 4)
      .sort((a, b) => (a.lastReviewedAt ?? 0) - (b.lastReviewedAt ?? 0));
    const favorites = terms.filter((term) => term.favorite);

    const quotas = {
      recent: Math.max(1, Math.round(targetCount * 0.25)),
      oldUnreviewed: Math.max(1, Math.round(targetCount * 0.2)),
      activeReviewed: Math.max(1, Math.round(targetCount * 0.35)),
      mastered: args.difficulty === "simple" ? 0 : Math.max(1, Math.round(targetCount * 0.15)),
    };

    const selected: ReadingSeedTerm[] = [];
    const seen = new Set<string>();
    pushUnique(selected, seen, ranked(recent, args.seed, "recent"), quotas.recent);
    pushUnique(selected, seen, ranked(oldUnreviewed, args.seed, "oldUnreviewed"), selected.length + quotas.oldUnreviewed);
    pushUnique(selected, seen, ranked(activeReviewed, args.seed, "activeReviewed"), selected.length + quotas.activeReviewed);
    pushUnique(selected, seen, ranked(mastered, args.seed, "mastered"), selected.length + quotas.mastered);
    pushUnique(selected, seen, ranked(favorites, args.seed, "favorites"), targetCount);
    pushUnique(selected, seen, ranked(terms, args.seed, "fallback"), targetCount);

    return selected.slice(0, targetCount).map(seedText);
  },
});

export {
  selectSeeds,
};
