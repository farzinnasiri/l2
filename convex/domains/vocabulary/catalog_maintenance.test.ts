import { expect, it } from "vitest";
import { makeFunctionReference } from "convex/server";
import { api } from "../../_generated/api";
import { createTestAccount } from "../../platform/testing/account.fixture";

const revise = makeFunctionReference<"mutation">("domains/vocabulary/catalog_maintenance_interface:reviseExamples");

it("previews and applies reviewed Italian content while preserving learner edits and SRS state", async () => {
  const { t, learner, learningProfileId } = await createTestAccount({ subject: "catalog-maintenance", seedEntitlement: false });
  await t.run(async (ctx) => {
    for (let priorityOrder = 1; priorityOrder <= 10; priorityOrder += 1) {
      const term = `p1-term-${priorityOrder}`;
      await ctx.db.insert("termCatalogEntries", {
        language: "it", rank: priorityOrder, priority: 1, priorityOrder, term, termLower: term,
        meaning: `Meaning ${priorityOrder}`,
        examples: [{ contextPhrase: `${term} in context.`, contextTranslation: `Meaning ${priorityOrder} in context.` }],
      });
    }
  });
  await learner.mutation(api.domains.vocabulary.everyday_journey.activate, { learningProfileId });
  const snapshot = await t.run(async (ctx) => {
    const catalog = await ctx.db.query("termCatalogEntries").collect();
    const terms = await ctx.db.query("terms").collect();
    await ctx.db.patch(terms[0]._id, { status: 3, reviewCount: 9, favorite: true, notes: "Keep this note" });
    await ctx.db.patch(terms[1]._id, { meanings: [{ translation: "Learner's own meaning", examples: [] }] });
    return { entry: catalog[0], second: catalog[1], termId: terms[0]._id, customizedTermId: terms[1]._id };
  });
  const args = {
    dryRun: true,
    language: "it",
    termIds: [snapshot.termId, snapshot.customizedTermId],
    revisions: [{
      id: snapshot.entry._id,
      before: { meaning: snapshot.entry.meaning, examples: snapshot.entry.examples },
      after: {
        meaning: "reviewed meaning",
        examples: [{ contextPhrase: "Reviewed sentence.", contextTranslation: "Reviewed translation." }],
        meanings: [{ translation: "reviewed meaning", grammaticalContext: "Reviewed context", examples: [{ text: "Reviewed sentence.", translation: "Reviewed translation." }] }],
      },
    }, {
      id: snapshot.second._id,
      before: { meaning: snapshot.second.meaning, examples: snapshot.second.examples },
      after: { meaning: snapshot.second.meaning, examples: [{ contextPhrase: "New example.", contextTranslation: "New translation." }] },
    }],
  };
  await expect(t.mutation(revise, { ...args, language: "fr", dryRun: false })).rejects.toThrow("Unexpected catalog language");
  expect(await t.mutation(revise, args)).toMatchObject({ catalogUpdated: 2, termsUpdated: 1, customizedTermsSkipped: 1 });
  expect(await t.run(async (ctx) => (await ctx.db.get(snapshot.entry._id))?.meaning)).toBe(snapshot.entry.meaning);
  await expect(t.mutation(revise, { ...args, dryRun: false, revisions: [{ ...args.revisions[0], before: { ...args.revisions[0].before, meaning: "stale review" } }] }))
    .rejects.toThrow("changed since review");
  expect(await t.mutation(revise, { ...args, dryRun: false })).toMatchObject({ catalogUpdated: 2, termsUpdated: 1 });
  expect(await t.mutation(revise, { ...args, dryRun: false })).toMatchObject({ catalogUpdated: 0, termsUpdated: 0 });
  const terms = await t.run(async (ctx) => ({
    updated: await ctx.db.get(snapshot.termId),
    customized: await ctx.db.get(snapshot.customizedTermId),
  }));
  expect(terms.updated).toMatchObject({
    status: 3, reviewCount: 9, favorite: true, notes: "Keep this note",
    meanings: args.revisions[0].after.meanings,
  });
  expect(terms.customized?.meanings).toEqual([{ translation: "Learner's own meaning", examples: [] }]);
});
