import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import { createTestAccount } from "../../platform/testing/account.fixture";
import { installDeterministicTestClock, TEST_LOCAL_DATE } from "../../platform/testing/test_clock.fixture";
import { assertImportPreserved } from "./import_policy";

installDeterministicTestClock();


async function readingFixture() {
  const acc = await createTestAccount({ subject: "reading-learner", proficiency: 3, seedEntitlement: false });
  const ids = await acc.t.run(async (ctx) => {
    const now = Date.now();
    const digestItemId = await ctx.db.insert("digestItems", {
      learningProfileId: acc.learningProfileId, title: "Existing 0", topic: "Topic 0",
      paragraphs: [{ text: "Una frase.", translation: "A sentence.", sentences: [{ text: "Una frase.", translation: "A sentence.", index: 0 }], index: 0 }],
      wordCount: 2, estimatedReadTime: 60, status: "unread", readProgress: 0, currentSentenceIndex: 0,
      isBookmarked: false, isDeleted: false, generatedForDate: "2026-07-10", lastReadAt: null, completedAt: null, createdAt: now,
    });
    const sessionId = await ctx.db.insert("chatSessions", {
      learningProfileId: acc.learningProfileId, turnCount: 0, createdAt: now, updatedAt: now,
    });
    const readingLabSessionId = await ctx.db.insert("readingLabPieces", {
      learningProfileId: acc.learningProfileId, sessionId, status: "ready",
      request: { format: "article", topic: "A garden", topicSource: "custom", length: "short", difficulty: "adaptive", language: "Italian" },
      title: "Un orto", topic: "A garden",
      paragraphs: [{
        text: "L'orto crea legami forti.", markdown: "L'orto crea **legami forti**.", translation: "The garden creates strong bonds.",
        sentences: [{ text: "L'orto crea legami forti.", translation: "The garden creates strong bonds.", index: 0 }], index: 0,
      }],
      createdAt: now, updatedAt: now, completedAt: now, consumedAt: now,
    });
    return { digestItemId, sessionId, readingLabSessionId };
  });
  return { ...acc, ...ids };
}

describe("reading and Reading Lab", () => {
  it("allows light editing but rejects imports that discard most of the source", () => {
    const source = "Il treno arriva domani mattina alle otto circa.";
    const prepare = (text: string) => assertImportPreserved(source, {
      title: "Treno", topic: "Viaggio",
      paragraphs: [{ text, index: 0, translation: "", sentences: [] }],
    });
    expect(() => prepare("Il treno arriva domani mattina alle otto.")).not.toThrow();
    expect(() => prepare("Il treno arriva.")).toThrow();
  });

  it("enforces owner-only title edits and reconciles planned reading completion idempotently", async () => {
    const { t, learner, learningProfileId, digestItemId } = await readingFixture();
    await learner.mutation(api.domains.reading.interface.updateTitle, { id: digestItemId, title: "  My Egyptian reading  " });
    await expect(t.withIdentity({ tokenIdentifier: "test|other" }).mutation(api.domains.reading.interface.updateTitle, {
      id: digestItemId, title: "Not mine",
    })).rejects.toThrow();
    expect(await t.run((ctx) => ctx.db.get(digestItemId))).toMatchObject({ learningProfileId, title: "My Egyptian reading" });

    const activityId = await t.run(async (ctx) => {
      const now = Date.now();
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId, language: "it", localDate: TEST_LOCAL_DATE, timeZone: "UTC", status: "active",
        policyVersion: "learning_plan_v1", cycle: 0, swapUsed: false, supplementalAdded: false, createdAt: now, updatedAt: now,
      });
      return await ctx.db.insert("masteryMissions", {
        planId, learningProfileId, language: "it", ordinal: 0, cycle: 0, activityId: "digest_unread",
        family: "input", title: "Read the assigned reading", detail: "Finish the selected reading",
        reasonCode: "test", status: "pending", launch: { kind: "digest", digestItemId },
        availability: "anytime", selectionScore: 1, createdAt: now, updatedAt: now,
      });
    });

    await learner.mutation(api.domains.reading.interface.updateProgress, { id: digestItemId, progress: 100, currentSentenceIndex: 0 });
    expect((await t.run((ctx) => ctx.db.get(activityId)))?.status).toBe("completed");
    await t.run((ctx) => ctx.db.patch(digestItemId, { lastReadAt: 123 }));
    await learner.mutation(api.domains.reading.interface.updateProgress, { id: digestItemId, progress: 100, currentSentenceIndex: 0 });

    const state = await t.run(async (ctx) => ({
      item: await ctx.db.get(digestItemId),
      activity: await ctx.db.get(activityId),
      evidence: await ctx.db.query("activityEvidence").collect(),
      preferences: await ctx.db.query("learningActivityPreferences").collect(),
    }));
    expect(state.item?.lastReadAt).toBe(123);
    await learner.mutation(api.domains.reading.interface.updateProgress, {
      id: digestItemId, progress: 40, currentSentenceIndex: 0,
    });
    expect(await t.run((ctx) => ctx.db.get(digestItemId))).toMatchObject({
      status: "complete", readProgress: 100, completedAt: state.item?.completedAt,
    });
    expect(state.activity?.status).toBe("completed");
    expect(state.evidence).toMatchObject([{ launchKind: "reading", sourceKind: "reading", planActivityId: activityId }]);
    expect(state.preferences).toMatchObject([{ activityKey: "input:reading", completed: 1 }]);
  });

  it("lists ready Reading Lab pieces newest first excluding drafts and links them in Coach history", async () => {
    const { t, learner, learningProfileId, sessionId, readingLabSessionId } = await readingFixture();
    const coachSessionId = await t.run(async (ctx) => {
      const request = { format: "essay" as const, topic: "History", topicSource: "custom" as const, length: "short" as const, difficulty: "adaptive" as const, language: "Italian" };
      await ctx.db.insert("readingLabPieces", {
        learningProfileId, sessionId, status: "ready", request, title: "An older reading",
        paragraphs: [{ text: "Una lettura storica.", markdown: "Una lettura storica.", translation: "A historical reading.", sentences: [{ text: "Una lettura storica.", translation: "A historical reading.", index: 0 }], index: 0 }],
        createdAt: 1, updatedAt: 1, completedAt: 1,
      });
      await ctx.db.insert("readingLabPieces", {
        learningProfileId, sessionId, status: "drafting", request, createdAt: 2, updatedAt: 2, completedAt: null,
      });
      return await ctx.db.insert("coachSessions", {
        learningProfileId, mode: "general", origin: "chat", historyVisible: true,
        generalConversationId: sessionId, turnCount: 0, createdAt: Date.now(), updatedAt: Date.now(),
      });
    });

    const ready = await learner.query(api.domains.reading.lab_interface.listReadySessions, {
      learningProfileId, paginationOpts: { cursor: null, numItems: 20 },
    });
    expect(ready.page.map((r) => r.title)).toEqual(["Un orto", "An older reading"]);
    expect(await learner.query(api.domains.coaching.interface.get, { learningProfileId, coachSessionId }))
      .toMatchObject({ readingLabSessionId });
    const history = await learner.query(api.domains.coaching.interface.listHistory, {
      learningProfileId, paginationOpts: { numItems: 10, cursor: null },
    });
    expect(history.page.find((item) => item?.coachSession.id === coachSessionId))
      .toMatchObject({ coachSession: { readingLabSessionId }, readingLabSession: { _id: readingLabSessionId } });
  });

  it("transitions Reading Lab through startReading and gates idempotent comprehension reflection on completion", async () => {
    const { t, learner, readingLabSessionId } = await readingFixture();
    await t.run((ctx) => ctx.db.patch(readingLabSessionId, { consumedAt: undefined }));
    await expect(learner.mutation(api.domains.reading.lab_interface.recordComprehension, {
      id: readingLabSessionId, estimate: "partial",
    })).rejects.toThrow("Finish the reading");

    expect(await learner.mutation(api.domains.reading.lab_interface.startReading, { id: readingLabSessionId })).toMatchObject({ started: true });
    expect((await t.run((ctx) => ctx.db.get(readingLabSessionId)))?.startedReadingAt).toEqual(expect.any(Number));

    await t.run((ctx) => ctx.db.patch(readingLabSessionId, { consumedAt: Date.now() }));
    const first = await learner.mutation(api.domains.reading.lab_interface.recordComprehension, { id: readingLabSessionId, estimate: "few_gaps" });
    const recordedAt = (await t.run((ctx) => ctx.db.get(readingLabSessionId)))?.comprehensionRecordedAt;
    const repeated = await learner.mutation(api.domains.reading.lab_interface.recordComprehension, { id: readingLabSessionId, estimate: "few_gaps" });
    expect(first).toMatchObject({ recommendedAction: "continue", recorded: true });
    expect(repeated).toMatchObject({ recommendedAction: "continue", recorded: false });
    expect(await t.run((ctx) => ctx.db.get(readingLabSessionId))).toMatchObject({
      comprehensionEstimate: "few_gaps", comprehensionRecordedAt: recordedAt,
    });
  });

  it("enforces source-language Quick Gloss selections and filters archived saved terms", async () => {
    const { t, learner, learningProfileId, readingLabSessionId } = await readingFixture();
    await expect(learner.query(internal.domains.reading.gloss_interface.getContext, {
      readingLabSessionId, selectedText: "legami forti", contextSentence: "L'orto crea legami forti.",
    })).resolves.toBeTruthy();
    for (const [selectedText, contextSentence] of [
      ["strong bonds", "The garden creates strong bonds."],
      ["testo inventato", "Questo e testo inventato."],
    ]) {
      await expect(learner.query(internal.domains.reading.gloss_interface.getContext, {
        readingLabSessionId, selectedText, contextSentence,
      })).rejects.toThrow("Select text from the original reading");
    }

    await t.run((ctx) => ctx.db.insert("readingLabGlosses", {
      readingLabSessionId, learningProfileId, selectionKey: "legami forti\nL'orto crea legami forti.",
      selectedText: "legami forti", contextSentence: "L'orto crea legami forti.", term: "legami forti",
      translation: "strong bonds", grammaticalContext: "noun phrase", contextTranslation: "The garden creates strong bonds.", createdAt: Date.now(),
    }));
    const saved = await learner.mutation(api.domains.reading.gloss_interface.saveTerm, {
      readingLabSessionId, selectedText: "legami forti", contextSentence: "L'orto crea legami forti.", term: "legami forti",
      meaning: { translation: "strong bonds", examples: [{ text: "L'orto crea legami forti.", translation: "The garden creates strong bonds." }] },
    });
    expect(await learner.query(api.domains.reading.gloss_interface.listSavedTermIds, { readingLabSessionId })).toEqual([saved.id]);
    await t.run((ctx) => ctx.db.patch(saved.id, { isArchived: true }));
    expect(await learner.query(api.domains.reading.gloss_interface.listSavedTermIds, { readingLabSessionId })).toEqual([]);
  });
});
