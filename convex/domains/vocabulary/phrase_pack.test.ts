/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");

async function phraseConversation() {
  const t = convexTest(schema, modules);
  const identity = { subject: "phrase-learner", tokenIdentifier: "test|phrase-learner" };
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", { tokenIdentifier: identity.tokenIdentifier, clerkUserId: identity.subject, role: "learner", createdAt: 1, updatedAt: 1 });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId, language: "it", setupStatus: "completed", proficiency: 2,
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
      trainingRhythm: "flow", exposureChannels: ["media"], createdAt: 1, updatedAt: 1,
    });
    const sessionId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 1, createdAt: 1, updatedAt: 1 });
    const messageId = await ctx.db.insert("chatMessages", {
      sessionId, role: "assistant", content: "", createdAt: 1,
      ui: { kind: "phrase_pack", pack: { place: "Saturday produce stalls", label: "Market", phrases: [
        { term: "un etto", translation: "a hundred grams", kind: "chunk" },
        { term: "Quanto costa?", translation: "How much is it?", kind: "sentence" },
      ] } },
    });
    return { learningProfileId, messageId };
  });
  return { t, learner: t.withIdentity(identity), ...ids };
}

describe("saving phrases from a conversation", () => {
  it("persists gathering and schedules generation once in the same transaction", async () => {
    vi.useFakeTimers();
    try {
      const { t, learner, learningProfileId, messageId } = await phraseConversation();
      const coachSessionId = await t.run(async (ctx) => {
        const card = (await ctx.db.get(messageId))!;
        const id = await ctx.db.insert("coachSessions", {
          learningProfileId, mode: "general", origin: "chat", historyVisible: true,
          generalConversationId: card.sessionId, turnCount: 1, createdAt: 1, updatedAt: 1,
        });
        await ctx.db.patch(card.sessionId, { coachSessionId: id });
        return id;
      });
      const args = {
        coachSessionId, clientTurnId: "gather-once", expectedTurnCount: 1,
        learnerContent: "yes", coachContent: "Certo!",
        phrasePackGeneration: { request: { place: "Market", count: 6, label: "Market" }, excludeTerms: [] },
      };
      await learner.mutation(internal.domains.coaching.interface.appendTurn, args);
      await learner.mutation(internal.domains.coaching.interface.appendTurn, args);
      const state = await t.run(async (ctx) => ({
        messages: await ctx.db.query("chatMessages").collect(),
        jobs: await ctx.db.system.query("_scheduled_functions").collect(),
      }));
      expect(state.messages.filter((message) => message.ui?.kind === "phrase_pack_gathering")).toHaveLength(1);
      expect(state.jobs.filter((job) => job.name.includes("completePhrasePack"))).toHaveLength(1);
      const gathering = state.messages.find((message) => message.ui?.kind === "phrase_pack_gathering")!;
      const packMessage = state.messages.find((message) => message.ui?.kind === "phrase_pack")!;
      if (packMessage.ui?.kind !== "phrase_pack") throw new Error("Expected phrase card");
      await t.mutation(internal.domains.coaching.interface.resolvePhrasePackMessage, {
        messageId: gathering._id,
        pack: packMessage.ui.pack,
        followUp: "Save these, practice here, or both?",
      });
      const completed = await t.run((ctx) => ctx.db.query("chatMessages")
        .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", gathering.sessionId))
        .order("desc").first());
      expect(completed?.suggestions).toHaveLength(3);
      await learner.mutation(internal.domains.coaching.interface.appendTurn, {
        coachSessionId, clientTurnId: "practice-choice", expectedTurnCount: 2,
        learnerContent: "Not now.", coachContent: "We can leave them here.",
        suggestions: ["Let's talk about something else.", "Let's pause here."],
      });
      const turn = await learner.query(internal.domains.coaching.interface.getTurnByClientId, {
        coachSessionId, clientTurnId: "practice-choice",
      });
      expect(turn?.assistantMessage?.suggestions).toEqual([
        "Let's talk about something else.", "Let's pause here.",
      ]);
    } finally { vi.useRealTimers(); }
  });

  it("adds and enriches a new sense without overwriting the existing sense", async () => {
    vi.useFakeTimers();
    try {
      const { t, learner, learningProfileId, messageId } = await phraseConversation();
      const oldMeaning = { translation: "a musical instrument", grammaticalContext: "Noun", examples: [] };
      await t.run(async (ctx) => {
        await ctx.db.patch(messageId, { ui: { kind: "phrase_pack", pack: {
          place: "apartment viewing", label: "Housing",
          phrases: [{ term: "piano", translation: "floor", kind: "word" }],
        } } });
        await ctx.db.insert("terms", {
          learningProfileId, language: "it", term: "piano", termLower: "piano", meanings: [oldMeaning],
          labels: ["Housing"],
          favorite: false, status: 0, reviewCount: 0, lastReviewedAt: null, createdAt: 1, updatedAt: 1,
          pendingMeaningEnrichments: [{ translation: "floor", startedAt: Date.now() - 11 * 60_000 }],
        });
      });
      expect(await learner.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).toEqual([]);
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      expect(await learner.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).toEqual(["piano"]);
      const term = (await t.run((ctx) => ctx.db.query("terms").unique()))!;
      const jobs = await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
      const enrichment = jobs.filter((job) => job.name.includes("enrichSavedPhrase"));
      expect(enrichment).toHaveLength(1);
      expect(enrichment[0].args[0]).toMatchObject({ translation: "floor" });
      const generatedMeaning = { translation: "a floor or building level", grammaticalContext: "Building level", examples: [
        { text: "Abito al primo piano.", translation: "I live on the first floor." },
      ] };
      await t.mutation(internal.domains.vocabulary.interface.completePhraseEnrichment, {
        termId: term._id, originalTerm: "piano", originalTranslation: "floor", meaning: generatedMeaning,
      });
      const meaning = { ...generatedMeaning, translation: "floor" };
      expect((await t.run((ctx) => ctx.db.get(term._id)))?.meanings).toEqual([oldMeaning, meaning]);
      const found = await learner.query(api.domains.vocabulary.interface.findPhrasePack, {
        learningProfileId,
        label: "housing",
      });
      expect(found.phrases).toEqual([{
        term: "piano",
        translation: "a musical instrument",
        kind: "chunk",
        meanings: [oldMeaning, meaning],
      }]);
      await t.run(async (ctx) => {
        await ctx.db.patch(term._id, { meanings: [oldMeaning] });
        await ctx.db.patch(messageId, {
          ui: {
            kind: "phrase_pack",
            pack: {
              place: "apartment viewing",
              label: found.label,
              phrases: found.phrases,
            },
          },
        });
      });
      expect(await learner.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).toEqual([]);
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      expect((await t.run((ctx) => ctx.db.get(term._id)))?.meanings).toEqual([oldMeaning, meaning]);
      expect(await learner.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).toEqual(["piano"]);
      const jobsAfterResave = await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
      expect(jobsAfterResave.filter((job) => job.name.includes("enrichSavedPhrase"))).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });

  it("does not restore a meaning removed while its context is being prepared", async () => {
    vi.useFakeTimers();
    try {
      const { t, learner, messageId } = await phraseConversation();
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, {
        messageId,
        terms: ["un etto"],
      });
      const term = (await t.run((ctx) => ctx.db.query("terms").unique()))!;
      await t.run((ctx) => ctx.db.patch(term._id, { meanings: [] }));

      await t.mutation(internal.domains.vocabulary.interface.completePhraseEnrichment, {
        termId: term._id,
        originalTerm: "un etto",
        originalTranslation: "a hundred grams",
        meaning: {
          translation: "one hundred grams",
          grammaticalContext: "Quantity expression",
          examples: [{ text: "Un etto, grazie.", translation: "One hundred grams, please." }],
        },
      });

      expect(await t.run((ctx) => ctx.db.get(term._id))).toMatchObject({
        meanings: [],
        pendingMeaningEnrichments: [],
        meaningEnrichmentStatus: "complete",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("saves a selection, then the whole card without duplicates, and enriches the same terms", async () => {
    vi.useFakeTimers();
    try {
      const { t, learner, learningProfileId, messageId } = await phraseConversation();
      const selected = await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId, terms: ["un etto"] });
      expect(selected.saved).toBe(1);
      expect(await learner.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).toEqual(["un etto"]);
      const found = await learner.query(api.domains.vocabulary.interface.findPhrasePack, { learningProfileId, label: "market" });
      expect(found.label).toBe("Market");
      expect(found.phrases.map((item) => item.term)).toEqual(["un etto"]);
      const existingId = await t.run((ctx) => ctx.db.insert("terms", {
        learningProfileId, language: "it", term: "Quanto costa?", termLower: "quanto costa?",
        meanings: [{ translation: "How much is it?", examples: [{ text: "Quanto costa?", translation: "How much is it?" }] }],
        labels: ["Travel"], catalogTrack: "everyday_1000", favorite: true, isArchived: false,
        status: 3, reviewCount: 9, lastReviewedAt: 1, createdAt: 1, updatedAt: 1,
      }));
      expect(await learner.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).toEqual(["un etto"]);
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      const existing = await t.run((ctx) => ctx.db.get(existingId));
      expect(existing).toMatchObject({ labels: ["Travel", "Market"], catalogTrack: "everyday_1000", status: 3, reviewCount: 9, favorite: true });
      const terms = await t.run((ctx) => ctx.db.query("terms").collect());
      expect(terms).toHaveLength(2);
      expect(terms.every((term) => term.labels?.includes("Market"))).toBe(true);
      const term = terms.find((item) => item.term === "un etto")!;
      const meaning = { translation: "a hundred grams", grammaticalContext: "Use for quantities at a stall.", examples: [
        { text: "Vorrei un etto di prosciutto.", translation: "I'd like a hundred grams of ham." },
        { text: "Mi dà un etto di formaggio?", translation: "Could I have a hundred grams of cheese?" },
      ] };
      await t.mutation(internal.domains.vocabulary.interface.completePhraseEnrichment, { termId: term._id, originalTerm: term.term, originalTranslation: "a hundred grams", meaning });
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      const enriched = await t.run((ctx) => ctx.db.get(term._id));
      expect(enriched?.meanings).toEqual([meaning]);
      expect(enriched?.meaningEnrichmentStatus).toBe("complete");
      expect(enriched?.status).toBe(0);
      const scheduled = await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
      expect(scheduled.filter((job) => job.name.includes("enrichSavedPhrase"))).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });

  it("reschedules context for an existing phrase whose first enrichment never completed", async () => {
    vi.useFakeTimers();
    try {
      const { t, learner, learningProfileId, messageId } = await phraseConversation();
      await t.run((ctx) => ctx.db.insert("terms", {
        learningProfileId,
        language: "it",
        term: "un etto",
        termLower: "un etto",
        meanings: [{ translation: "a hundred grams", examples: [] }],
        labels: ["Market"],
        favorite: false,
        isArchived: false,
        status: 0,
        reviewCount: 0,
        lastReviewedAt: null,
        createdAt: 1,
        updatedAt: 1,
      }));

      await learner.mutation(api.domains.coaching.interface.savePhrasePack, {
        messageId,
        terms: ["un etto"],
      });

      const scheduled = await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
      expect(scheduled.filter((job) => job.name.includes("enrichSavedPhrase"))).toHaveLength(1);
      const term = await t.run((ctx) => ctx.db
        .query("terms")
        .withIndex("by_learningProfileId_and_termLower", (q) =>
          q.eq("learningProfileId", learningProfileId).eq("termLower", "un etto"),
        )
        .unique());
      expect(term?.meaningEnrichmentStatus).toBe("pending");
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps phrase cards available for practice after thirty more turns", async () => {
    const { t, learner, messageId } = await phraseConversation();
    const sessionId = await t.run(async (ctx) => {
      const card = (await ctx.db.get(messageId))!;
      await ctx.db.patch(messageId, { sequence: 0 });
      for (let sequence = 1; sequence <= 64; sequence += 1) {
        await ctx.db.insert("chatMessages", { sessionId: card.sessionId, role: sequence % 2 ? "user" : "assistant", content: "Practice turn", sequence, createdAt: sequence + 1 });
      }
      return card.sessionId;
    });
    const history = await learner.query(internal.domains.coaching.general_conversations_interface.listMessages, { generalConversationId: sessionId });
    expect(history).toHaveLength(61);
    expect(history[0]._id).toBe(messageId);
    expect(history.at(-1)?.sequence).toBe(64);
  });

  it("rejects another learner's card and terms outside the card", async () => {
    const { t, learner, messageId } = await phraseConversation();
    await expect(learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId, terms: ["invented"] })).rejects.toThrow("Term is not in this phrase pack");
    await t.run((ctx) => ctx.db.insert("users", { tokenIdentifier: "test|other", clerkUserId: "other", role: "learner", createdAt: 1, updatedAt: 1 }));
    const other = t.withIdentity({ subject: "other", tokenIdentifier: "test|other" });
    await expect(other.mutation(api.domains.coaching.interface.savePhrasePack, { messageId })).rejects.toThrow("Coach session not found");
    await expect(other.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).rejects.toThrow("Coach session not found");
    expect(await t.run((ctx) => ctx.db.query("terms").collect())).toEqual([]);
  });
});
