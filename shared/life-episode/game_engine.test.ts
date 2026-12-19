import { describe, expect, it } from "vitest";
import { ACTIVE_DAY_DURATION_MS, DAY_START_MINUTES, clockMinutesFromActiveMs, formatGameClock, venueOpenAtMinutes } from "./clock";
import { activeMissionFor, createLifeGame, learnerDaySeed, lifeGameReducer, missionPermissionsFor } from "./game_engine";
import type { LifeGameEvent, LifeTurnResult } from "./game_model";
import { createWorldNavigation, findVenueApproachPoint } from "./navigation";
import { italianWorld } from "./packs/italian_world";
import type { LifeWorldPack } from "./world_pack";

const pack: LifeWorldPack = { ...italianWorld, rules: { ...italianWorld.rules, callChance: 0 } };
const nav = createWorldNavigation(pack);
const seed = learnerDaySeed("learner", pack.id, 1);
const turnResult = (speakerId: string, overrides: Partial<LifeTurnResult> = {}): LifeTurnResult => ({
  npcLines: [{ speakerId, text: "Va bene.", translation: "All right." }],
  learnerMove: "confirm", facts: [], proposedOutcome: null, npcMood: "warm", languageNote: null, ...overrides,
});

function game(world: LifeWorldPack = pack, started = true) {
  let state = createLifeGame(world, seed, 3);
  const api = {
    get state() { return state; },
    send(event: LifeGameEvent) { state = lifeGameReducer(world, state, event); },
    walk(placeId: string) {
      const venue = world.venues.find(v => v.id === placeId)!;
      for (const position of nav.route(state.playerPos, findVenueApproachPoint(nav, venue)!)) this.send({ type: "move_to", position });
      expect(state.placeId).toBe(placeId);
    },
    reply(text: string, result: Partial<LifeTurnResult> = {}) {
      const dialogue = state.dialogue!;
      this.send({ type: "reply", dialogueId: dialogue.id, turn: dialogue.turn, text, result: turnResult(dialogue.characterId, result) });
    },
  };
  if (started) api.send({ type: "start", name: "Alex" });
  return api;
}

describe("Life game engine invariants", () => {
  it("advances the active day from 08:00 to 23:00, holds an open dialogue until close, and resets on rest", () => {
    const play = game(pack, false);
    const intro = play.state;
    play.send({ type: "tick", ms: 30_000 });
    expect(play.state).toBe(intro);
    play.send({ type: "start", name: "Alex" });
    play.walk("bar_aurora");
    play.send({ type: "open_free_talk", characterId: "matteo" });
    play.send({ type: "tick", ms: ACTIVE_DAY_DURATION_MS });
    expect(play.state).toMatchObject({ phase: "dialogue", dayMinutes: 23 * 60, activeDayMs: ACTIVE_DAY_DURATION_MS, totalActiveMs: ACTIVE_DAY_DURATION_MS });
    play.send({ type: "close_dialogue" });
    const summary = play.state;
    expect(summary.phase).toBe("day_summary");
    play.send({ type: "tick", ms: 30_000 });
    expect(play.state).toBe(summary);
    play.send({ type: "rest_new_day" });
    expect(play.state).toMatchObject({ day: 2, phase: "exploring", dayMinutes: DAY_START_MINUTES, activeDayMs: 0, totalActiveMs: ACTIVE_DAY_DURATION_MS });
    expect(formatGameClock(clockMinutesFromActiveMs(23 * 60, 120_000))).toBe("00:00");
  });

  it("gates mission completion on stage facts and valid outcomes, charges once, and carries items into the next day", () => {
    const play = game();
    const run = play.state.board[0];
    const openingWallet = play.state.walletCents;
    expect(lifeGameReducer(pack, play.state, { type: "open_mission_dialogue", missionId: run.missionId })).toBe(play.state);
    play.walk("mercato");
    play.send({ type: "open_mission_dialogue", missionId: run.missionId });
    expect(activeMissionFor(pack, play.state)?.id).toBe(run.missionId);
    play.reply("Vorrei delle verdure.", { facts: ["produce_requested", "price_agreed", "invented_fact"], proposedOutcome: "agreed" });
    expect(play.state.dialogue).toMatchObject({ run: { facts: ["produce_requested"] }, stageIndex: 0 });
    play.reply("Mezzo chilo e un mazzetto.", { facts: ["quantity_given", "herb_requested"], proposedOutcome: "agreed" });
    expect(missionPermissionsFor(pack, play.state)).toEqual({ facts: ["price_agreed"], outcomes: ["agreed"], cast: ["rita"] });
    play.reply("Va bene il prezzo.", { facts: ["price_agreed"], proposedOutcome: "different_outcome" });
    expect(play.state.walletCents).toBe(openingWallet);
    play.reply("Sì, confermo.", { proposedOutcome: "agreed" });
    const completed = play.state;
    expect(completed).toMatchObject({ walletCents: openingWallet - run.costCents, completedMissionIdsToday: [run.missionId] });
    expect(Object.keys(completed.bag)).toEqual([run.parameters.produce, run.parameters.herb]);
    play.reply("Sì, confermo.", { proposedOutcome: "agreed" });
    expect(play.state).toBe(completed);
    play.send({ type: "close_dialogue" });
    play.walk("casa");
    play.send({ type: "rest_new_day" });
    expect(play.state).toMatchObject({ day: 2, bag: completed.bag, walletCents: completed.walletCents, completedMissionIdsToday: [] });
  });

  it("enforces funds at mission checkout and shops, caps shifts to one per day, and unpacks only groceries at home", () => {
    const play = game({ ...pack, rules: { ...pack.rules, initialWalletCents: 0 } });
    const { missionId } = play.state.board[0];
    play.walk("mercato");
    play.send({ type: "open_mission_dialogue", missionId });
    play.reply("Pomodori e basilico.", { facts: ["produce_requested", "quantity_given", "herb_requested"], proposedOutcome: "agreed" });
    play.reply("Va bene.", { facts: ["price_agreed"], proposedOutcome: "agreed" });
    expect(play.state).toMatchObject({ walletCents: 0, bag: {}, completedMissionIdsToday: [], notice: pack.notices.insufficientFunds });
    expect(play.state.board[0].status).toBe("available");
    play.send({ type: "close_dialogue" });

    play.walk("alimentari");
    play.send({ type: "buy_item", itemId: "pane" });
    expect(play.state).toMatchObject({ walletCents: 0, bag: {}, notice: pack.notices.insufficientFunds });
    play.walk("bar_aurora");
    play.send({ type: "work_shift" });
    const afterShift = play.state;
    play.send({ type: "work_shift" });
    expect(play.state).toBe(afterShift);
    play.send({ type: "buy_item", itemId: "espresso" });
    play.walk("alimentari");
    play.send({ type: "buy_item", itemId: "pane" });
    play.send({ type: "tick", ms: (21 * 60 - DAY_START_MINUTES) * 2_000 });
    const afterHours = play.state;
    play.send({ type: "buy_item", itemId: "pane" });
    expect(play.state).toBe(afterHours);
    expect(venueOpenAtMinutes(pack.venues.find(v => v.id === "alimentari")!, 20 * 60 + 30)).toBe(false);
    play.walk("casa");
    play.send({ type: "unpack_groceries" });
    expect(play.state.bag).toEqual({ espresso: { label: "Espresso", count: 1 } });
    expect(play.state.pantry).toEqual({ pane: { label: "Pane", count: 1 } });
  });

  it("rejects stale or duplicate dialogue replies and strips foreign speakers", () => {
    const play = game();
    play.walk("bar_aurora");
    play.send({ type: "open_free_talk", characterId: "matteo" });
    const oldId = play.state.dialogue!.id;
    play.send({ type: "close_dialogue" });
    play.send({ type: "open_free_talk", characterId: "matteo" });
    const original = play.state;
    const reply = { type: "reply" as const, dialogueId: oldId, turn: 0, text: "Ciao!", result: turnResult("rita") };
    play.send(reply);
    expect(play.state).toBe(original);
    const dialogueId = original.dialogue!.id;
    play.send({ ...reply, dialogueId });
    const afterReply = play.state;
    play.send({ ...reply, dialogueId });
    play.send({ type: "npc_greeting", dialogueId, result: turnResult("matteo") });
    expect(play.state).toBe(afterReply);
    expect(play.state.dialogue?.lines.map(line => line.speakerId)).toEqual(["matteo", "learner"]);
  });
});
