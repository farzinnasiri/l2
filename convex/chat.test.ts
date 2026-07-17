import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { SAFE_COACH_POLICY } from "../src/constants/coach-availability";

const modules = import.meta.glob("./**/*.*s");

async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: "test|focus",
      clerkUserId: "focus",
      role: "admin",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 3,
      persona: 2,
      createdAt: now,
      updatedAt: now,
    });
    const germanProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "de",
      setupStatus: "completed",
      proficiency: 3,
      persona: 2,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });
    const coachPolicyDefinitionId = await ctx.db.insert("coachPolicyDefinitions", {
      policyKey: "base",
      version: 1,
      status: "active",
      settings: SAFE_COACH_POLICY,
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachPolicyHeads", { policyKey: "base", activeDefinitionId: coachPolicyDefinitionId, version: 1, updatedAt: now });
    const planDefinitionId = await ctx.db.insert("accessPlanDefinitions", {
      planKey: "base",
      version: 1,
      status: "active",
      coachPolicyKey: "base",
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("accessPlanHeads", { planKey: "base", activeDefinitionId: planDefinitionId, version: 1, updatedAt: now });
    await ctx.db.insert("userPlanAssignments", { userId, planKey: "base", source: "default", assignedAt: now, updatedAt: now });
    await ctx.db.insert("coachEntitlements", {
      userId,
      planKey: "base",
      planDefinitionId,
      planVersion: 1,
      policyKey: "base",
      source: "default",
      sourceDefinitionId: coachPolicyDefinitionId,
      sourceVersion: 1,
      effectivePolicy: SAFE_COACH_POLICY,
      accessMode: "unrestricted",
      cacheUpdatedAt: now,
      updatedAt: now,
    });
    const otherUserId = await ctx.db.insert("users", {
      tokenIdentifier: "test|other",
      clerkUserId: "other",
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    const otherLearningProfileId = await ctx.db.insert("learningProfiles", {
      userId: otherUserId,
      language: "it",
      setupStatus: "completed",
      proficiency: 3,
      persona: 2,
      createdAt: now,
      updatedAt: now,
    });
    const termIds = [];
    for (let index = 0; index < 6; index += 1) {
      termIds.push(await ctx.db.insert("terms", {
        learningProfileId,
        language: "it",
        term: `term-${index}`,
        termLower: `term-${index}`,
        meanings: [{ translation: `meaning-${index}` }],
        favorite: false,
        status: 0,
        reviewCount: 0,
        lastReviewedAt: null,
        createdAt: now + index,
        updatedAt: now + index,
      }));
    }
    const foreignTermId = await ctx.db.insert("terms", {
      learningProfileId: otherLearningProfileId,
      language: "it",
      term: "foreign",
      termLower: "foreign",
      meanings: [{ translation: "foreign" }],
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
      paragraphs: [{ text: "Questa frase contiene parole importanti.", translation: "", sentences: [{ text: "Questa frase contiene parole importanti.", translation: "", index: 0 }], index: 0 }],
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
    return { userId, learningProfileId, germanProfileId, termIds, foreignTermId, readingId };
  });
  return { t, asUser: t.withIdentity({ tokenIdentifier: "test|focus" }), ...ids };
}

describe("conversation focus", () => {
  it("creates ordinary sessions without focus and focused sessions with one to five terms", async () => {
    const { asUser, learningProfileId, termIds } = await fixture();
    const ordinary = await asUser.mutation(api.chat.createSession, { learningProfileId });
    expect(ordinary?.conversationFocus).toBeUndefined();
    const focused = await asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "term_card", termIds: termIds.slice(0, 5) } });
    expect(focused?.conversationFocus?.kind).toBe("terms");
    expect(focused?.conversationFocus?.openingStatus).toBe("pending");
  });

  it("rejects empty, oversized, duplicate, and foreign term selections", async () => {
    const { asUser, learningProfileId, termIds, foreignTermId } = await fixture();
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "composer", termIds: [] } })).rejects.toThrow();
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "composer", termIds } })).rejects.toThrow();
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "composer", termIds: [termIds[0], termIds[0]] } })).rejects.toThrow();
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "composer", termIds: [foreignTermId] } })).rejects.toThrow();
  });

  it("rejects archived and wrong-language terms", async () => {
    const { t, asUser, learningProfileId, germanProfileId, termIds } = await fixture();
    await t.run(async (ctx) => { await ctx.db.patch(termIds[0], { isArchived: true }); });
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "composer", termIds: [termIds[0]] } })).rejects.toThrow();
    await t.run(async (ctx) => { await ctx.db.patch(termIds[1], { learningProfileId: germanProfileId, language: "de" }); });
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "composer", termIds: [termIds[1]] } })).rejects.toThrow();
  });

  it("validates reading selections against their source", async () => {
    const { asUser, learningProfileId, readingId } = await fixture();
    const focused = await asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "reading", source: "reading_selection", readingId, selectedText: "parole importanti", contextSentence: "Questa frase contiene parole importanti." } });
    expect(focused?.conversationFocus?.kind).toBe("reading");
    const preview = await asUser.query(api.chat.getConversationFocus, { sessionId: focused!._id });
    expect(preview).toMatchObject({ kind: "reading", hasPassage: true });
    expect(preview).not.toHaveProperty("selectedText");
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "reading", source: "reading_selection", readingId, selectedText: "not present", contextSentence: "not present either" } })).rejects.toThrow();
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "reading", source: "reading_selection", readingId, selectedText: "one two three four five six", contextSentence: "one two three four five six" } })).rejects.toThrow();
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "reading", source: "reading_selection", readingId, selectedText: "parole importanti" } })).rejects.toThrow();
  });

  it("rejects a reading that was deleted before attachment", async () => {
    const { t, asUser, learningProfileId, readingId } = await fixture();
    await t.run(async (ctx) => { await ctx.db.patch(readingId, { isDeleted: true }); });
    await expect(asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "reading", source: "reading_header", readingId } })).rejects.toThrow();
  });

  it("replaces, removes, and resolves focus without writing SRS state", async () => {
    const { asUser, learningProfileId, termIds, readingId } = await fixture();
    const session = await asUser.mutation(api.chat.createSession, { learningProfileId });
    const sessionId = session!._id;
    await asUser.mutation(api.chat.setConversationFocus, { sessionId, focus: { kind: "terms", source: "composer", termIds: [termIds[0]] } });
    await asUser.mutation(api.chat.setConversationFocus, { sessionId, focus: { kind: "reading", source: "composer", readingId } });
    const removed = await asUser.mutation(api.chat.removeConversationFocus, { sessionId });
    expect(removed?.status).toBe("removed");
    const term = await asUser.query(api.terms.get, { id: termIds[0], learningProfileId });
    expect(term?.reviewCount).toBe(0);
  });

  it("appends an idempotent assistant opener without incrementing user turns", async () => {
    const { asUser, learningProfileId, termIds } = await fixture();
    const session = await asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "term_card", termIds: [termIds[0]] } });
    const attachedAt = session!.conversationFocus!.attachedAt;
    await asUser.mutation(internal.chat.appendFocusedOpening, { sessionId: session!._id, expectedAttachedAt: attachedAt, content: "Proviamo questa parola." });
    await asUser.mutation(internal.chat.appendFocusedOpening, { sessionId: session!._id, expectedAttachedAt: attachedAt, content: "Duplicate" });
    const messages = await asUser.query(api.chat.listMessages, { sessionId: session!._id });
    const refreshed = await asUser.query(api.chat.getSession, { sessionId: session!._id, learningProfileId });
    expect(messages).toHaveLength(1);
    expect(messages[0].content).toBe("Proviamo questa parola.");
    expect(refreshed?.turnCount).toBe(0);
  });

  it("claims focused opener generation once", async () => {
    const { asUser, learningProfileId, termIds } = await fixture();
    const session = await asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "term_card", termIds: [termIds[0]] } });
    const expectedAttachedAt = session!.conversationFocus!.attachedAt;
    expect(await asUser.mutation(internal.chat.claimFocusedOpening, { sessionId: session!._id, expectedAttachedAt })).toEqual(expect.any(Number));
    expect(await asUser.mutation(internal.chat.claimFocusedOpening, { sessionId: session!._id, expectedAttachedAt })).toBeNull();
  });

  it("rejects a stale opener after focus changes", async () => {
    const { asUser, learningProfileId, termIds } = await fixture();
    const session = await asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "term_card", termIds: [termIds[0]] } });
    const staleAttachedAt = session!.conversationFocus!.attachedAt;
    await new Promise((resolve) => setTimeout(resolve, 2));
    await asUser.mutation(api.chat.setConversationFocus, { sessionId: session!._id, focus: { kind: "terms", source: "composer", termIds: [termIds[1]] } });
    await expect(asUser.mutation(internal.chat.appendFocusedOpening, { sessionId: session!._id, expectedAttachedAt: staleAttachedAt, content: "Stale" })).rejects.toThrow("FOCUS_CHANGED");
  });

  it("surfaces partially and fully unavailable terms without losing the snapshot", async () => {
    const { t, asUser, learningProfileId, termIds } = await fixture();
    const session = await asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "term_card", termIds: termIds.slice(0, 2) } });
    await t.run(async (ctx) => { await ctx.db.patch(termIds[0], { isArchived: true }); });
    const partial = await asUser.query(api.chat.getConversationFocus, { sessionId: session!._id });
    expect(partial?.kind).toBe("terms");
    if (partial?.kind === "terms") expect(partial.missingCount).toBe(1);
    await t.run(async (ctx) => { await ctx.db.patch(termIds[1], { isArchived: true }); });
    const unavailable = await asUser.query(api.chat.getConversationFocus, { sessionId: session!._id });
    expect(unavailable?.available).toBe(false);
  });

  it("keeps a removed focus label in visible session history", async () => {
    const { asUser, learningProfileId, termIds } = await fixture();
    const session = await asUser.mutation(api.chat.createFocusedSession, { learningProfileId, focus: { kind: "terms", source: "term_card", termIds: [termIds[0]] } });
    await asUser.mutation(internal.chat.appendFocusedOpening, { sessionId: session!._id, expectedAttachedAt: session!.conversationFocus!.attachedAt, content: "Start" });
    await asUser.mutation(api.chat.removeConversationFocus, { sessionId: session!._id });
    const history = await asUser.query(api.chat.listSessionHistory, { learningProfileId, paginationOpts: { numItems: 10, cursor: null } });
    expect(history.page[0]?.conversationFocusPreview?.status).toBe("removed");
    expect(history.page[0]?.conversationFocusPreview?.kind).toBe("terms");
  });
});
