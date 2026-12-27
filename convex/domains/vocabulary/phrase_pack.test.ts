import { describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import { createTestAccount, seedTestAccount, testGoal } from "../../platform/testing/account.fixture";

async function phraseConversation() {
  const acc = await createTestAccount({
    subject: "phrase-learner", proficiency: 2, now: 1, seedEntitlement: false,
    profilePatch: { goal: { ...testGoal(200), passive: ["shows"] } },
  });
  const messageId = await acc.t.run(async (ctx) => {
    const sessionId = await ctx.db.insert("chatSessions", { learningProfileId: acc.learningProfileId, turnCount: 1, createdAt: 1, updatedAt: 1 });
    return await ctx.db.insert("chatMessages", {
      sessionId, role: "assistant", content: "", createdAt: 1,
      ui: {
        kind: "phrase_pack",
        pack: {
          place: "Saturday produce stalls", label: "Market",
          phrases: [
            { term: "un etto", translation: "a hundred grams", kind: "chunk" },
            { term: "Quanto costa?", translation: "How much is it?", kind: "sentence" },
          ],
        },
      },
    });
  });
  return { ...acc, messageId };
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
      expect(state.messages.filter((m) => m.ui?.kind === "phrase_pack_gathering")).toHaveLength(1);
      expect(state.jobs.filter((j) => j.name.includes("completePhrasePack"))).toHaveLength(1);

      const gathering = state.messages.find((m) => m.ui?.kind === "phrase_pack_gathering")!;
      const packMessage = state.messages.find((m) => m.ui?.kind === "phrase_pack")!;
      if (packMessage.ui?.kind !== "phrase_pack") throw new Error("Expected phrase card");
      await t.mutation(internal.domains.coaching.interface.resolvePhrasePackMessage, {
        messageId: gathering._id, pack: packMessage.ui.pack, followUp: "Save these, practice here, or both?",
      });
      const completed = await t.run((ctx) => ctx.db.query("chatMessages")
        .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", gathering.sessionId)).order("desc").first());
      expect(completed?.suggestions).toHaveLength(3);
      await learner.mutation(internal.domains.coaching.interface.appendTurn, {
        coachSessionId, clientTurnId: "practice-choice", expectedTurnCount: 2,
        learnerContent: "Not now.", coachContent: "We can leave them here.",
        suggestions: ["Let's talk about something else.", "Let's pause here."],
      });
      expect((await learner.query(internal.domains.coaching.interface.getTurnByClientId, {
        coachSessionId, clientTurnId: "practice-choice",
      }))?.assistantMessage?.suggestions).toEqual(["Let's talk about something else.", "Let's pause here."]);
    } finally { vi.useRealTimers(); }
  });

  it("enriches new senses non-destructively and never restores a meaning deleted mid-enrichment", async () => {
    vi.useFakeTimers();
    try {
      const { t, learner, learningProfileId, messageId } = await phraseConversation();
      const oldMeaning = { translation: "a musical instrument", grammaticalContext: "Noun", examples: [] };
      await t.run(async (ctx) => {
        await ctx.db.patch(messageId, {
          ui: { kind: "phrase_pack", pack: { place: "apartment viewing", label: "Housing", phrases: [{ term: "piano", translation: "floor", kind: "word" }] } },
        });
        await ctx.db.insert("terms", {
          learningProfileId, language: "it", term: "piano", termLower: "piano", meanings: [oldMeaning],
          labels: ["Housing"], favorite: false, status: 0, reviewCount: 0, lastReviewedAt: null, createdAt: 1, updatedAt: 1,
          pendingMeaningEnrichments: [{ translation: "floor", startedAt: Date.now() - 11 * 60_000 }],
        });
      });
      expect(await learner.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).toEqual([]);
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      expect(await learner.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).toEqual(["piano"]);
      const term = (await t.run((ctx) => ctx.db.query("terms").unique()))!;
      const jobs = (await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect())).filter((j) => j.name.includes("enrichSavedPhrase"));
      expect(jobs).toHaveLength(1);
      expect(jobs[0].args[0]).toMatchObject({ translation: "floor" });

      const generated = { translation: "a floor or building level", grammaticalContext: "Building level", examples: [{ text: "Abito al primo piano.", translation: "I live on the first floor." }] };
      await t.mutation(internal.domains.vocabulary.interface.completePhraseEnrichment, {
        termId: term._id, originalTerm: "piano", originalTranslation: "floor", meaning: generated,
      });
      const expected = { ...generated, translation: "floor" };
      expect((await t.run((ctx) => ctx.db.get(term._id)))?.meanings).toEqual([oldMeaning, expected]);
      const found = await learner.query(api.domains.vocabulary.interface.findPhrasePack, { learningProfileId, label: "housing" });
      await t.run(async (ctx) => {
        await ctx.db.patch(term._id, { meanings: [oldMeaning] });
        await ctx.db.patch(messageId, { ui: { kind: "phrase_pack", pack: { place: "apartment viewing", label: found.label, phrases: found.phrases } } });
      });
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      expect((await t.run((ctx) => ctx.db.get(term._id)))?.meanings).toEqual([oldMeaning, expected]);
      expect((await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect())).filter((j) => j.name.includes("enrichSavedPhrase"))).toHaveLength(1);

      const deletedCase = await phraseConversation();
      await deletedCase.learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId: deletedCase.messageId, terms: ["un etto"] });
      const removed = (await deletedCase.t.run((ctx) => ctx.db.query("terms").unique()))!;
      await deletedCase.t.run((ctx) => ctx.db.patch(removed._id, { meanings: [] }));
      await deletedCase.t.mutation(internal.domains.vocabulary.interface.completePhraseEnrichment, {
        termId: removed._id, originalTerm: "un etto", originalTranslation: "a hundred grams",
        meaning: { translation: "one hundred grams", grammaticalContext: "Quantity", examples: [{ text: "Un etto, grazie.", translation: "One hundred grams, please." }] },
      });
      expect(await deletedCase.t.run((ctx) => ctx.db.get(removed._id))).toMatchObject({
        meanings: [], pendingMeaningEnrichments: [], meaningEnrichmentStatus: "complete",
      });
    } finally { vi.useRealTimers(); }
  });

  it("saves partially then fully without duplicates, preserves SRS state, and reschedules incomplete enrichment", async () => {
    vi.useFakeTimers();
    try {
      const { t, learner, learningProfileId, messageId } = await phraseConversation();
      expect((await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId, terms: ["un etto"] })).saved).toBe(1);
      expect(await learner.query(api.domains.vocabulary.interface.findPhrasePack, { learningProfileId, label: "market" }))
        .toMatchObject({ label: "Market", phrases: [expect.objectContaining({ term: "un etto" })] });
      const existingId = await t.run((ctx) => ctx.db.insert("terms", {
        learningProfileId, language: "it", term: "Quanto costa?", termLower: "quanto costa?",
        meanings: [{ translation: "How much is it?", examples: [{ text: "Quanto costa?", translation: "How much is it?" }] }],
        labels: ["Travel"], catalogTrack: "everyday_1000", favorite: true, isArchived: false, status: 3, reviewCount: 9, lastReviewedAt: 1, createdAt: 1, updatedAt: 1,
      }));
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      expect(await t.run((ctx) => ctx.db.get(existingId))).toMatchObject({
        labels: ["Travel", "Market"], catalogTrack: "everyday_1000", status: 3, reviewCount: 9, favorite: true,
      });
      const terms = await t.run((ctx) => ctx.db.query("terms").collect());
      expect(terms).toHaveLength(2);
      const term = terms.find((item) => item.term === "un etto")!;
      const meaning = {
        translation: "a hundred grams", grammaticalContext: "Use for quantities.",
        examples: [{ text: "Vorrei un etto di prosciutto.", translation: "I'd like a hundred grams of ham." }],
      };
      await t.mutation(internal.domains.vocabulary.interface.completePhraseEnrichment, {
        termId: term._id, originalTerm: term.term, originalTranslation: "a hundred grams", meaning,
      });
      await learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId });
      expect(await t.run((ctx) => ctx.db.get(term._id))).toMatchObject({ meanings: [meaning], meaningEnrichmentStatus: "complete", status: 0 });
      expect((await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect())).filter((j) => j.name.includes("enrichSavedPhrase"))).toHaveLength(1);

      const unenriched = await phraseConversation();
      await unenriched.t.run((ctx) => ctx.db.insert("terms", {
        learningProfileId: unenriched.learningProfileId, language: "it", term: "un etto", termLower: "un etto",
        meanings: [{ translation: "a hundred grams", examples: [] }], labels: ["Market"],
        favorite: false, isArchived: false, status: 0, reviewCount: 0, lastReviewedAt: null, createdAt: 1, updatedAt: 1,
      }));
      await unenriched.learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId: unenriched.messageId, terms: ["un etto"] });
      expect((await unenriched.t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect())).filter((j) => j.name.includes("enrichSavedPhrase"))).toHaveLength(1);
      expect(await unenriched.t.run((ctx) => ctx.db.query("terms").unique())).toMatchObject({ meaningEnrichmentStatus: "pending" });
    } finally { vi.useRealTimers(); }
  });

  it("retains phrase cards past 30 turns and rejects another learner or out-of-card terms", async () => {
    const { t, learner, messageId } = await phraseConversation();
    const other = await seedTestAccount(t, { subject: "other", now: 1, seedEntitlement: false });
    await expect(learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId, terms: ["invented"] }))
      .rejects.toThrow("Term is not in this phrase pack");
    await expect(other.learner.mutation(api.domains.coaching.interface.savePhrasePack, { messageId })).rejects.toThrow("Coach session not found");
    await expect(other.learner.query(api.domains.coaching.interface.phrasePackSaveState, { messageId })).rejects.toThrow("Coach session not found");
    expect(await t.run((ctx) => ctx.db.query("terms").collect())).toEqual([]);

    const sessionId = await t.run(async (ctx) => {
      const card = (await ctx.db.get(messageId))!;
      await ctx.db.patch(messageId, { sequence: 0 });
      for (let seq = 1; seq <= 64; seq += 1) {
        await ctx.db.insert("chatMessages", { sessionId: card.sessionId, role: seq % 2 ? "user" : "assistant", content: "Turn", sequence: seq, createdAt: seq + 1 });
      }
      return card.sessionId;
    });
    const history = await learner.query(internal.domains.coaching.general_conversations_interface.listMessages, { generalConversationId: sessionId });
    expect(history).toHaveLength(61);
    expect(history[0]._id).toBe(messageId);
    expect(history.at(-1)?.sequence).toBe(64);
  });
});
