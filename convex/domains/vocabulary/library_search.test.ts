import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api } from "../../_generated/api";
import schema from "../../schema";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";

const modules = import.meta.glob("/convex/**/*.*s");

installDeterministicTestClock();

it("finds a saved word by search however far down the Library it is", async () => {
  const t = convexTest(schema, modules);
  const learningProfileId = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      role: "learner", tokenIdentifier: "test|library-search", clerkUserId: "library-search", createdAt: now, updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId, language: "it", setupStatus: "completed", proficiency: 3, domains: [], interests: [], persona: 1,
      desiredLanguageSelf: { contexts: ["culture"], qualities: ["curious"] }, createdAt: now, updatedAt: now,
    });
    const words = ["figurati", ...Array.from({ length: 40 }, (_, index) => `parola-${index}`)];
    for (const [index, word] of words.entries()) {
      await ctx.db.insert("terms", {
        learningProfileId, language: "it", term: word, termLower: word,
        meanings: [{ translation: word === "figurati" ? "don't mention it" : `word ${index}`, examples: [] }],
        favorite: false, status: 0, reviewCount: 0, lastReviewedAt: null, createdAt: now + index, updatedAt: now + index,
      });
    }
    return learningProfileId;
  });
  const asUser = t.withIdentity({ tokenIdentifier: "test|library-search" });
  const search = (value: string) => asUser.query(api.domains.vocabulary.interface.listPaginated, {
    learningProfileId, search: value, paginationOpts: { numItems: 10, cursor: null },
  });

  const byWord = await search("figurati");
  expect(byWord.page.map((term) => term.term)).toEqual(["figurati"]);
  expect(byWord.isDone).toBe(true);
  expect((await search("mention")).page.map((term) => term.term)).toEqual(["figurati"]);

  const browsing = await asUser.query(api.domains.vocabulary.interface.listPaginated, {
    learningProfileId, paginationOpts: { numItems: 10, cursor: null },
  });
  expect(browsing.page).toHaveLength(10);
  expect(browsing.isDone).toBe(false);
});
