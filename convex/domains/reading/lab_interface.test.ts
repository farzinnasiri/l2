import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");

async function readyReadingFixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      role: "learner",
      tokenIdentifier: "test|reading-lab-review",
      clerkUserId: "reading-lab-review",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 3,
      domains: [],
      interests: [],
      persona: 1,
      learningGoals: [],
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });
    const sessionId = await ctx.db.insert("chatSessions", {
      learningProfileId,
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    const readingLabSessionId = await ctx.db.insert("readingLabPieces", {
      learningProfileId,
      sessionId,
      status: "ready",
      request: {
        format: "article",
        topic: "A garden",
        topicSource: "custom",
        length: "short",
        difficulty: "adaptive",
        language: "Italian",
      },
      title: "Un orto",
      topic: "A garden",
      paragraphs: [{
        text: "L'orto crea legami forti.",
        markdown: "L'orto crea **legami forti**.",
        translation: "The garden creates strong bonds.",
        sentences: [{
          text: "L'orto crea legami forti.",
          translation: "The garden creates strong bonds.",
          index: 0,
        }],
        index: 0,
      }],
      createdAt: now,
      updatedAt: now,
      completedAt: now,
      consumedAt: now,
    });
    return { readingLabSessionId };
  });
  return { t, ...ids, asUser: t.withIdentity({ tokenIdentifier: "test|reading-lab-review" }) };
}

describe("Reading Lab completion state", () => {
  it("persists the transition from orientation into the reading", async () => {
    const { asUser, t, readingLabSessionId } = await readyReadingFixture();

    const result = await asUser.mutation(api.domains.reading.lab_interface.startReading, {
      id: readingLabSessionId,
    });

    const reading = await t.run(async (ctx) => ctx.db.get(readingLabSessionId));
    expect(result.started).toBe(true);
    expect(reading?.startedReadingAt).toEqual(expect.any(Number));
  });

  it("records the learner reflection after the reading is complete", async () => {
    const { asUser, t, readingLabSessionId } = await readyReadingFixture();

    await asUser.mutation(api.domains.reading.lab_interface.recordComprehension, {
      id: readingLabSessionId,
      estimate: "few_gaps",
    });

    const reading = await t.run(async (ctx) => ctx.db.get(readingLabSessionId));
    expect(reading?.comprehensionEstimate).toBe("few_gaps");
    expect(reading?.comprehensionRecordedAt).toEqual(expect.any(Number));
  });
});
