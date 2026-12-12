import { ConvexError, v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import { languageValidator, termCatalogExampleValidator, termMeaningValidator } from "../../schemaValidators";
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

export const reviseExamples = internalMutation({
  args: {
    dryRun: v.boolean(),
    language: languageValidator,
    termIds: v.array(v.id("terms")),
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
  }),
  handler: async (ctx, args) => {
    if (args.revisions.length > 30 || args.termIds.length > 100) {
      throw new ConvexError("Use at most 30 revisions and 100 Terms per batch.");
    }
    const byRank = new Map<number, { term: string; before: CatalogContent; after: CatalogContent }>();
    let catalogUpdated = 0;
    for (const revision of args.revisions) {
      const entry = await ctx.db.get(revision.id);
      if (!entry || entry.language !== args.language) throw new ConvexError("Unexpected catalog language.");
      if (byRank.has(entry.rank)) throw new ConvexError("Duplicate catalog revision.");
      byRank.set(entry.rank, { term: entry.term, before: revision.before, after: revision.after });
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

    let termsUpdated = 0;
    let customizedTermsSkipped = 0;
    for (const id of new Set(args.termIds)) {
      const term = await ctx.db.get(id);
      if (!term || term.language !== args.language || term.catalogTrack !== "everyday_1000" || !term.catalogRank) continue;
      const revision = byRank.get(term.catalogRank);
      if (!revision || revision.term !== term.term) continue;
      const { before: previous, after: next } = revision;
      const nextMeanings = catalogMeanings(next);
      if (sameMeanings(term.meanings, nextMeanings) && sameExamples(term.catalogExamples ?? [], next.examples)) continue;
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
    return { catalogUpdated, termsUpdated, customizedTermsSkipped };
  },
});
