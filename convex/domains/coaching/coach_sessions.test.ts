import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";
import { SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";
import * as aiService from "../../platform/ai/service";
import * as recall from "./recall/retrieval";

const modules = import.meta.glob("/convex/**/*.*s");

afterEach(() => vi.restoreAllMocks());

async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: "test|coach-session",
      clerkUserId: "coach-session",
      displayName: "Farzin Test",
      role: "admin",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 3,
      desiredLanguageSelf: { contexts: ["work"], qualities: ["curious"] },
      persona: 2,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });
    const policyDefinitionId = await ctx.db.insert("coachPolicyDefinitions", {
      policyKey: "base",
      version: 1,
      status: "active",
      settings: SAFE_COACH_POLICY,
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachPolicyHeads", {
      policyKey: "base",
      activeDefinitionId: policyDefinitionId,
      version: 1,
      updatedAt: now,
    });
    const planDefinitionId = await ctx.db.insert("accessPlanDefinitions", {
      planKey: "base",
      version: 1,
      status: "active",
      coachPolicyKey: "base",
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("accessPlanHeads", {
      planKey: "base",
      activeDefinitionId: planDefinitionId,
      version: 1,
      updatedAt: now,
    });
    await ctx.db.insert("userPlanAssignments", {
      userId,
      planKey: "base",
      source: "default",
      assignedAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachEntitlements", {
      userId,
      planKey: "base",
      planDefinitionId,
      planVersion: 1,
      policyKey: "base",
      source: "default",
      sourceDefinitionId: policyDefinitionId,
      sourceVersion: 1,
      effectivePolicy: SAFE_COACH_POLICY,
      accessMode: "unrestricted",
      cacheUpdatedAt: now,
      updatedAt: now,
    });
    const otherUserId = await ctx.db.insert("users", {
      tokenIdentifier: "test|other-coach-session",
      clerkUserId: "other-coach-session",
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    const otherLearningProfileId = await ctx.db.insert("learningProfiles", {
      userId: otherUserId,
      language: "it",
      setupStatus: "completed",
      createdAt: now,
      updatedAt: now,
    });
    const termIds = await Promise.all([0, 1, 2].map((index) => ctx.db.insert("terms", {
      learningProfileId,
      language: "it",
      term: `term-${index}`,
      termLower: `term-${index}`,
      meanings: [{ translation: `meaning-${index}`, examples: [] }],
      favorite: false,
      status: 0,
      reviewCount: 0,
      lastReviewedAt: null,
      createdAt: now + index,
      updatedAt: now + index,
    })));
    const foreignTermId = await ctx.db.insert("terms", {
      learningProfileId: otherLearningProfileId,
      language: "it",
      term: "foreign",
      termLower: "foreign",
      meanings: [{ translation: "foreign", examples: [] }],
      favorite: false,
      status: 0,
      reviewCount: 0,
      lastReviewedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    const readingId = await ctx.db.insert("digestItems", {
      learningProfileId,
      title: "Una lettura",
      topic: "topic",
      paragraphs: [{
        text: "Questa frase contiene parole importanti.",
        translation: "",
        sentences: [{ text: "Questa frase contiene parole importanti.", translation: "", index: 0 }],
        index: 0,
      }],
      origin: "daily",
      wordCount: 5,
      estimatedReadTime: 60,
      status: "unread",
      readProgress: 0,
      currentSentenceIndex: 0,
      isBookmarked: false,
      isDeleted: false,
      generatedForDate: "2026-07-14",
      lastReadAt: null,
      completedAt: null,
      createdAt: now,
    });
    return { learningProfileId, termIds, foreignTermId, readingId };
  });
  return {
    t,
    learner: t.withIdentity({ tokenIdentifier: "test|coach-session" }),
    other: t.withIdentity({ tokenIdentifier: "test|other-coach-session" }),
    ...ids,
  };
}

describe("coach sessions", () => {
  it.each(["provider error", "provider timeout", "context preparation error"])("releases a failed Main Chat turn after %s and lets the same turn retry", async (failure) => {
    const { t, learner, learningProfileId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const error = failure === "provider timeout"
      ? new DOMException("Conversation timed out", "AbortError")
      : new Error(failure);
    const prepare = vi.spyOn(recall, "retrieveConversationRecall").mockResolvedValue({
      excerpts: [],
      diagnostics: { status: "skipped", retrieval: "none", lexicalCandidates: 0, vectorCandidates: 0, excerptCount: 0, characters: 0, embeddingFailed: false },
    });
    const reply = vi.spyOn(aiService, "conversationToolOutput").mockResolvedValue({
      move: { kind: "react", note: "Answer the greeting" }, bubbles: ["Ciao!"],
      expression: null, suggestions: null,
    });
    if (failure === "context preparation error") prepare.mockRejectedValueOnce(error);
    else reply.mockRejectedValueOnce(error);
    const args = { coachSessionId: session.id, clientTurnId: "retryable-turn", expectedTurnCount: 0, content: "Ciao" };

    await expect(learner.action(api.domains.coaching.actions_interface.sendTurn, args)).rejects.toThrow(error.message);
    expect(await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId: session.id })).toEqual([]);
    const claims = () => t.run((ctx) => ctx.db.query("coachAccessClaims").collect());
    expect(await claims()).toMatchObject([{ status: "released" }]);
    expect(await t.run((ctx) => ctx.db.get(session.generalConversationId!))).toMatchObject({ turnCount: 0 });

    await expect(learner.action(api.domains.coaching.actions_interface.sendTurn, args)).resolves.toMatchObject({
      turnCount: 1, assistantMessage: { content: "Ciao!" },
    });
    // An ambiguous client retry also returns the already persisted pair.
    await expect(learner.action(api.domains.coaching.actions_interface.sendTurn, args)).resolves.toMatchObject({ turnCount: 1 });
    expect(await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId: session.id })).toHaveLength(2);
    expect(await claims()).toMatchObject([{ status: "consumed" }]);
    expect(reply).toHaveBeenCalledTimes(failure === "context preparation error" ? 1 : 2);
  });

  it("admits invitations for the saved proficiency without borrowing another level's templates", async () => {
    const { t, learner, learningProfileId } = await fixture();
    await t.run((ctx) => ctx.db.patch(learningProfileId, { proficiency: 0 }));
    await expect(learner.mutation(api.domains.coaching.interface.createProactiveGeneral, {
      learningProfileId, templateId: "it-anytime-there",
    })).rejects.toThrow("Proactive invitation is unavailable");
    await expect(learner.mutation(api.domains.coaching.interface.createProactiveGeneral, {
      learningProfileId, templateId: "it-anytime-zero",
    })).resolves.toMatchObject({ generalConversationId: expect.any(String) });
    await t.run((ctx) => ctx.db.patch(learningProfileId, { proficiency: 1 }));
    await expect(learner.mutation(api.domains.coaching.interface.createProactiveGeneral, {
      learningProfileId, templateId: "it-anytime-zero",
    })).rejects.toThrow("Proactive invitation is unavailable");
  });

  it("resolves today's planning context for an owned chat without changing its origin", async () => {
    const { learner, other, learningProfileId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const args = { coachSessionId: session.id, localDate: new Date().toISOString().slice(0, 10), timeZone: "UTC" };
    const context = await learner.query(internal.domains.coaching.surface_turn_prep_interface.homeContext, args);
    expect(context.kind).toBe("home");
    expect(context.facts.some(fact => fact.startsWith("Language Battery:"))).toBe(true);
    await expect(other.query(internal.domains.coaching.surface_turn_prep_interface.homeContext, args)).rejects.toThrow("Coach session not found");
    const surface = await learner.mutation(api.domains.coaching.interface.createSurfaceGeneral, { learningProfileId });
    const previousContext = await learner.query(internal.domains.coaching.surface_turn_prep_interface.prepare, {
      coachSessionId: surface.id,
      clientTurnId: "planning-context-comparison",
      surface: { kind: "home", localDate: args.localDate, timeZone: args.timeZone, now: Date.now() },
    });
    expect(context.facts).toEqual(previousContext.surfaceContext.facts);
    await expect(learner.query(internal.domains.coaching.surface_turn_prep_interface.homeContext, { ...args, coachSessionId: surface.id })).rejects.toThrow("ordinary General Conversation");
    const resolved = await learner.query(api.domains.coaching.interface.get, { coachSessionId: session.id, learningProfileId });
    expect(resolved?.origin).toBe("chat");
  });

  it("creates one top-level general session with a compatibility conversation", async () => {
    const { learner, learningProfileId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });

    expect(session).toMatchObject({ mode: "general", status: "active", turnCount: 0 });
    expect(session.generalConversationId).toBeTruthy();
    const resolved = await learner.query(api.domains.coaching.interface.get, {
      coachSessionId: session.id,
      learningProfileId,
    });
    expect(resolved?.id).toBe(session.id);
  });

  it("starts a visible General Conversation from a proactive invitation", async () => {
    const { learner, learningProfileId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createProactiveGeneral, {
      learningProfileId,
      templateId: "it-morning-name",
    });

    expect(session).toMatchObject({ mode: "general", origin: "chat", historyVisible: true });
    await expect(learner.query(api.domains.coaching.interface.listTurns, {
      coachSessionId: session.id,
    })).resolves.toMatchObject([
      { role: "assistant", content: "Ciaooo Farzin, come va stamattina?", sequence: 0 },
    ]);
  });

  it("promotes a mascot conversation into visible General Conversation history", async () => {
    const { learner, learningProfileId } = await fixture();
    const surfaceSession = await learner.mutation(api.domains.coaching.interface.createSurfaceGeneral, {
      learningProfileId,
    });

    expect(surfaceSession).toMatchObject({ origin: "surface", historyVisible: false });
    const continued = await learner.mutation(api.domains.coaching.interface.continueSurfaceGeneral, {
      coachSessionId: surfaceSession.id,
    });
    expect(continued).toMatchObject({ origin: "chat", historyVisible: true });
  });

  it("resolves the linked conversation for Reading Lab chat turns", async () => {
    const { t, learner, learningProfileId } = await fixture();
    const generalSession = await learner.mutation(
      api.domains.coaching.interface.createGeneral,
      { learningProfileId },
    );
    const generalConversationId = generalSession.generalConversationId!;
    const readingLabCoachSessionId = await t.run(async (ctx) => {
      const now = Date.now();
      return await ctx.db.insert("coachSessions", {
        learningProfileId,
        mode: "reading_lab",
        historyVisible: true,
        generalConversationId,
        turnCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    });

    await expect(learner.query(
      internal.domains.coaching.interface.getGeneralConversationId,
      { coachSessionId: readingLabCoachSessionId },
    )).resolves.toBe(generalConversationId);

    const brokenReadingLabSessionId = await t.run(async (ctx) => {
      const now = Date.now();
      return await ctx.db.insert("coachSessions", {
        learningProfileId,
        mode: "reading_lab",
        historyVisible: true,
        turnCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    });
    await expect(learner.query(
      internal.domains.coaching.interface.getGeneralConversationId,
      { coachSessionId: brokenReadingLabSessionId },
    )).rejects.toThrow("General conversation not found");
  });

  it("continues a shared conversation from the Reading Lab session", async () => {
    const { learner, learningProfileId } = await fixture();
    const generalSession = await learner.mutation(
      api.domains.coaching.interface.createGeneral,
      { learningProfileId },
    );
    await learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: generalSession.id,
      clientTurnId: "general-turn",
      expectedTurnCount: 0,
      learnerContent: "Prima domanda",
      coachContent: "Prima risposta",
    });
    const readingLab = await learner.mutation(
      internal.domains.reading.lab_interface.createPending,
      {
        generalConversationId: generalSession.generalConversationId!,
        clientRequestId: "reading-lab-request",
        request: {
          format: "article",
          topic: "La citta",
          topicSource: "custom",
          length: "short",
          difficulty: "adaptive",
          language: "Italian",
        },
      },
    );
    const readingLabSession = await learner.query(api.domains.coaching.interface.get, {
      coachSessionId: readingLab.session!.coachSessionId!,
      learningProfileId,
    });

    expect(readingLabSession?.id).toBe(generalSession.id);
    expect(readingLabSession?.turnCount).toBe(1);
    await expect(learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: readingLabSession!.id,
      clientTurnId: "reading-lab-turn",
      expectedTurnCount: readingLabSession!.turnCount,
      learnerContent: "Seconda domanda",
      coachContent: "Seconda risposta",
    })).resolves.toMatchObject({ turnCount: 2 });

    await learner.mutation(internal.domains.reading.lab_interface.complete, {
      id: readingLab.session!._id,
      title: "Una lettura",
      topic: "La citta",
      hook: "Un punto di vista utile.",
      paragraphs: [{
        text: "La citta cambia.",
        markdown: "La citta cambia.",
        translation: "The city changes.",
        sentences: [{ text: "La citta cambia.", translation: "The city changes.", index: 0 }],
        index: 0,
      }],
      orientation: { targetLanguage: "Leggi per capire il cambiamento.", english: "Read to understand the change." },
      coachPrompt: "Discuss the reading.",
      scenario: {
        topic: "La citta",
        domainId: "cities",
        isExploration: false,
        angle: "change",
        take: "Cities evolve",
        tone: "curious",
        targetWordCount: 80,
        targetLevel: 3,
        entropyNonce: "test",
      },
    });
    const history = await learner.query(api.domains.coaching.interface.listHistory, {
      learningProfileId,
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(history.page).toHaveLength(1);
    expect(history.page[0]).toMatchObject({
      coachSession: { id: generalSession.id, turnCount: 2 },
      readingLabSession: { _id: readingLab.session!._id, title: "Una lettura" },
    });

    await learner.mutation(api.domains.coaching.interface.removeFromHistory, { coachSessionId: generalSession.id });
    const afterRemoval = await learner.query(api.domains.coaching.interface.listHistory, {
      learningProfileId,
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(afterRemoval.page).toHaveLength(0);
  });
  it("accepts owned terms while rejecting empty, duplicate, and foreign focus", async () => {
    const { learner, learningProfileId, termIds, foreignTermId } = await fixture();
    const focused = await learner.mutation(api.domains.coaching.interface.createFocusedGeneral, {
      learningProfileId,
      focus: { kind: "terms", source: "term_card", termIds: termIds.slice(0, 2) },
    });
    await expect(learner.query(api.domains.coaching.interface.getConversationFocus, {
      coachSessionId: focused.id,
    })).resolves.toMatchObject({ kind: "terms", available: true, missingCount: 0 });
    await expect(learner.mutation(api.domains.coaching.interface.createFocusedGeneral, {
      learningProfileId,
      focus: { kind: "terms", source: "composer", termIds: [] },
    })).rejects.toThrow();
    await expect(learner.mutation(api.domains.coaching.interface.createFocusedGeneral, {
      learningProfileId,
      focus: { kind: "terms", source: "composer", termIds: [termIds[0], termIds[0]] },
    })).rejects.toThrow();
    await expect(learner.mutation(api.domains.coaching.interface.createFocusedGeneral, {
      learningProfileId,
      focus: { kind: "terms", source: "composer", termIds: [foreignTermId] },
    })).rejects.toThrow();
  });

  it("validates reading passages and reports source loss without leaking text", async () => {
    const { t, learner, learningProfileId, readingId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createFocusedGeneral, {
      learningProfileId,
      focus: {
        kind: "reading",
        source: "reading_selection",
        readingId,
        selectedText: "parole importanti",
        contextSentence: "Questa frase contiene parole importanti.",
      },
    });
    const preview = await learner.query(api.domains.coaching.interface.getConversationFocus, { coachSessionId: session.id });
    expect(preview).toMatchObject({ kind: "reading", hasPassage: true, available: true });
    expect(preview).not.toHaveProperty("selectedText");
    await t.run(async (ctx) => ctx.db.patch(readingId, { isDeleted: true }));
    await expect(learner.query(api.domains.coaching.interface.getConversationFocus, {
      coachSessionId: session.id,
    })).resolves.toMatchObject({ available: false });
  });

  it("replaces and removes focus without changing term review state", async () => {
    const { learner, learningProfileId, termIds, readingId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    await learner.mutation(api.domains.coaching.interface.setConversationFocus, {
      coachSessionId: session.id,
      focus: { kind: "terms", source: "composer", termIds: [termIds[0]] },
    });
    await learner.mutation(api.domains.coaching.interface.setConversationFocus, {
      coachSessionId: session.id,
      focus: { kind: "reading", source: "composer", readingId },
    });
    const removed = await learner.mutation(api.domains.coaching.interface.removeConversationFocus, { coachSessionId: session.id });
    expect(removed?.status).toBe("removed");
    const term = await learner.query(api.domains.vocabulary.interface.get, { id: termIds[0], learningProfileId });
    expect(term?.reviewCount).toBe(0);
  });

  it("records an idempotent coach turn and completes the top-level session", async () => {
    const { learner, learningProfileId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const args = {
      coachSessionId: session.id,
      clientTurnId: "stable-client-turn",
      expectedTurnCount: 0,
      learnerContent: "Ciao",
      coachContent: "Ciao!",
    };
    const first = await learner.mutation(internal.domains.coaching.interface.appendTurn, args);
    const second = await learner.mutation(internal.domains.coaching.interface.appendTurn, args);
    const turns = await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId: session.id });

    expect(second.userMessage._id).toBe(first.userMessage._id);
    expect(turns).toHaveLength(2);
    await learner.mutation(api.domains.coaching.interface.complete, { coachSessionId: session.id });
    await expect(learner.query(api.domains.coaching.interface.get, {
      coachSessionId: session.id,
      learningProfileId,
    })).resolves.toMatchObject({ status: "completed", turnCount: 1, historyVisible: true });
  });

  it("continues an existing conversation beyond thirty lifetime turns", async () => {
    const { t, learner, learningProfileId } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    await t.run(async (ctx) => {
      await ctx.db.patch(session.generalConversationId!, { turnCount: 30 });
      await ctx.db.patch(session.id, { turnCount: 30 });
    });

    await expect(learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: session.id,
      clientTurnId: "next-day-turn",
      expectedTurnCount: 30,
      learnerContent: "Continuiamo",
      coachContent: "Certo!",
    })).resolves.toMatchObject({ turnCount: 31 });
  });

  it("stores one idempotent recall chunk for an eligible completed turn", async () => {
    const { t, learner, learningProfileId, termIds } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const turn = await learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: session.id,
      clientTurnId: "recall-source",
      expectedTurnCount: 0,
      learnerContent: "I am currently in Prague.",
      coachContent: "How is Prague treating you?",
      indexForRecall: true,
    });
    expect(turn.assistantMessage).not.toBeNull();
    const assistantMessage = turn.assistantMessage!;
    const sourceArgs = {
      sourceConversationId: session.generalConversationId!,
      sourceUserMessageId: turn.userMessage._id,
      sourceAssistantMessageId: assistantMessage._id,
    };
    await expect(learner.query(internal.domains.coaching.recall.interface.loadSource, {
      ...sourceArgs,
      embeddingVersion: 1,
    })).resolves.toMatchObject({
      kind: "ready",
      learningProfileId,
      text: "I am currently in Prague.",
    });

    const embedding = Array.from({ length: 1536 }, () => 0);
    await learner.mutation(internal.domains.coaching.recall.interface.storeChunk, {
      ...sourceArgs,
      embedding,
      embeddingVersion: 1,
    });
    await learner.mutation(internal.domains.coaching.recall.interface.storeChunk, {
      ...sourceArgs,
      embedding,
      embeddingVersion: 1,
    });
    const chunks = await t.run(async (ctx) => ctx.db.query("conversationRecallChunks").take(2));
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({
      learningProfileId,
      sourceConversationId: session.generalConversationId,
      sourceUserMessageId: turn.userMessage._id,
      sourceAssistantMessageId: assistantMessage._id,
      embeddingVersion: 1,
      vectorPartition: `${learningProfileId}:v1`,
      text: "I am currently in Prague.",
    });

    const current = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const candidates = await learner.query(internal.domains.coaching.recall.interface.loadCandidates, {
      currentConversationId: current.generalConversationId!,
      expectedLearningProfileId: learningProfileId,
      searchText: "",
      vectorIds: [chunks[0]._id],
      embeddingVersion: 1,
      oldestSourceCreatedAt: 0,
    });
    expect(candidates.vector).toHaveLength(1);

    await expect(learner.query(internal.domains.coaching.recall.interface.loadCandidates, {
      currentConversationId: current.generalConversationId!,
      expectedLearningProfileId: learningProfileId,
      searchText: "",
      vectorIds: [chunks[0]._id],
      embeddingVersion: 2,
      oldestSourceCreatedAt: 0,
    })).resolves.toEqual({ lexical: [], vector: [] });

    await expect(learner.query(internal.domains.coaching.recall.interface.loadCandidates, {
      currentConversationId: current.generalConversationId!,
      expectedLearningProfileId: learningProfileId,
      searchText: "",
      vectorIds: [chunks[0]._id],
      embeddingVersion: 1,
      oldestSourceCreatedAt: chunks[0].sourceCreatedAt + 1,
    })).resolves.toEqual({ lexical: [], vector: [] });

    await learner.mutation(api.domains.coaching.interface.setConversationFocus, {
      coachSessionId: current.id,
      focus: { kind: "terms", source: "composer", termIds: [termIds[0]] },
    });
    await expect(learner.query(internal.domains.coaching.recall.interface.loadCandidates, {
      currentConversationId: current.generalConversationId!,
      expectedLearningProfileId: learningProfileId,
      searchText: "",
      vectorIds: [chunks[0]._id],
      embeddingVersion: 1,
      oldestSourceCreatedAt: 0,
    })).resolves.toEqual({ lexical: [], vector: [] });

    const surface = await learner.mutation(api.domains.coaching.interface.createSurfaceGeneral, { learningProfileId });
    await expect(learner.query(internal.domains.coaching.recall.interface.loadCandidates, {
      currentConversationId: surface.generalConversationId!,
      expectedLearningProfileId: learningProfileId,
      searchText: "",
      vectorIds: [chunks[0]._id],
      embeddingVersion: 1,
      oldestSourceCreatedAt: 0,
    })).resolves.toEqual({ lexical: [], vector: [] });
  });

  it("rejects surface turns as recall sources", async () => {
    const { learner, learningProfileId } = await fixture();
    const surface = await learner.mutation(api.domains.coaching.interface.createSurfaceGeneral, { learningProfileId });
    const turn = await learner.mutation(internal.domains.coaching.interface.appendTurn, {
      coachSessionId: surface.id,
      clientTurnId: "surface-recall-source",
      expectedTurnCount: 0,
      learnerContent: "This stays in the surface conversation.",
      coachContent: "Surface reply.",
    });
    expect(turn.assistantMessage).not.toBeNull();
    await expect(learner.query(internal.domains.coaching.recall.interface.loadSource, {
      sourceConversationId: surface.generalConversationId!,
      sourceUserMessageId: turn.userMessage._id,
      sourceAssistantMessageId: turn.assistantMessage!._id,
      embeddingVersion: 1,
    })).resolves.toEqual({ kind: "ineligible" });
  });

  it("does not expose or mutate another learner's coach session", async () => {
    const { learner, other, learningProfileId, termIds } = await fixture();
    const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    await expect(other.query(api.domains.coaching.interface.get, {
      coachSessionId: session.id,
      learningProfileId,
    })).resolves.toBeNull();
    await expect(other.mutation(api.domains.coaching.interface.setConversationFocus, {
      coachSessionId: session.id,
      focus: { kind: "terms", source: "composer", termIds: [termIds[0]] },
    })).rejects.toThrow("Coach session not found");
  });
});
