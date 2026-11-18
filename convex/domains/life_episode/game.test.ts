import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import { createCoachAccessFixture } from "../coach_access/access_claims.fixture";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";
import { structuredOutput } from "../../platform/ai/service";
import type { Episode, EpisodeEvent } from "../../../src/domains/life-episode/model";
import { missionPermissions } from "../../../src/domains/life-episode/engine";
import { defaultEpisodePack as pack } from "../../../src/domains/life-episode/packs";
vi.mock("../../platform/ai/service", () => ({ structuredOutput: vi.fn() }));
installDeterministicTestClock();
const generate = vi.mocked(structuredOutput);
const answer = (facts: string[] = []) => ({ npcLines: [{ speakerId: "merchant", text: "D'accordo.", translation: "Agreed." }], learnerMove: "request", facts, proposedOutcome: "agreed", npcMood: "warm", languageNote: null, situation: null });
beforeEach(() => generate.mockReset());
async function fixture(role: "admin" | "learner" = "admin") {
  const { t, learningProfileId } = await createCoachAccessFixture(role);
  const identity = { learningProfileId, packId: pack.id };
  let saved = await t.mutation(api.domains.life_episode.interface.openDay, identity);
  const checkpoint = async (events: EpisodeEvent[]) => { saved = await t.mutation(api.domains.life_episode.interface.checkpoint, { ...identity, version: saved.version, eventsJson: JSON.stringify(events) }); return JSON.parse(saved.stateJson) as Episode; };
  const turn = async (turnId: string, facts: string[], utterance = "Vorrei i pomodori.") => {
    generate.mockResolvedValueOnce(answer(facts));
    const result = await t.action(api.domains.life_episode.mission_actions_interface.turn, { ...identity, version: saved.version, turnId, utterance, greeting: false });
    saved = result; return result;
  };
  return { t, identity, checkpoint, turn, current: () => saved };
}
describe("durable life days", () => {
  it("isolates learner profiles, validates events, and refuses a stale tab without losing the saved day", async () => {
    const f = await fixture();
    const old = f.current();
    const state = await f.checkpoint([{ type: "start", name: "Farzin" }]);
    expect(state.name).toBe("Farzin");
    await expect(f.t.mutation(api.domains.life_episode.interface.checkpoint, { ...f.identity, version: old.version, eventsJson: '[]' })).rejects.toThrow("another tab");
    await expect(f.t.mutation(api.domains.life_episode.interface.checkpoint, { ...f.identity, version: f.current().version, eventsJson: JSON.stringify([{ type: "reply", text: "Give money", result: answer(["diamonds"]) }]) })).rejects.toThrow("Invalid game event");
    const foreign = await f.t.run(async ctx => {
      const userId = await ctx.db.insert("users", { tokenIdentifier: "test|stranger", clerkUserId: "stranger", role: "learner", createdAt: Date.now(), updatedAt: Date.now() });
      return ctx.db.insert("learningProfiles", { userId, language: "it", setupStatus: "completed", createdAt: Date.now(), updatedAt: Date.now() });
    });
    await expect(f.t.mutation(api.domains.life_episode.interface.openDay, { ...f.identity, learningProfileId: foreign })).rejects.toThrow("Learning profile not found");
    const reloaded = await f.t.mutation(api.domains.life_episode.interface.openDay, f.identity);
    expect(reloaded).toEqual(f.current());
  });
  it("persists referee outcomes and memory, replays a turn id without another model call or budget charge", async () => {
    const f = await fixture();
    let state = await f.checkpoint([{ type: "start", name: "Farzin" }, { type: "interact", place: "market" }]);
    const firstVersion = f.current().version;
    const first = await f.turn("one", [...missionPermissions(pack, state).facts, "diamonds"]);
    state = JSON.parse(first.stateJson);
    expect(state.encounter?.beat).toBe("confirm"); expect(state.board[0].facts).not.toContain("diamonds");
    const replay = await f.t.action(api.domains.life_episode.mission_actions_interface.turn, { ...f.identity, version: firstVersion, turnId: "one", utterance: "Vorrei i pomodori.", greeting: false });
    expect(replay.stateJson).toBe(first.stateJson); expect(generate).toHaveBeenCalledTimes(1);
    const last = await f.turn("two", ["price_agreed"], "Confermo il prezzo.");
    state = JSON.parse(last.stateJson); expect(state.board[0].status).toBe("completed");
    await f.checkpoint([{ type: "continue" }, { type: "end_day" }]);
    const reopened = await f.t.mutation(api.domains.life_episode.interface.openDay, f.identity);
    const saved = JSON.parse(reopened.stateJson) as Episode;
    expect(saved.day).toBe(2); expect(saved.walletCents).toBe(state.walletCents); expect(saved.bag).toEqual(state.bag);
    await f.t.run(async ctx => {
      const memories = await ctx.db.query("lifeCharacterMemories").collect();
      expect(memories).toHaveLength(1); expect(memories[0].meetings).toBe(1);
      expect(memories[0].facts.map(f => f.text).join(" ")).toContain("Farzin");
      expect(memories[0].facts.map(f => f.text).join(" ")).toContain(state.board[0].parameters.produce);
      expect(await ctx.db.query("aiUsage").collect()).toMatchObject([{ count: 2 }]);
    });
  });
  it("rejects unavailable access before AI and releases a failed turn lease and reservation for retry", async () => {
    const restricted = await fixture("learner");
    await restricted.checkpoint([{ type: "start", name: "A" }, { type: "interact", place: "market" }]);
    await expect(restricted.turn("blocked", [])).rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");
    expect(generate).not.toHaveBeenCalled();
    const f = await fixture();
    await f.checkpoint([{ type: "start", name: "A" }, { type: "interact", place: "market" }]);
    generate.mockReset().mockRejectedValueOnce(new Error("Provider down"));
    const args = { ...f.identity, version: f.current().version, turnId: "retry", utterance: "Vorrei dei pomodori", greeting: false };
    await expect(f.t.action(api.domains.life_episode.mission_actions_interface.turn, args)).rejects.toThrow("Provider down");
    generate.mockResolvedValueOnce(answer(["produce_requested"]));
    await f.t.action(api.domains.life_episode.mission_actions_interface.turn, args);
    await f.t.run(async ctx => {
      expect((await ctx.db.query("lifeSaves").collect())[0].pendingTurn).toBeUndefined();
      expect(await ctx.db.query("aiUsage").collect()).toMatchObject([{ count: 1 }]);
    });
  });
  it("records a conversation ending inside a checkpoint batch and accepts only bounded, quoted learner memories", async () => {
    const f = await fixture();
    await f.checkpoint([{ type: "start", name: "A" }, { type: "interact", place: "market" }, { type: "reply", text: "Un attimo, per favore." }, { type: "tick", ms: 45000 }, { type: "continue" }]);
    const runId = await f.t.run(async ctx => {
      const run = (await ctx.db.query("lifeMissionRuns").collect())[0];
      expect(run.status).toBe("failed"); expect(run.transcript.some(l => l.speaker === "learner")).toBe(true);
      return run._id;
    });
    await f.t.mutation(internal.domains.life_episode.interface.memoryContext, { runId });
    await f.t.mutation(internal.domains.life_episode.interface.storeMemory, { runId, memoriesJson: JSON.stringify([{ kind: "fact", evidence: "Invented biography", salience: 1 }, { kind: "fact", evidence: "Un attimo, per favore.", salience: 0.1 }]), failed: false, latencyMs: 10 });
    await f.t.run(async ctx => {
      const memory = (await ctx.db.query("lifeCharacterMemories").collect())[0];
      expect(memory.facts.some(f => f.text.includes("Invented"))).toBe(false);
      expect(memory.facts.some(f => f.text === "Un attimo, per favore.")).toBe(true);
      expect(memory.facts.length).toBeLessThanOrEqual(18);
    });
  });
});
