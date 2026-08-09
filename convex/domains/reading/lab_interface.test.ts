import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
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
    return { readingLabSessionId, learningProfileId };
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

    const first = await asUser.mutation(api.domains.reading.lab_interface.recordComprehension, {
      id: readingLabSessionId,
      estimate: "few_gaps",
    });

    const reading = await t.run(async (ctx) => ctx.db.get(readingLabSessionId));
    const repeated = await asUser.mutation(api.domains.reading.lab_interface.recordComprehension, {
      id: readingLabSessionId,
      estimate: "few_gaps",
    });
    const afterRepeat = await t.run(async (ctx) => ctx.db.get(readingLabSessionId));
    expect(first).toMatchObject({ recommendedAction: "continue", recorded: true });
    expect(repeated).toMatchObject({ recommendedAction: "continue", recorded: false });
    expect(reading?.comprehensionEstimate).toBe("few_gaps");
    expect(reading?.comprehensionRecordedAt).toEqual(expect.any(Number));
    expect(afterRepeat?.comprehensionRecordedAt).toBe(reading?.comprehensionRecordedAt);
  });

  it("only accepts Quick Gloss selections from the source-language reading", async () => {
    const { asUser, readingLabSessionId } = await readyReadingFixture();

    await expect(asUser.query(internal.domains.reading.gloss_interface.getContext, {
      readingLabSessionId,
      selectedText: "legami forti",
      contextSentence: "L'orto crea legami forti.",
    })).resolves.toBeTruthy();
    await expect(asUser.query(internal.domains.reading.gloss_interface.getContext, {
      readingLabSessionId,
      selectedText: "strong bonds",
      contextSentence: "The garden creates strong bonds.",
    })).rejects.toThrow("Select text from the original reading");
    await expect(asUser.query(internal.domains.reading.gloss_interface.getContext, {
      readingLabSessionId,
      selectedText: "testo inventato",
      contextSentence: "Questo e testo inventato.",
    })).rejects.toThrow("Select text from the original reading");
  });

  it("keeps saved-term practice links durable and filters archived terms", async () => {
    const { asUser, t, readingLabSessionId, learningProfileId } = await readyReadingFixture();
    await t.run(async (ctx) => {
      const now = Date.now();
      await ctx.db.insert("readingLabGlosses", {
        readingLabSessionId,
        learningProfileId,
        selectionKey: "legami forti\nL'orto crea legami forti.",
        selectedText: "legami forti",
        contextSentence: "L'orto crea legami forti.",
        term: "legami forti",
        translation: "strong bonds",
        grammaticalContext: "noun phrase",
        contextTranslation: "The garden creates strong bonds.",
        createdAt: now,
      });
    });

    const saved = await asUser.mutation(api.domains.reading.gloss_interface.saveTerm, {
      readingLabSessionId,
      selectedText: "legami forti",
      contextSentence: "L'orto crea legami forti.",
      term: "legami forti",
      meaning: {
        translation: "strong bonds",
        contextPhrase: "L'orto crea legami forti.",
        contextTranslation: "The garden creates strong bonds.",
      },
    });
    await expect(asUser.query(api.domains.reading.gloss_interface.listSavedTermIds, {
      readingLabSessionId,
    })).resolves.toEqual([saved.id]);

    await t.run(async (ctx) => ctx.db.patch(saved.id, { isArchived: true }));
    await expect(asUser.query(api.domains.reading.gloss_interface.listSavedTermIds, {
      readingLabSessionId,
    })).resolves.toEqual([]);
  });

  it("preserves a completed reading when its canonical coach session is missing", async () => {
    const { asUser, t, readingLabSessionId } = await readyReadingFixture();
    await t.run(async (ctx) => ctx.db.patch(readingLabSessionId, {
      status: "structuring",
      completedAt: null,
    }));

    await expect(asUser.mutation(internal.domains.reading.lab_interface.complete, {
      id: readingLabSessionId,
      title: "Una lettura completa",
      topic: "A garden",
      hook: "Un punto di vista utile.",
      paragraphs: [{
        text: "L'orto crea legami forti.",
        markdown: "L'orto crea **legami forti**.",
        translation: "The garden creates strong bonds.",
        sentences: [{ text: "L'orto crea legami forti.", translation: "The garden creates strong bonds.", index: 0 }],
        index: 0,
      }],
      orientation: { targetLanguage: "Leggi il testo.", english: "Read the text." },
      coachPrompt: "Discuss the reading.",
      scenario: {
        topic: "A garden",
        domainId: "gardens",
        isExploration: false,
        angle: "community",
        take: "Gardens connect people",
        tone: "curious",
        targetWordCount: 80,
        targetLevel: 3,
        entropyNonce: "missing-coach-test",
      },
    })).resolves.toMatchObject({ status: "ready", title: "Una lettura completa" });
    await expect(t.run(async (ctx) => ctx.db.get(readingLabSessionId))).resolves.toMatchObject({
      status: "ready",
      title: "Una lettura completa",
    });
  });

  it("rejects comprehension reflection before completion", async () => {
    const { asUser, t, readingLabSessionId } = await readyReadingFixture();
    await t.run(async (ctx) => ctx.db.patch(readingLabSessionId, { consumedAt: undefined }));

    await expect(asUser.mutation(api.domains.reading.lab_interface.recordComprehension, {
      id: readingLabSessionId,
      estimate: "partial",
    })).rejects.toThrow("Finish the reading");
  });
});
