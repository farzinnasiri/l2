import { convexTest } from "convex-test";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");

export const READING_TEST_DATE = "2026-07-11";

export function generatedReadingInput(index: number) {
  return {
    title: `Generated ${index}`,
    topic: `Generated topic ${index}`,
    paragraphs: [{
      text: "Una frase.",
      translation: "A sentence.",
      sentences: [{ text: "Una frase.", translation: "A sentence.", index: 0 }],
      index: 0,
    }],
    generatedForDate: READING_TEST_DATE,
  };
}

export async function createReadingFixture(
  unfinishedCount: number,
  proficiency: 1 | 2 | 3 | 4 | 5 | 6 = 6,
) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const id = await ctx.db.insert("users", {
      role: "learner",
      tokenIdentifier: `test|reading-${unfinishedCount}-${proficiency}`,
      clerkUserId: `reading-${unfinishedCount}-${proficiency}`,
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId: id,
      language: "it",
      setupStatus: "completed",
      proficiency,
      domains: ["news_events", "tech_software"],
      interests: ["formula_one", "physics", "geopolitics"],
      persona: 2,
      desiredLanguageSelf: { contexts: ["culture"], qualities: ["curious"] },
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(id, { activeLearningProfileId: learningProfileId });
    for (let index = 0; index < unfinishedCount; index++) {
      await ctx.db.insert("digestItems", {
        learningProfileId,
        title: `Existing ${index}`,
        topic: `Topic ${index}`,
        paragraphs: generatedReadingInput(index).paragraphs,
        wordCount: 2,
        estimatedReadTime: 60,
        status: "unread",
        readProgress: 0,
        currentSentenceIndex: 0,
        isBookmarked: false,
        isDeleted: false,
        generatedForDate: "2026-07-10",
        lastReadAt: null,
        completedAt: null,
        createdAt: now + index,
      });
    }
    return { userId: id, learningProfileId };
  });

  return { t, ...ids };
}
