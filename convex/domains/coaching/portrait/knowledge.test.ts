/// <reference types="vite/client" />

import { describe, expect, it, vi } from "vitest";
import { api, internal } from "../../../_generated/api";
import type { Id } from "../../../_generated/dataModel";
import { learningPlanAccount } from "../../learning_plan/plan_account.fixture";
import { emptyLearnerPortraitNotes } from "../learner_portrait";

const knows = api.domains.coaching.portrait.knowledge_interface;
const portrait = internal.domains.coaching.portrait.interface;

async function withPortrait() {
  const account = await learningPlanAccount();
  const { t, learningProfileId } = account;
  await t.run((ctx) => ctx.db.insert("learnerPortraits", {
    learningProfileId,
    notes: { ...emptyLearnerPortraitNotes(), people: ["Sister Anna lives in Milan"], loves: ["Salsa on Thursdays", "Wakeboarding"] },
    recentConversations: [{ date: "2026-12-01", gist: "Talked about the salsa class." }],
    processedThrough: 0,
    updatedAt: 1,
  }));
  const rewrite = async (notes: Partial<ReturnType<typeof emptyLearnerPortraitNotes>>) => {
    const claim = await t.mutation(portrait.claimRefresh, { learningProfileId, force: true });
    const claimedAt = claim.claimed ? claim.claimedAt : await t.run(async (ctx) => {
      const now = Date.now();
      const doc = await ctx.db.query("learnerPortraits").unique();
      await ctx.db.patch(doc!._id, { refreshClaimedAt: now });
      return now;
    });
    return await t.mutation(portrait.saveRefresh, {
      learningProfileId, claimedAt, notes: { ...emptyLearnerPortraitNotes(), ...notes },
      recentConversations: [{ date: "2026-12-01", gist: "Talked about the salsa class." }], processedThrough: 1,
    });
  };
  const items = async (section: string) => (await account.learner.query(knows.get, { learningProfileId }))
    .sections.find((item) => item.key === section)!.items.map(({ text }) => text);
  return { ...account, rewrite, items };
}

describe("What L2 knows", () => {
  it("keeps a correction and a forget when L2 rewrites its notes from old messages", async () => {
    const { learner, learningProfileId, rewrite, items } = await withPortrait();
    await learner.mutation(knows.correct, { learningProfileId, section: "people", from: "Sister Anna lives in Milan", to: "Sister Anna lives in Turin" });
    await learner.mutation(knows.forget, { learningProfileId, section: "loves", text: "Wakeboarding" });
    expect(await rewrite({ people: ["Sister Anna lives in Milan."], loves: ["wakeboarding", "Salsa on Thursdays"] })).toEqual({ saved: true });
    expect(await items("people")).toEqual(["Sister Anna lives in Turin"]);
    expect(await items("loves")).toEqual(["Salsa on Thursdays"]);
    const view = await learner.query(knows.get, { learningProfileId });
    expect(view.sections.find((section) => section.key === "people")!.items).toEqual([{ text: "Sister Anna lives in Turin", yours: true }]);
  });

  it("forgets everything, stops regenerating from old messages and deletes old recall", async () => {
    const { t, learner, learningProfileId, items } = await withPortrait();
    const conversationId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 1, createdAt: 1, updatedAt: 2 });
      const user = await ctx.db.insert("chatMessages", { sessionId: id, role: "user", content: "I love salsa", recallEligible: true, sequence: 0, createdAt: 2 });
      const assistant = await ctx.db.insert("chatMessages", { sessionId: id, role: "assistant", content: "Bello!", sequence: 1, createdAt: 2 });
      await ctx.db.insert("conversationRecallChunks", {
        learningProfileId, sourceConversationId: id, sourceUserMessageId: user, sourceAssistantMessageId: assistant,
        text: "I love salsa", embedding: new Array(1536).fill(0), embeddingVersion: 1, sourceCreatedAt: 2,
      });
      return id;
    });
    vi.useFakeTimers();
    await learner.mutation(knows.forgetAll, { learningProfileId });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    vi.useRealTimers();
    expect(await items("loves")).toEqual([]);
    expect((await learner.query(knows.get, { learningProfileId })).recentConversations).toEqual([]);
    expect(await t.mutation(portrait.claimRefresh, { learningProfileId, currentConversationId: conversationId as Id<"chatSessions">, force: true }))
      .toEqual({ claimed: false, reason: "not_due" });
    expect(await t.run((ctx) => ctx.db.query("conversationRecallChunks").collect())).toEqual([]);
  });

  it("exports to JSON and Markdown, and imports into a fresh account after a preview", async () => {
    const source = await withPortrait();
    await source.learner.mutation(knows.add, { learningProfileId: source.learningProfileId, section: "comingUp", text: "Trip to Rome on 2027-04-10" });
    const exported = await source.learner.query(knows.exportAll, { learningProfileId: source.learningProfileId });
    expect(exported.markdown).toContain("## Coming up\n\n- Trip to Rome on 2027-04-10");
    expect(JSON.parse(exported.json)).toMatchObject({ format: "l2.what-l2-knows", version: 1, language: "it" });

    const fresh = await learningPlanAccount();
    await expect(fresh.learner.query(knows.previewImport, { learningProfileId: fresh.learningProfileId, json: "{\"hello\":1}" }))
      .rejects.toThrow("isn't a What L2 knows export");
    const preview = await fresh.learner.query(knows.previewImport, { learningProfileId: fresh.learningProfileId, json: exported.json });
    expect(preview.sections.map(({ key, adds }) => [key, adds.length])).toEqual([["comingUp", 1], ["people", 1], ["loves", 2]]);
    await fresh.learner.mutation(knows.importAll, { learningProfileId: fresh.learningProfileId, json: exported.json });
    const imported = await fresh.learner.query(knows.get, { learningProfileId: fresh.learningProfileId });
    const original = await source.learner.query(knows.get, { learningProfileId: source.learningProfileId });
    expect(imported.sections.map(({ key, items }) => [key, items.map(({ text }) => text)]))
      .toEqual(original.sections.map(({ key, items }) => [key, items.map(({ text }) => text)]));
    expect(imported.recentConversations).toEqual(original.recentConversations);
  });

  it("never skips an older unread conversation when many are waiting", async () => {
    const { t, learningProfileId } = await learningPlanAccount();
    await t.run(async (ctx) => {
      for (let index = 0; index < 10; index += 1) {
        const at = 1_000 + index * 10;
        const id = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 1, createdAt: at, updatedAt: index === 0 ? 5_000 : at });
        await ctx.db.insert("chatMessages", { sessionId: id, role: "user", content: `message ${index}`, recallEligible: true, sequence: 0, createdAt: at });
      }
    });
    const claim = await t.mutation(portrait.claimRefresh, { learningProfileId, force: true });
    if (!claim.claimed) throw new Error("Expected a claim");
    expect(claim.messages.map(({ content }) => content)).toEqual(["message 0", ...[1, 2, 3, 4, 5, 6, 7].map((index) => `message ${index}`)]);
    expect(claim.processedThrough).toBe(1_070);
  });
});
