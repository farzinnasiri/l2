import { afterEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import * as aiService from "../../platform/ai/service";
import { createTestAccount, seedTestAccount } from "../../platform/testing/account.fixture";
import * as recall from "./recall/retrieval";
import { currentWork, failStalledRuns, finishRun, L2_RUN_RETENTION_MS, L2_RUN_STALE_MS, startRun, turnRunId, wipeExpiredRuns } from "./runs";

afterEach(() => vi.restoreAllMocks());

async function fixture() {
  const primary = await createTestAccount({
    subject: "coach-session", role: "admin", proficiency: 3, accessMode: "unrestricted",
    profilePatch: { desiredLanguageSelf: { contexts: ["work"], qualities: ["curious"] }, persona: 2 },
  });
  const secondary = await seedTestAccount(primary.t, { subject: "other-coach-session", seedEntitlement: false });
  const ids = await primary.t.run(async (ctx) => {
    const now = Date.now();
    const base = { language: "it" as const, favorite: false, status: 0 as const, reviewCount: 0, lastReviewedAt: null };
    const termIds = await Promise.all([0, 1, 2].map((i) => ctx.db.insert("terms", {
      ...base, learningProfileId: primary.learningProfileId, term: `term-${i}`, termLower: `term-${i}`,
      meanings: [{ translation: `meaning-${i}`, examples: [] }], createdAt: now + i, updatedAt: now + i,
    })));
    const foreignTermId = await ctx.db.insert("terms", {
      ...base, learningProfileId: secondary.learningProfileId, term: "foreign", termLower: "foreign",
      meanings: [{ translation: "foreign", examples: [] }], createdAt: now, updatedAt: now,
    });
    const readingId = await ctx.db.insert("digestItems", {
      learningProfileId: primary.learningProfileId, title: "Una lettura", topic: "topic", origin: "daily",
      paragraphs: [{ text: "Questa frase contiene parole importanti.", translation: "", sentences: [{ text: "Questa frase contiene parole importanti.", translation: "", index: 0 }], index: 0 }],
      wordCount: 5, estimatedReadTime: 60, status: "unread", readProgress: 0, currentSentenceIndex: 0,
      isBookmarked: false, isDeleted: false, generatedForDate: "2026-07-14", lastReadAt: null, completedAt: null, createdAt: now,
    });
    return { termIds, foreignTermId, readingId };
  });
  return { t: primary.t, learner: primary.learner, other: secondary.learner, learningProfileId: primary.learningProfileId, ...ids };
}

describe("coach sessions", () => {
  it.each(["provider error", "provider timeout", "context preparation error"])("releases a failed Main Chat turn after %s and lets the same turn retry", async (failure) => {
    const { t, learner, learningProfileId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const error = failure === "provider timeout" ? new DOMException("Conversation timed out", "AbortError") : new Error(failure);
    const prepare = vi.spyOn(recall, "retrieveConversationRecall").mockResolvedValue({
      excerpts: [], diagnostics: { status: "skipped", retrieval: "none", lexicalCandidates: 0, vectorCandidates: 0, excerptCount: 0, characters: 0, embeddingFailed: false },
    });
    const reply = vi.spyOn(aiService, "conversationToolOutput").mockResolvedValue({
      move: { kind: "react", note: "Answer" }, bubbles: ["Ciao!"], expression: null, suggestions: null,
    });
    if (failure === "context preparation error") prepare.mockRejectedValueOnce(error);
    else reply.mockRejectedValueOnce(error);
    const args = { coachSessionId: session.id, clientTurnId: "retryable-turn", expectedTurnCount: 0, content: "Ciao" };

    await expect(learner.action(api.domains.coaching.actions_interface.sendTurn, args)).rejects.toThrow(error.message);
    expect(await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId: session.id })).toEqual([]);
    const claims = () => t.run((ctx) => ctx.db.query("coachAccessClaims").collect());
    expect(await claims()).toMatchObject([{ status: "released" }]);
    expect(await t.run((ctx) => ctx.db.get(session.generalConversationId!))).toMatchObject({ turnCount: 0 });

    await expect(learner.action(api.domains.coaching.actions_interface.sendTurn, args)).resolves.toMatchObject({ turnCount: 1, assistantMessage: { content: "Ciao!" } });
    await expect(learner.action(api.domains.coaching.actions_interface.sendTurn, args)).resolves.toMatchObject({ turnCount: 1 });
    expect(await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId: session.id })).toHaveLength(2);
    expect(await claims()).toMatchObject([{ status: "consumed" }]);
    expect(reply).toHaveBeenCalledTimes(failure === "context preparation error" ? 1 : 2);
  });

  it("continues a shared Reading Lab conversation, rejects unlinked sessions, and removes from history", async () => {
    const { t, learner, learningProfileId } = await fixture();
    const general = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    await learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: general.id, clientTurnId: "t1", expectedTurnCount: 0, learnerContent: "Prima", coachContent: "Risposta",
    });
    const brokenId = await t.run((ctx) => ctx.db.insert("coachSessions", {
      learningProfileId, mode: "reading_lab", historyVisible: true, turnCount: 0, createdAt: Date.now(), updatedAt: Date.now(),
    }));
    await expect(learner.query(internal.domains.coaching.interface.getGeneralConversationId, { coachSessionId: brokenId }))
      .rejects.toThrow("General conversation not found");

    const lab = await learner.mutation(internal.domains.reading.lab_interface.createPending, {
      generalConversationId: general.generalConversationId!, clientRequestId: "rl-1",
      request: { format: "article", topic: "La citta", topicSource: "custom", length: "short", difficulty: "adaptive", language: "Italian" },
    });
    expect(lab.session?.coachSessionId).toBe(general.id);
    const history = () => learner.query(api.domains.coaching.interface.listHistory, { learningProfileId, paginationOpts: { numItems: 10, cursor: null } });
    expect((await history()).page).toMatchObject([{ readingLabSession: { _id: lab.session!._id, topic: "La citta", status: "queued" } }]);
    await expect(learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: general.id, clientTurnId: "t2", expectedTurnCount: 1, learnerContent: "Seconda", coachContent: "Risposta 2",
    })).resolves.toMatchObject({ turnCount: 2 });
    await learner.mutation(internal.domains.reading.lab_interface.complete, {
      id: lab.session!._id, title: "Una lettura", topic: "La citta", hook: "Hook",
      paragraphs: [{ text: "La citta cambia.", markdown: "La citta cambia.", translation: "Changes.", sentences: [{ text: "La citta cambia.", translation: "Changes.", index: 0 }], index: 0 }],
      orientation: { targetLanguage: "Leggi.", english: "Read." },
      scenario: { topic: "La citta", domainId: "cities", isExploration: false, angle: "change", take: "Evolve", tone: "curious", targetWordCount: 80, targetLevel: 3, entropyNonce: "test" },
    });
    expect((await history()).page).toMatchObject([{ coachSession: { id: general.id, turnCount: 2 }, readingLabSession: { _id: lab.session!._id } }]);
    await learner.mutation(api.domains.coaching.interface.removeFromHistory, { coachSessionId: general.id });
    expect((await history()).page).toHaveLength(0);
  });

  it("enforces focus ownership, reports reading source loss without leaking passages, and leaves review state intact", async () => {
    const { t, learner, learningProfileId, termIds, foreignTermId, readingId } = await fixture();
    const coaching = api.domains.coaching.interface;
    const focused = await learner.mutation(coaching.createFocusedGeneral, {
      learningProfileId, focus: { kind: "terms", source: "term_card", termIds: termIds.slice(0, 2) },
    });
    await expect(learner.query(coaching.getConversationFocus, { coachSessionId: focused.id }))
      .resolves.toMatchObject({ kind: "terms", available: true, missingCount: 0 });
    for (const bad of [[], [termIds[0], termIds[0]], [foreignTermId]]) {
      await expect(learner.mutation(coaching.createFocusedGeneral, {
        learningProfileId, focus: { kind: "terms", source: "composer", termIds: bad },
      })).rejects.toThrow();
    }

    await learner.mutation(coaching.setConversationFocus, {
      coachSessionId: focused.id,
      focus: { kind: "reading", source: "reading_selection", readingId, selectedText: "parole importanti", contextSentence: "Questa frase contiene parole importanti." },
    });
    const preview = await learner.query(coaching.getConversationFocus, { coachSessionId: focused.id });
    expect(preview).toMatchObject({ kind: "reading", hasPassage: true, available: true });
    expect(preview).not.toHaveProperty("selectedText");
    await t.run((ctx) => ctx.db.patch(readingId, { isDeleted: true }));
    await expect(learner.query(coaching.getConversationFocus, { coachSessionId: focused.id })).resolves.toMatchObject({ available: false });
    expect(await learner.mutation(coaching.removeConversationFocus, { coachSessionId: focused.id })).toMatchObject({ status: "removed" });
    expect((await learner.query(api.domains.vocabulary.interface.get, { id: termIds[0], learningProfileId }))?.reviewCount).toBe(0);
  });

  it("records idempotent turns beyond thirty lifetime turns and completes the session", async () => {
    const { t, learner, learningProfileId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const args = { coachSessionId: session.id, clientTurnId: "stable-turn", expectedTurnCount: 0, learnerContent: "Ciao", coachContent: "Ciao!" };
    const first = await learner.mutation(internal.domains.coaching.interface.appendTurn, args);
    expect((await learner.mutation(internal.domains.coaching.interface.appendTurn, args)).userMessage._id).toBe(first.userMessage._id);
    expect(await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId: session.id })).toHaveLength(2);

    await t.run(async (ctx) => {
      await ctx.db.patch(session.generalConversationId!, { turnCount: 30 });
      await ctx.db.patch(session.id, { turnCount: 30 });
    });
    await expect(learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: session.id, clientTurnId: "turn-31", expectedTurnCount: 30, learnerContent: "Continuiamo", coachContent: "Certo!",
    })).resolves.toMatchObject({ turnCount: 31 });
    await learner.mutation(api.domains.coaching.interface.complete, { coachSessionId: session.id });
    await expect(learner.query(api.domains.coaching.interface.get, { coachSessionId: session.id, learningProfileId }))
      .resolves.toMatchObject({ status: "completed", turnCount: 31, historyVisible: true });
  });

  it("stores one idempotent recall chunk, excludes mismatched/focused/surface candidates, and rejects surface sources", async () => {
    const { t, learner, learningProfileId, termIds } = await fixture();
    const recallApi = internal.domains.coaching.recall.interface;
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const turn = await learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: session.id, clientTurnId: "recall-src", expectedTurnCount: 0,
      learnerContent: "I am currently in Prague.", coachContent: "How is Prague?", indexForRecall: true,
    });
    const sourceArgs = {
      sourceConversationId: session.generalConversationId!,
      sourceUserMessageId: turn.userMessage._id,
      sourceAssistantMessageId: turn.assistantMessage!._id,
    };
    await expect(learner.query(recallApi.loadSource, { ...sourceArgs, embeddingVersion: 1 }))
      .resolves.toMatchObject({ kind: "ready", learningProfileId, text: "I am currently in Prague." });

    const embedding = Array.from({ length: 1536 }, () => 0);
    await learner.mutation(recallApi.storeChunk, { ...sourceArgs, embedding, embeddingVersion: 1 });
    await learner.mutation(recallApi.storeChunk, { ...sourceArgs, embedding, embeddingVersion: 1 });
    const chunks = await t.run((ctx) => ctx.db.query("conversationRecallChunks").take(2));
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({ learningProfileId, embeddingVersion: 1, vectorPartition: `${learningProfileId}:v1` });

    const current = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const load = (overrides: Partial<{ currentConversationId: typeof current.generalConversationId; embeddingVersion: number; oldestSourceCreatedAt: number }> = {}) =>
      learner.query(recallApi.loadCandidates, {
        currentConversationId: current.generalConversationId!, expectedLearningProfileId: learningProfileId,
        searchText: "", vectorIds: [chunks[0]._id], embeddingVersion: 1, oldestSourceCreatedAt: 0, ...overrides,
      });
    expect((await load()).vector).toHaveLength(1);
    await expect(load({ embeddingVersion: 2 })).resolves.toEqual({ lexical: [], vector: [] });
    await expect(load({ oldestSourceCreatedAt: chunks[0].sourceCreatedAt + 1 })).resolves.toEqual({ lexical: [], vector: [] });

    await learner.mutation(api.domains.coaching.interface.setConversationFocus, {
      coachSessionId: current.id, focus: { kind: "terms", source: "composer", termIds: [termIds[0]] },
    });
    await expect(load()).resolves.toEqual({ lexical: [], vector: [] });

    const surface = await learner.mutation(api.domains.coaching.interface.createSurfaceGeneral, { learningProfileId });
    await expect(load({ currentConversationId: surface.generalConversationId! })).resolves.toEqual({ lexical: [], vector: [] });
    const surfaceTurn = await learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: surface.id, clientTurnId: "surface-src", expectedTurnCount: 0, learnerContent: "Surface", coachContent: "Reply",
    });
    await expect(learner.query(recallApi.loadSource, {
      sourceConversationId: surface.generalConversationId!, sourceUserMessageId: surfaceTurn.userMessage._id,
      sourceAssistantMessageId: surfaceTurn.assistantMessage!._id, embeddingVersion: 1,
    })).resolves.toEqual({ kind: "ineligible" });
  });

  it("isolates coach sessions and planning context across learners and rejects surface homeContext", async () => {
    const { learner, other, learningProfileId, termIds } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const home = internal.domains.coaching.surface_turn_prep_interface.homeContext;
    expect((await learner.query(home, { coachSessionId: session.id })).facts.some((f) => f.startsWith("Language Battery:"))).toBe(true);
    await expect(other.query(home, { coachSessionId: session.id })).rejects.toThrow("Coach session not found");
    const surface = await learner.mutation(api.domains.coaching.interface.createSurfaceGeneral, { learningProfileId });
    await expect(learner.query(home, { coachSessionId: surface.id })).rejects.toThrow("ordinary General Conversation");
    await expect(other.query(api.domains.coaching.interface.get, { coachSessionId: session.id, learningProfileId })).resolves.toBeNull();
    await expect(other.mutation(api.domains.coaching.interface.setConversationFocus, {
      coachSessionId: session.id, focus: { kind: "terms", source: "composer", termIds: [termIds[0]] },
    })).rejects.toThrow("Coach session not found");
  });

  it("keeps one L2 run per turn, fails stalled runs, and wipes runs past retention", async () => {
    const { t, learner, learningProfileId } = await fixture();
    const generalConversationId = (await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId })).generalConversationId!;
    const now = Date.parse("2026-12-08T12:00:00Z");
    const runId = turnRunId(generalConversationId, "turn-1");
    const trigger = { kind: "learner_message" as const, generalConversationId, clientTurnId: "turn-1" };

    await t.run(async (ctx) => {
      await startRun(ctx, { learningProfileId, runId, trigger, activity: "replying", now });
      await startRun(ctx, { learningProfileId, runId, trigger, activity: "replying", now: now + 5 });
      expect(await ctx.db.query("l2Runs").collect()).toHaveLength(1);
      expect(await currentWork(ctx, learningProfileId)).toEqual({ activity: "replying", line: "L2 is thinking", since: now, clientTurnId: "turn-1" });
      await finishRun(ctx, { runId, status: "done", decision: { move: "reply", bubbles: 1 }, now: now + 900 });
      expect(await currentWork(ctx, learningProfileId)).toBeNull();

      await startRun(ctx, {
        learningProfileId, runId: turnRunId(generalConversationId, "lost"), activity: "replying", now,
        trigger: { kind: "learner_message", generalConversationId, clientTurnId: "lost" },
      });
      expect(await failStalledRuns(ctx, now + L2_RUN_STALE_MS - 1)).toBe(0);
      expect(await failStalledRuns(ctx, now + L2_RUN_STALE_MS + 1)).toBe(1);
      expect(await currentWork(ctx, learningProfileId)).toBeNull();
      expect(await wipeExpiredRuns(ctx, now + L2_RUN_RETENTION_MS + 1)).toBe(2);
      expect(await ctx.db.query("l2Runs").collect()).toHaveLength(0);
    });
  });
});
