import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";
import {
  resolveReadingLabCoachContext,
  resolveReadingLabListCoachContext,
} from "./coach_context";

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
  it("provides verified Reading Lab list and text context to the omnipresent coach", async () => {
    const { t, learningProfileId, readingLabSessionId } = await readyReadingFixture();

    const result = await t.run(async (ctx) => {
      const profile = await ctx.db.get(learningProfileId);
      if (!profile) throw new Error("Missing test profile");
      const list = await resolveReadingLabListCoachContext(ctx, profile, {
        kind: "reading_lab_list",
        readingLabSessionIds: [readingLabSessionId],
      });
      const reading = await resolveReadingLabCoachContext(ctx, profile, {
        kind: "reading_lab",
        readingLabSessionId,
        selectedText: "legami forti",
        contextSentence: "L'orto crea legami forti.",
      });
      return { list, reading };
    });

    expect(result.list).toMatchObject({
      kind: "reading_lab_list",
      facts: [expect.stringContaining("Un orto")],
    });
    expect(result.reading).toMatchObject({
      kind: "reading_lab",
      label: "Un orto",
      facts: expect.arrayContaining([expect.stringContaining("legami forti")]),
      material: expect.arrayContaining([
        expect.objectContaining({ label: "Reading Lab text", text: "L'orto crea legami forti." }),
      ]),
    });
  });

  it("lists ready historical readings newest first and excludes unfinished work", async () => {
    const { asUser, t, learningProfileId } = await readyReadingFixture();
    await t.run(async (ctx) => {
      const sessionId = await ctx.db.insert("chatSessions", {
        learningProfileId,
        turnCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      const request = {
        format: "essay" as const,
        topic: "History",
        topicSource: "custom" as const,
        length: "short" as const,
        difficulty: "adaptive" as const,
        language: "Italian",
      };
      await ctx.db.insert("readingLabPieces", {
        learningProfileId,
        sessionId,
        status: "ready",
        request,
        title: "An older reading",
        paragraphs: [{
          text: "Una lettura storica.",
          markdown: "Una lettura storica.",
          translation: "A historical reading.",
          sentences: [{
            text: "Una lettura storica.",
            translation: "A historical reading.",
            index: 0,
          }],
          index: 0,
        }],
        createdAt: 1,
        updatedAt: 1,
        completedAt: 1,
      });
      await ctx.db.insert("readingLabPieces", {
        learningProfileId,
        sessionId,
        status: "drafting",
        request,
        createdAt: 2,
        updatedAt: 2,
        completedAt: null,
      });
    });

    const result = await asUser.query(api.domains.reading.lab_interface.listReadySessions, {
      learningProfileId,
      paginationOpts: { cursor: null, numItems: 20 },
    });

    expect(result.page.map((reading) => reading.title)).toEqual(["Un orto", "An older reading"]);
  });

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

  it("validates visible sentence selections when the legacy paragraph aggregate is stale", async () => {
    const { asUser, t, learningProfileId, readingLabSessionId } = await readyReadingFixture();
    await t.run(async (ctx) => ctx.db.patch(readingLabSessionId, {
      paragraphs: [{
        text: "Legacy aggregate text.",
        markdown: "Legacy aggregate text.",
        translation: "Legacy aggregate text.",
        sentences: [{
          text: "L'orto crea legami forti.",
          translation: "The garden creates strong bonds.",
          index: 0,
        }],
        index: 0,
      }],
    }));

    await expect(asUser.query(internal.domains.reading.gloss_interface.getContext, {
      readingLabSessionId,
      selectedText: "legami forti",
      contextSentence: "L'orto crea legami forti.",
    })).resolves.toBeTruthy();

    await expect(t.run(async (ctx) => {
      const profile = await ctx.db.get(learningProfileId);
      if (!profile) throw new Error("Missing test profile");
      return await resolveReadingLabCoachContext(ctx, profile, {
        kind: "reading_lab",
        readingLabSessionId,
        selectedText: "legami forti",
        contextSentence: "L'orto crea legami forti.",
      });
    })).resolves.toMatchObject({
      kind: "reading_lab",
      label: "Un orto",
      material: expect.arrayContaining([
        expect.objectContaining({
          label: "Reading Lab text",
          text: "L'orto crea legami forti.",
        }),
      ]),
    });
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
        examples: [{
          text: "L'orto crea legami forti.",
          translation: "The garden creates strong bonds.",
        }],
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
