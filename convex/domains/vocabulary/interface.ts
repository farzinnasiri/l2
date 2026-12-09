import { assignedAccessPlanKey } from "../access/plans";
import { internal } from "../../_generated/api";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query, internalMutation, internalQuery } from "../../_generated/server";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";
import {
  srsLevelValidator,
  termMeaningValidator,
} from "../../schemaValidators";
import { requireCompletedLearningProfile, requireOwnedLearningProfile } from "../learning_profile/interface";
import { completeLearningActivity } from "../learning_plan/evidence";
import { sortTerms } from "./policy";
import { emitSuccess } from "../../platform/observability/wide_events";
import { applyEverydayMasteryTransition } from "./everyday_journey";
import {
  MAX_MEANING_EXAMPLES,
  meaningTranslationMatches,
  mergeMeaning,
  type Meaning,
} from "./meanings";
import { normalizeTermLabels } from "../../../shared/vocabulary/labels";
import { pronunciationPracticeEnabled } from "../../platform/features";

export const isPronunciationPracticeEnabled = query({
  args: {},
  handler: () => pronunciationPracticeEnabled(),
});

const sortFieldValidator = v.union(
  v.literal("createdAt"),
  v.literal("status"),
  v.literal("reviewCount"),
);
const sortDirValidator = v.union(v.literal("asc"), v.literal("desc"));
const TERMS_LIST_LIMIT = 200;

function requireBoundedMeaningExamples(meanings: Meaning[]) {
  if (meanings.some((meaning) => meaning.examples.length > MAX_MEANING_EXAMPLES)) {
    throw new ConvexError(`A Meaning may have at most ${MAX_MEANING_EXAMPLES} examples`);
  }
}

const list = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    search: v.optional(v.string()),
    favoriteOnly: v.optional(v.boolean()),
    catalogOnly: v.optional(v.boolean()),
    label: v.optional(v.string()),
    sortBy: v.optional(sortFieldValidator),
    sortDir: v.optional(sortDirValidator),
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .order("desc")
      .take(TERMS_LIST_LIMIT);

    const search = args.search?.trim().toLowerCase();
    const label = args.label?.trim().toLowerCase();
    const filtered = terms.filter((term) => {
      if (term.isArchived) return false;
      if (args.favoriteOnly && !term.favorite) return false;
      if (args.catalogOnly && term.catalogTrack !== "everyday_1000") return false;
      if (label && !(term.labels ?? []).some((item) => item.toLowerCase() === label)) return false;
      if (!search) return true;
      return (
        term.termLower.includes(search) ||
        term.meanings.some((m) => m.translation.toLowerCase().includes(search))
        || (term.labels ?? []).some((item) => item.toLowerCase().includes(search))
      );
    });

    return sortTerms(filtered, args.sortBy ?? "createdAt", args.sortDir ?? "desc");
  },
});

const LIBRARY_SEARCH_SCAN_LIMIT = 5_000;

const listPaginated = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    favoriteOnly: v.optional(v.boolean()),
    catalogOnly: v.optional(v.boolean()),
    sortBy: v.optional(sortFieldValidator),
    sortDir: v.optional(sortDirValidator),
  },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const sortBy = args.sortBy ?? "createdAt";
    const sortDir = args.sortDir ?? "desc";
    const profileId = learningProfile._id;
    const ordered = (args.catalogOnly
      ? sortBy === "status"
        ? ctx.db.query("terms").withIndex("by_learningProfileId_and_catalogTrack_and_status", (q) => q.eq("learningProfileId", profileId).eq("catalogTrack", "everyday_1000"))
        : sortBy === "reviewCount"
          ? ctx.db.query("terms").withIndex("by_learningProfileId_and_catalogTrack_and_reviewCount", (q) => q.eq("learningProfileId", profileId).eq("catalogTrack", "everyday_1000"))
          : ctx.db.query("terms").withIndex("by_learningProfileId_and_catalogTrack_and_createdAt", (q) => q.eq("learningProfileId", profileId).eq("catalogTrack", "everyday_1000"))
      : sortBy === "status"
        ? ctx.db.query("terms").withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", profileId))
        : sortBy === "reviewCount"
          ? ctx.db.query("terms").withIndex("by_learningProfileId_and_reviewCount", (q) => q.eq("learningProfileId", profileId))
          : ctx.db.query("terms").withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", profileId))
    ).order(sortDir);

    const search = args.search?.trim().toLowerCase();
    const listed = (term: Doc<"terms">) => {
      if (term.isArchived) return false;
      if (args.favoriteOnly && !term.favorite) return false;
      if (!search) return true;
      return (
        term.termLower.includes(search) ||
        term.meanings.some((m) => m.translation.toLowerCase().includes(search))
      );
    };

    if (search) {
      const matches = args.paginationOpts.cursor
        ? []
        : (await ordered.take(LIBRARY_SEARCH_SCAN_LIMIT)).filter(listed);
      return { page: sortTerms(matches, sortBy, sortDir), isDone: true, continueCursor: "" };
    }
    const terms = await ordered.paginate(args.paginationOpts);
    return { ...terms, page: sortTerms(terms.page.filter(listed), sortBy, sortDir) };
  },
});

const get = query({
  args: { id: v.id("terms"), learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const term = await ctx.db.get(args.id);
    if (!term || term.learningProfileId !== args.learningProfileId) return null;
    return term;
  },
});

const create = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    term: v.string(),
    meanings: v.array(termMeaningValidator),
    notes: v.optional(v.string()),
    status: srsLevelValidator,
    labels: v.optional(v.array(v.string())),
    learningActivityId: v.optional(v.id("masteryMissions")),
  },
  handler: async (ctx, args) => {
    requireBoundedMeaningExamples(args.meanings);
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const normalizedTerm = args.term.trim();
    const termLower = normalizedTerm.toLowerCase();

    const existing = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_termLower", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("termLower", termLower),
      )
      .first();

    if (existing) {
      throw new ConvexError("This term already exists in your library");
    }

    const now = Date.now();
    const id = await ctx.db.insert("terms", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      term: normalizedTerm,
      termLower,
      meanings: args.meanings,
      notes: args.notes,
      labels: args.labels ? normalizeTermLabels(args.labels) : undefined,
      favorite: false,
      isArchived: false,
      status: args.status,
      reviewCount: 0,
      lastReviewedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    const activity = args.learningActivityId
      ? await ctx.db.get(args.learningActivityId)
      : null;
    if (args.learningActivityId) {
      if (
        !activity ||
        activity.learningProfileId !== learningProfile._id ||
        activity.launch.kind !== "capture"
      ) {
        throw new ConvexError("Capture Activity not found");
      }
    }
    await completeLearningActivity(ctx, {
      userId,
      learningProfileId: learningProfile._id,
      activityId: activity?._id,
      family: "capture",
      launchKind: "capture",
      sourceKind: "term",
      sourceId: String(id),
      credits: 1,
      occurredAt: now,
    });
    await emitSuccess(ctx, "term_add", String(userId), {
      "term.id": String(id),
      "term.language": learningProfile.language,
      "term.meaning_count": args.meanings.length,
      "term.initial_status": args.status,
      "term.from_mastery_mission": args.learningActivityId !== undefined,
    });
    return await ctx.db.get(id);
  },
});

export async function addOrAppendTermMeaning(
  ctx: MutationCtx,
  args: {
    learningProfileId: Id<"learningProfiles">;
    term: string;
    meaning: Meaning;
    countsAsCapture?: boolean;
  },
) {
    requireBoundedMeaningExamples([args.meaning]);
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const normalizedTerm = args.term.trim();
    const termLower = normalizedTerm.toLowerCase();
    const existing = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_termLower", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("termLower", termLower),
      )
      .first();

    if (existing) {
      const currentMeanings = existing.meanings;
      const nextMeanings = mergeMeaning(currentMeanings, args.meaning);
      const duplicate = JSON.stringify(currentMeanings) === JSON.stringify(nextMeanings);
      const restored = existing.isArchived === true;
      if (!duplicate || restored) {
        await ctx.db.patch(existing._id, {
          ...(duplicate ? {} : { meanings: nextMeanings }),
          ...(restored ? { isArchived: false } : {}),
          updatedAt: Date.now(),
        });
      }
      await emitSuccess(ctx, "term_meaning_add", String(userId), {
        "term.id": String(existing._id),
        "term.language": learningProfile.language,
        "term.example_count": args.meaning.examples.length,
        "term.created": false,
        "term.duplicate": duplicate,
        "term.restored": restored,
      });
      return { id: existing._id, created: false, duplicate, restored };
    }

    const now = Date.now();
    const id = await ctx.db.insert("terms", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      term: normalizedTerm,
      termLower,
      meanings: [args.meaning],
      notes: "",
      favorite: false,
      isArchived: false,
      status: 0,
      reviewCount: 0,
      lastReviewedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    if (args.countsAsCapture !== false) {
      await completeLearningActivity(ctx, {
        userId,
        learningProfileId: learningProfile._id,
        family: "capture",
        launchKind: "capture",
        sourceKind: "term",
        sourceId: String(id),
        credits: 1,
        occurredAt: now,
      });
    }
    await emitSuccess(ctx, "term_meaning_add", String(userId), {
      "term.id": String(id),
      "term.language": learningProfile.language,
      "term.example_count": args.meaning.examples.length,
      "term.created": true,
      "term.duplicate": false,
      "term.restored": false,
    });
    return { id, created: true, duplicate: false, restored: false };
}

const addOrAppendMeaning = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    term: v.string(),
    meaning: termMeaningValidator,
  },
  handler: addOrAppendTermMeaning,
});

const update = mutation({
  args: {
    id: v.id("terms"),
    term: v.optional(v.string()),
    meanings: v.optional(v.array(termMeaningValidator)),
    notes: v.optional(v.string()),
    status: v.optional(srsLevelValidator),
    favorite: v.optional(v.boolean()),
    labels: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    if (args.meanings !== undefined) requireBoundedMeaningExamples(args.meanings);
    const term = await ctx.db.get(args.id);
    if (!term) throw new ConvexError("Term not found");
    const { userId } = await requireOwnedLearningProfile(ctx, term.learningProfileId);

    const updates: Partial<{
      term: string;
      termLower: string;
      meanings: typeof term.meanings;
      notes: string;
      status: 0 | 1 | 2 | 3 | 4;
      favorite: boolean;
      labels: string[];
      updatedAt: number;
    }> = { updatedAt: Date.now() };

    if (args.term !== undefined) {
      updates.term = args.term.trim();
      updates.termLower = args.term.trim().toLowerCase();
    }
    if (args.meanings !== undefined) updates.meanings = args.meanings;
    if (args.notes !== undefined) updates.notes = args.notes;
    if (args.status !== undefined) {
      updates.status = args.status;
      await applyEverydayMasteryTransition(ctx, term, args.status, {
        userId,
        source: "term_update",
      });
    }
    if (args.favorite !== undefined) updates.favorite = args.favorite;
    if (args.labels !== undefined) updates.labels = normalizeTermLabels(args.labels);

    await ctx.db.patch(args.id, updates);
    await emitSuccess(ctx, "term_update", String(userId), {
      "term.id": String(args.id),
      "term.changed_fields": Object.keys(args).filter((key) => key !== "id"),
    });
    if (args.favorite !== undefined && args.favorite !== term.favorite) {
      await emitSuccess(ctx, "term_favorite_change", String(userId), {
        "term.id": String(args.id),
        "term.favorite": args.favorite,
      });
    }
    return await ctx.db.get(args.id);
  },
});

const remove = mutation({
  args: { id: v.id("terms") },
  handler: async (ctx, args) => {
    const term = await ctx.db.get(args.id);
    if (!term) throw new ConvexError("Term not found");
    const { userId } = await requireOwnedLearningProfile(ctx, term.learningProfileId);
    if (term.catalogTrack === "everyday_1000") {
      await ctx.db.patch(args.id, { isArchived: true, updatedAt: Date.now() });
    } else {
      await ctx.db.delete(args.id);
    }
    await emitSuccess(ctx, "term_delete", String(userId), { "term.id": String(args.id) });
    return null;
  },
});

const listLabels = query({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .order("desc")
      .take(5000);
    const seen = new Set<string>();
    const labels: string[] = [];
    for (const term of terms) {
      if (term.isArchived) continue;
      for (const label of term.labels ?? []) {
        const key = label.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        labels.push(label);
      }
    }
    return labels.sort((left, right) => left.localeCompare(right));
  },
});

export async function savePhrasePackTerms(
  ctx: MutationCtx,
  args: {
    learningProfileId: Id<"learningProfiles">;
    place: string;
    label: string;
    phrases: Array<{ term: string; translation: string; meanings?: Meaning[] }>;
    countsAsCapture?: boolean;
  },
) {
  const { userId } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
  const labels = normalizeTermLabels([args.label]);
  if (!labels.length || args.phrases.length > 32) throw new ConvexError("Invalid phrase pack");
  let saved = 0;
  for (const phrase of args.phrases) {
    const expectedMeanings = phrase.meanings?.length
      ? phrase.meanings
      : [{ translation: phrase.translation, examples: [] }];
    let termId: Id<"terms"> | undefined;
    let created = false;
    for (const meaning of expectedMeanings) {
      const result = await addOrAppendTermMeaning(ctx, {
        learningProfileId: args.learningProfileId,
        term: phrase.term,
        meaning,
        countsAsCapture: args.countsAsCapture,
      });
      termId = result.id;
      created ||= result.created;
    }
    if (!termId) continue;
    const term = (await ctx.db.get(termId))!;
    const now = Date.now();
    const pending = (term.pendingMeaningEnrichments ?? []).filter((job) => now - job.startedAt < 10 * 60_000);
    const translationsToEnrich = expectedMeanings.flatMap((expected) => {
      const selected = term.meanings.find((meaning) =>
        meaningTranslationMatches(meaning.translation, expected.translation));
      const needsContext = selected
        && selected.examples.length === 0
        && !selected.grammaticalContext?.trim();
      const alreadyPending = selected && pending.some((job) =>
        meaningTranslationMatches(job.translation, selected.translation));
      return needsContext && !alreadyPending ? [selected.translation] : [];
    });
    await ctx.db.patch(termId, {
      labels: normalizeTermLabels([...(term.labels ?? []), ...labels]),
      isArchived: false,
      ...(translationsToEnrich.length ? {
        meaningEnrichmentStatus: "pending" as const,
        meaningEnrichmentUpdatedAt: now,
        pendingMeaningEnrichments: [
          ...pending,
          ...translationsToEnrich.map((translation) => ({ translation, startedAt: now })),
        ],
      } : {}),
      updatedAt: now,
    });
    if (created) saved += 1;
    for (const translation of translationsToEnrich) {
      await ctx.scheduler.runAfter(0, internal.domains.vocabulary.phrase_pack_actions_interface.enrichSavedPhrase, {
        termId, place: args.place, translation,
      });
    }
  }
  await emitSuccess(ctx, "phrase_pack_save", String(userId), {
    "phrase_pack.place": args.place,
    "phrase_pack.saved": saved,
    "phrase_pack.labeled": args.phrases.length - saved,
  });
  return { saved, labeled: args.phrases.length - saved };
}

const phraseEnrichmentContext = internalQuery({
  args: { termId: v.id("terms") },
  handler: async (ctx, { termId }) => {
    const term = await ctx.db.get(termId);
    if (!term || term.isArchived) return null;
    const profile = await ctx.db.get(term.learningProfileId);
    const user = profile ? await ctx.db.get(profile.userId) : null;
    return user ? { term, userId: user._id, accessPlanKey: await assignedAccessPlanKey(ctx, user._id) } : null;
  },
});

const completePhraseEnrichment = internalMutation({
  args: { termId: v.id("terms"), originalTerm: v.string(), originalTranslation: v.string(), meaning: termMeaningValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    const term = await ctx.db.get(args.termId);
    if (!term || term.isArchived || term.term !== args.originalTerm) return null;
    requireBoundedMeaningExamples([args.meaning]);
    const pendingJob = term.pendingMeaningEnrichments?.some((job) =>
      meaningTranslationMatches(job.translation, args.originalTranslation));
    if (!pendingJob) return null;
    const meaningIndex = term.meanings.findIndex((meaning) =>
      meaningTranslationMatches(meaning.translation, args.originalTranslation));
    const now = Date.now();
    const pending = (term.pendingMeaningEnrichments ?? []).filter((job) =>
      !meaningTranslationMatches(job.translation, args.originalTranslation));
    const meanings = [...term.meanings];
    if (meaningIndex >= 0) {
      const current = meanings[meaningIndex];
      meanings[meaningIndex] = mergeMeaning([current], {
        ...args.meaning,
        translation: current.translation,
      })[0];
    }
    await ctx.db.patch(term._id, {
      meanings,
      meaningEnrichmentStatus: pending.length ? "pending" : "complete",
      meaningEnrichmentUpdatedAt: now,
      pendingMeaningEnrichments: pending,
      updatedAt: now,
    });
    return null;
  },
});

const failPhraseEnrichment = internalMutation({
  args: { termId: v.id("terms"), originalTerm: v.string(), translation: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const term = await ctx.db.get(args.termId);
    if (!term || term.isArchived || term.term !== args.originalTerm) return null;
    const pendingJob = term.pendingMeaningEnrichments?.some((job) =>
      meaningTranslationMatches(job.translation, args.translation));
    if (!pendingJob) return null;
    const now = Date.now();
    const pending = (term.pendingMeaningEnrichments ?? []).filter((job) =>
      !meaningTranslationMatches(job.translation, args.translation));
    await ctx.db.patch(term._id, {
      meaningEnrichmentStatus: pending.length ? "pending" : "failed",
      meaningEnrichmentUpdatedAt: now,
      pendingMeaningEnrichments: pending,
      updatedAt: now,
    });
    return null;
  },
});

const findPhrasePack = query({
  args: { learningProfileId: v.id("learningProfiles"), label: v.string() },
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const terms = await ctx.db.query("terms").withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", args.learningProfileId)).take(5001);
    const matches = terms.filter((term) => !term.isArchived && term.labels?.some((label) => label.toLowerCase() === args.label.toLowerCase()));
    return {
      label: matches[0]?.labels?.find((label) => label.toLowerCase() === args.label.toLowerCase()) ?? normalizeTermLabels([args.label])[0] ?? "Everyday",
      phrases: matches.slice(0, 32).map((term) => ({
        term: term.term,
        translation: term.meanings[0]?.translation ?? "",
        kind: "chunk" as const,
        meanings: term.meanings,
      })),
      truncated: terms.length > 5000 || matches.length > 32,
    };
  },
});

export async function savedPhrasePackTerms(
  ctx: QueryCtx,
  args: {
    learningProfileId: Id<"learningProfiles">;
    label: string;
    phrases: Array<{ term: string; translation: string; meanings?: Meaning[] }>;
  },
) {
  const saved: string[] = [];
  for (const phrase of args.phrases) {
    const term = await ctx.db.query("terms")
      .withIndex("by_learningProfileId_and_termLower", (q) =>
        q.eq("learningProfileId", args.learningProfileId)
          .eq("termLower", phrase.term.trim().toLocaleLowerCase()))
      .first();
    const expectedMeanings = phrase.meanings?.length
      ? phrase.meanings
      : [{ translation: phrase.translation, examples: [] }];
    if (
      term
      && !term.isArchived
      && term.labels?.some((label) => label.toLocaleLowerCase() === args.label.toLocaleLowerCase())
      && expectedMeanings.every((expected) => term.meanings.some((meaning) =>
        meaningTranslationMatches(meaning.translation, expected.translation)))
    ) {
      saved.push(phrase.term);
    }
  }
  return saved;
}


const archive = mutation({
  args: { id: v.id("terms") },
  handler: async (ctx, args) => {
    const term = await ctx.db.get(args.id);
    if (!term) throw new ConvexError("Term not found");
    const { userId } = await requireOwnedLearningProfile(ctx, term.learningProfileId);
    await ctx.db.patch(args.id, {
      isArchived: true,
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "term_archive", String(userId), { "term.id": String(args.id) });
    return null;
  },
});

export {
  list,
  listPaginated,
  listLabels,
  get,
  create,
  findPhrasePack,
  phraseEnrichmentContext,
  completePhraseEnrichment,
  failPhraseEnrichment,
  addOrAppendMeaning,
  update,
  remove,
  archive,
};
