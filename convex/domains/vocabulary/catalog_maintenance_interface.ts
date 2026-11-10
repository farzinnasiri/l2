import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation } from "../../_generated/server";
import { termCatalogExampleValidator, termMeaningValidator } from "../../schemaValidators";
import { catalogMeanings, type Meaning } from "./meanings";

const contentValidator = v.object({
  meaning: v.string(),
  examples: v.array(termCatalogExampleValidator),
  meanings: v.optional(v.array(termMeaningValidator)),
});

function sameMeanings(left: Meaning[], right: Meaning[]) {
  const canonical = (meanings: Meaning[]) => meanings.map((meaning) => ({
    translation: meaning.translation,
    grammaticalContext: meaning.grammaticalContext ?? null,
    examples: meaning.examples.map(({ text, translation }) => [text, translation]),
  }));
  return JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
}

type CatalogContent = {
  meaning: string;
  examples: Array<{ contextPhrase: string; contextTranslation: string }>;
  meanings?: Meaning[];
};

function sameExamples(left: CatalogContent["examples"], right: CatalogContent["examples"]) {
  const canonical = (examples: CatalogContent["examples"]) =>
    examples.map(({ contextPhrase, contextTranslation }) => [contextPhrase, contextTranslation]);
  return JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
}

function sameContent(left: CatalogContent, right: CatalogContent) {
  return left.meaning === right.meaning
    && sameExamples(left.examples, right.examples)
    && sameMeanings(catalogMeanings(left), catalogMeanings(right));
}

// One-off reviewed content migration. Never changes Term identity or SRS state.
export const reviseItalianExamples = internalMutation({
  args: {
    dryRun: v.boolean(),
    paginationOpts: paginationOptsValidator,
    revisions: v.array(v.object({
      id: v.id("termCatalogEntries"),
      before: contentValidator,
      after: contentValidator,
    })),
  },
  returns: v.object({
    catalogUpdated: v.number(),
    termsUpdated: v.number(),
    customizedTermsSkipped: v.number(),
    isDone: v.boolean(),
    continueCursor: v.string(),
  }),
  handler: async (ctx, args) => {
    if (args.revisions.length > 30 || args.paginationOpts.numItems > 100) {
      throw new ConvexError("Use at most 30 revisions and 100 Terms per page.");
    }
    const previousByRank = new Map<number, CatalogContent>();
    let catalogUpdated = 0;
    for (const revision of args.revisions) {
      const entry = await ctx.db.get(revision.id);
      if (!entry || entry.language !== "it") throw new ConvexError("Expected an Italian catalog entry.");
      if (previousByRank.has(entry.rank)) throw new ConvexError("Duplicate catalog revision.");
      previousByRank.set(entry.rank, revision.before);
      if (sameContent(entry, revision.after)) continue;
      if (!sameContent(entry, revision.before)) throw new ConvexError(`Catalog entry ${entry.term} changed since review.`);
      const meanings = catalogMeanings(revision.after);
      if (!meanings.length || meanings.some((meaning) =>
        !meaning.translation.trim() || !meaning.examples.length || meaning.examples.length > 3)) {
        throw new ConvexError("Each reviewed meaning needs one to three examples.");
      }
      catalogUpdated += 1;
      if (!args.dryRun) await ctx.db.patch(entry._id, revision.after);
    }

    const page = await ctx.db.query("terms").paginate(args.paginationOpts);
    let termsUpdated = 0;
    let customizedTermsSkipped = 0;
    for (const term of page.page) {
      if (term.language !== "it" || term.catalogTrack !== "everyday_1000" || !term.catalogRank) continue;
      const entry = await ctx.db.query("termCatalogEntries")
        .withIndex("by_language_and_rank", (q) => q.eq("language", "it").eq("rank", term.catalogRank!))
        .unique();
      if (!entry || entry.term !== term.term) continue;
      const revision = args.revisions.find((item) => item.id === entry._id);
      const next = revision?.after ?? entry;
      const previous = previousByRank.get(entry.rank) ?? entry;
      const nextMeanings = catalogMeanings(next);
      if (sameMeanings(term.meanings, nextMeanings) && sameExamples(term.catalogExamples ?? [], next.examples)) continue;
      // The original importer copied one example. Upgrade only a pristine import
      // or an exact copy of the old catalog meanings; keep all learner edits.
      const firstOnly = [{
        translation: previous.meaning,
        examples: catalogMeanings({ ...previous, meanings: undefined })[0].examples.slice(0, 1),
      }];
      if (!sameExamples(term.catalogExamples ?? [], previous.examples)
        || (!sameMeanings(term.meanings, firstOnly) && !sameMeanings(term.meanings, catalogMeanings(previous)))) {
        customizedTermsSkipped += 1;
        continue;
      }
      termsUpdated += 1;
      if (!args.dryRun) await ctx.db.patch(term._id, {
        meanings: nextMeanings,
        catalogExamples: next.examples,
        updatedAt: Date.now(),
      });
    }
    return { catalogUpdated, termsUpdated, customizedTermsSkipped, isDone: page.isDone, continueCursor: page.continueCursor };
  },
});
