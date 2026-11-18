import { describe, expect, it } from "vitest";
import { createEpisode, episodeReducer, hardTurnCap, learnerDaySeed, missionPermissions, snapshotEpisode, visibleBoard } from "./engine";
import { italianNeighborhood as pack } from "./packs/italian-neighborhood";
import { berlinEpisodeFixture } from "./packs/berlin.fixture";
import { missionFor, missionHelp, type EpisodePack } from "./episode-pack";
import { offlineMissionTurn } from "./client/mock-services";
import type { Episode, EpisodeEvent, TurnResult } from "./model";
const result = (patch: Partial<TurnResult> = {}): TurnResult => ({ npcLines: [], learnerMove: "request", facts: [], proposedOutcome: null, npcMood: "neutral", languageNote: null, ...patch });
const reduce = (s: Episode, ...events: EpisodeEvent[]) => events.reduce((s, e) => episodeReducer(pack, s, e), s);
const start = (seed = 1) => reduce(createEpisode(pack, seed), { type: "start", name: "Farzin" });
function ticks(s: Episode, ms: number, p = pack) { for (let i = 0; i < ms; i += 1000) s = episodeReducer(p, s, { type: "tick", ms: Math.min(1000, ms - i) }); return s; }
function complete(s: Episode, missionId: string, p = pack) {
  const mission = missionFor(p, missionId)!;
  s = episodeReducer(p, s, { type: "select_mission", missionId });
  s = episodeReducer(p, s, { type: "interact", place: mission.place });
  for (let i = 0; i < mission.stages.length; i++) {
    const text = missionHelp(p, s).reply;
    s = episodeReducer(p, s, { type: "reply", text, result: offlineMissionTurn(p, s, text) });
  }
  return s;
}
describe("a learner's day in the world", () => {
  it("reproduces each learner/day board, parameters, complications and moods without mutating prior state", () => {
    const seed = learnerDaySeed("learner-a", pack.id, 1), s = start(seed);
    expect(start(seed)).toEqual(s);
    expect(start(learnerDaySeed("learner-b", pack.id, 1)).board).not.toEqual(s.board);
    expect(s.board).toHaveLength(4);
    const before = structuredClone(s);
    reduce(s, { type: "interact", place: "market" });
    expect(s).toEqual(before);
  });
  it("requires every mission stage and rejects invented facts, speakers, outcomes and premature rewards", () => {
    let s = reduce(start(), { type: "interact", place: "market" });
    s = reduce(s, { type: "reply", text: "Hello", result: result({ facts: ["diamonds"], proposedOutcome: "agreed", npcLines: [{ speakerId: "invented", text: "Free money!", translation: "" }] }) });
    expect(s.bag).toEqual({}); expect(s.encounter?.beat).toBe("request");
    const allowed = missionPermissions(pack, s);
    s = reduce(s, { type: "reply", text: "Produce and herb", result: result({ facts: allowed.facts, proposedOutcome: "agreed" }) });
    expect(s.encounter?.beat).toBe("confirm"); expect(s.walletCents).toBe(4000);
    s = reduce(s, { type: "reply", text: "I agree the price", result: result({ facts: ["price_agreed"], proposedOutcome: "agreed" }) });
    expect(s.phase).toBe("resolved"); expect(s.board[0].status).toBe("completed");
    const price = Math.round(Number(s.board[0].parameters.price) * 100);
    expect(s.walletCents).toBe(4000 - price); expect(Object.values(s.bag)).toEqual([1, 1]);
    expect(reduce(s, { type: "reply", text: "Again", result: result({ facts: allowed.facts, proposedOutcome: "agreed" }) })).toEqual(s);
    expect(reduce(s, { type: "restart_encounter" })).toEqual(s);
  });
  it("never buys goods on silence or a turn cap, and refuses an unaffordable transaction", () => {
    let s = reduce(start(), { type: "interact", place: "market" });
    s = ticks(s, 27000);
    expect(s.phase).toBe("resolved"); expect(s.bag).toEqual({}); expect(s.walletCents).toBe(4000);
    s = reduce(start(), { type: "interact", place: "market" });
    const market = missionFor(pack, "market")!;
    for (let i = 0; i < hardTurnCap(market) - 1; i++) s = reduce(s, { type: "reply", text: "Ehm", result: result() });
    expect(s.board[0].status).toBe("active");
    s = reduce(s, { type: "reply", text: "Ehm", result: result() });
    expect(s.board[0].status).toBe("failed"); expect(s.bag).toEqual({});
    s = complete({ ...start(), walletCents: 1 }, "market");
    expect(s.board[0].status).toBe("failed"); expect(s.walletCents).toBe(1);
  });
  it("never makes a mission a dead end: an unfinished attempt comes back with the same situation", () => {
    let s = reduce(start(), { type: "interact", place: "market" });
    const first = s.board[0];
    s = ticks(s, 27000);
    expect(s.phase).toBe("resolved");
    const retry = visibleBoard(s).find(r => r.missionId === "market")!;
    expect(retry.status).toBe("available"); expect(retry.attempt).toBe(1); expect(retry.id).not.toBe(first.id);
    expect(retry.parameters).toEqual(first.parameters); expect(retry.complication).toBe(first.complication);
    expect(visibleBoard(s).filter(r => r.missionId === "market")).toHaveLength(1);
    s = reduce(s, { type: "continue" });
    s = complete(s, "market");
    expect(visibleBoard(s).find(r => r.missionId === "market")!.status).toBe("completed");
    expect(Object.keys(s.bag).length).toBeGreaterThan(0);
  });
  it("lets the AI greeting replace the authored opening instead of speaking twice", () => {
    let s = reduce(start(), { type: "interact", place: "market" });
    expect(s.encounter!.lines).toHaveLength(1);
    s = reduce(s, { type: "npc_greeting", result: result({ npcLines: [{ speakerId: "merchant", text: "buongiorno! cosa le do?", translation: "Morning! What can I get you?" }] }) });
    expect(s.encounter!.lines.map(l => l.text)).toEqual(["buongiorno! cosa le do?"]);
    expect(s.encounter!.prompt.text).toBe("buongiorno! cosa le do?");
  });
  it("makes every Italian repair free, counts it, and keeps repeated help separate from task completion", () => {
    let s = reduce(start(), { type: "interact", place: "market" });
    const patience = s.encounter!.patience;
    for (let i = 0; i < 8; i++) s = reduce(s, { type: "reply", text: pack.repairLabels.ask_repeat });
    s = reduce(s, { type: "reply", text: pack.repairLabels.ask_wait });
    s = ticks(s, pack.rules.waitMs);
    expect(s.encounter?.patience).toBe(patience); expect(s.encounter?.turn).toBe(0);
    expect(s.repairMoves).toEqual(["ask_repeat", "ask_wait"]); expect(s.bag).toEqual({});
    expect(s.board[0].facts).toEqual([]);
  });
  it("starts the next day at home with the same wallet, bag and relationships; day, level and relationship gates apply", () => {
    let s = complete(start(), "market");
    s = reduce(s, { type: "continue" }, { type: "end_day" });
    const saved = structuredClone(s);
    s = reduce(s, { type: "next_day" });
    expect(s.day).toBe(2); expect(s.place).toBe(pack.game!.home); expect(s.phase).toBe("exploring");
    expect(s.bag).toEqual(saved.bag); expect(s.walletCents).toBe(saved.walletCents); expect(s.relationships.merchant.meetings).toBe(1);
    expect(s.unlocks).not.toContain("tower-return");
    const advanced = reduce({ ...saved, band: "mid", relationships: { neighbor: { meetings: 1, warmth: 1 } } }, { type: "next_day" });
    expect(advanced.unlocks).toContain("tower-return");
    expect(s.board[0].parameters).not.toEqual(saved.board[0].parameters);
  });
  it("delivers walking events at least two minutes apart, never during conversation, and saves the random stream", () => {
    const p: EpisodePack = { ...pack, game: { ...pack.game!, eventChance: 1, events: [{ id: "test", kind: "notice", text: "A greeting", translation: "" }] } };
    let s = episodeReducer(p, createEpisode(p, 2), { type: "start", name: "A" });
    s = episodeReducer(p, s, { type: "walked" });
    s = ticks(s, 119000, p); expect(s.pendingEvent).toBeNull();
    s = ticks(s, 1000, p); expect(s.pendingEvent).toBe("test");
    s = episodeReducer(p, s, { type: "dismiss_event" });
    s = ticks(s, 119000, p); expect(s.pendingEvent).toBeNull();
    const stationary = episodeReducer(p, s, { type: "stopped" });
    expect(ticks(stationary, 240000, p).pendingEvent).toBeNull();
    const copy = structuredClone(s);
    expect(ticks(copy, 1000, p)).toEqual(ticks(s, 1000, p));
    s = episodeReducer(p, s, { type: "interact", place: "market" });
    s = ticks(s, 20000, p); expect(s.pendingEvent).toBeNull();
    expect(snapshotEpisode(s)).not.toHaveProperty("checkpoint");
  });
  it("keeps every authored Italian mission playable through the same offline/referee boundary", () => {
    for (const mission of pack.game!.missions) {
      const p: EpisodePack = { ...pack, game: { ...pack.game!, missions: [{ ...mission, kind: "story", minDay: 1, relationship: undefined, bands: ["low", "mid", "high"] }] } };
      let state = episodeReducer(p, createEpisode(p, 41), { type: "start", name: "Farzin" });
      state = complete(state, mission.id, p);
      expect(state.board[0].status, mission.id).toBe("completed");
      expect(state.walletCents).toBeGreaterThanOrEqual(0);
    }
  });
  it("runs a different city's character, mission, ids and economy through the same referee", () => {
    const p = berlinEpisodeFixture;
    let s = episodeReducer(p, createEpisode(p, 9), { type: "start", name: "Ada" });
    s = complete(s, "brot", p);
    expect(s.encounter?.prompt.speaker).toBe("anja"); expect(s.encounter?.prompt.text).toBe("Danke!");
    expect(s.walletCents).toBe(750); expect(s.bag).toEqual({ Brot: 1 });
    expect(episodeReducer(pack, s, { type: "continue" })).toBe(s);
  });
});
