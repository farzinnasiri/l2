import { describe, expect, it } from "vitest";
import {
  ACTIVE_DAY_DURATION_MS, DAY_START_MINUTES, characterVenueAtTime, clockMinutesFromActiveMs,
  formatGameClock, lightingForMinutes, timeSlotForMinutes, timeSlotLabel, venueOpenAtMinutes,
} from "./clock";
import { activeMissionFor, characterAtPlace, createLifeGame, learnerDaySeed, lifeGameReducer, missionPermissionsFor } from "./game-engine";
import type { LifeGameEvent, LifeTurnResult } from "./game-model";
import { createWorldNavigation, findVenueApproachPoint, flowingTrail } from "./navigation";
import { lifeWorldPackById, lifeWorldPackForLanguage } from "./packs";
import { italianWorld } from "./packs/italian-world";
import type { LifePoint, LifeWorldPack } from "./world-pack";

const pack: LifeWorldPack = { ...italianWorld, rules: { ...italianWorld.rules, callChance: 0 } };
const nav = createWorldNavigation(pack);
const seed = learnerDaySeed("learner", pack.id, 1);

function game(world: LifeWorldPack = pack, daySeed = seed) {
  let state = createLifeGame(world, daySeed, 3);
  return {
    get state() { return state; },
    send(event: LifeGameEvent) { state = lifeGameReducer(world, state, event); },
    walk(placeId: string) {
      const venue = world.venues.find(venue => venue.id === placeId)!;
      const route = nav.route(state.playerPos, findVenueApproachPoint(nav, venue)!);
      for (const position of route) this.send({ type: "move_to", position });
      expect(state.placeId).toBe(placeId);
    },
    reply(text: string, result: Partial<LifeTurnResult> = {}) {
      const dialogue = state.dialogue!;
      this.send({
        type: "reply", dialogueId: dialogue.id, turn: dialogue.turn, text,
        result: turnResult(dialogue.characterId, result),
      });
    },
  };
}

function turnResult(characterId: string, overrides: Partial<LifeTurnResult> = {}): LifeTurnResult {
  return {
    npcLines: [{ speakerId: characterId, text: "Va bene.", translation: "All right." }],
    learnerMove: "confirm", facts: [], proposedOutcome: null, npcMood: "warm", languageNote: null,
    ...overrides,
  };
}

function start(world: LifeWorldPack = pack, daySeed = seed) {
  const play = game(world, daySeed);
  play.send({ type: "start", name: "Alex" });
  return play;
}

function expectClearPath(from: LifePoint, path: readonly LifePoint[], to: LifePoint) {
  expect(path.at(-1)).toEqual(to);
  for (let index = 0; index < path.length; index++) {
    expect(nav.segmentClear(index === 0 ? from : path[index - 1], path[index])).toBe(true);
  }
}

describe("Borgo delle Tessere", () => {
  it("connects every quarter, venue and scheduled character location through walkable approaches", () => {
    expect(lifeWorldPackById(pack.id)).toBe(italianWorld);
    expect(lifeWorldPackForLanguage("it-IT")).toBe(italianWorld);
    expect(lifeWorldPackForLanguage("fr")).toBeUndefined();
    expect([pack.width, pack.height, pack.quarters.length, pack.venues.length]).toEqual([4600, 3200, 5, 11]);
    const approaches = new Map(pack.venues.map(venue => [venue.id, findVenueApproachPoint(nav, venue)]));
    for (const venue of pack.venues) {
      expect(approaches.get(venue.id), venue.id).toEqual(venue.entrance);
      expect(pack.quarters.some(quarter => quarter.id === venue.quarterId)).toBe(true);
    }
    for (const character of pack.characters) {
      for (const placeId of Object.values(character.schedule)) {
        expect(approaches.get(placeId), `${character.id} at ${placeId}`).toBeTruthy();
      }
    }
    for (const a of [pack.spawn, ...approaches.values()]) {
      for (const b of approaches.values()) expectClearPath(a!, nav.route(a!, b!), b!);
    }
  });

  it("routes around the fountain and keeps the curved trail clear for the full player body", () => {
    const a = { x: 1930, y: 1080 };
    const b = { x: 2440, y: 1080 };
    expect(nav.segmentClear(a, b)).toBe(false);
    expect(nav.clear({ x: 2190, y: 1080 })).toBe(false);
    const route = nav.route(a, b);
    expect(route.length).toBeGreaterThan(1);
    expectClearPath(a, route, b);
    const trail = flowingTrail([a, ...route], nav.segmentClear);
    expect(trail.length).toBeGreaterThan(route.length + 1);
    expect(trail[0]).toEqual(a);
    expectClearPath(a, trail.slice(1), b);
    expect(nav.move(a, { x: b.x - a.x, y: 0 }).x).toBeLessThan(2190);
    expect(nav.route(a, { x: -1, y: 250 })).toEqual([]);
  });

  it("gives every physical mission a time when its venue is open and its character is there", () => {
    expect(new Set(pack.missions.map(mission => mission.placeId))).toEqual(new Set(pack.venues.map(venue => venue.id)));
    for (const mission of pack.missions.filter(mission => mission.kind !== "event")) {
      const venue = pack.venues.find(venue => venue.id === mission.placeId)!;
      const character = pack.characters.find(character => character.id === mission.characterId)!;
      const playable = Array.from({ length: 90 }, (_, index) => DAY_START_MINUTES + index * 10).some(minutes => {
        const slot = timeSlotForMinutes(minutes);
        return (!mission.timeSlots || mission.timeSlots.includes(slot)) &&
          venueOpenAtMinutes(venue, minutes) && characterVenueAtTime(character, slot) === venue.id;
      });
      expect(playable, mission.id).toBe(true);
    }
  });
});

describe("The active game day", () => {
  it("advances from 08:00 to 23:00 in thirty active minutes, then waits for rest", () => {
    const play = game();
    const intro = play.state;
    play.send({ type: "tick", ms: 30_000 });
    expect(play.state).toBe(intro);
    play.send({ type: "start", name: "Alex" });
    play.send({ type: "tick", ms: 30_000 });
    expect(formatGameClock(play.state.dayMinutes)).toBe("08:15");
    play.send({ type: "tick", ms: ACTIVE_DAY_DURATION_MS - 30_000 });
    expect(play.state).toMatchObject({ day: 1, phase: "day_summary", activeDayMs: 1_800_000, totalActiveMs: 1_800_000 });
    expect(formatGameClock(play.state.dayMinutes)).toBe("23:00");
    const summary = play.state;
    play.send({ type: "tick", ms: 30_000 });
    expect(play.state).toBe(summary);
    play.send({ type: "rest_new_day" });
    expect(play.state).toMatchObject({ day: 2, phase: "exploring", dayMinutes: DAY_START_MINUTES, activeDayMs: 0, totalActiveMs: 1_800_000 });
    expect(formatGameClock(clockMinutesFromActiveMs(23 * 60, 120_000))).toBe("00:00");
  });

  it("changes the schedule at the exact time boundaries and blends the lighting across each one", () => {
    const boundaries = [
      [360, "night", "morning"], [690, "morning", "afternoon"],
      [1020, "afternoon", "evening"], [1230, "evening", "night"],
    ] as const;
    for (const [minutes, before, after] of boundaries) {
      const a = lightingForMinutes(minutes - 0.01);
      const b = lightingForMinutes(minutes);
      expect([a.phase, b.phase]).toEqual([before, after]);
      for (const key of ["ambientAlpha", "lampGlow", "warmWindowAlpha"] as const) {
        expect(Math.abs(a[key] - b[key])).toBeLessThan(0.0001);
      }
    }
    expect(timeSlotLabel("evening", "it-IT")).toBe("Tramonto");
    expect(lightingForMinutes(1380).lampGlow).toBeGreaterThan(lightingForMinutes(480).lampGlow);
    expect(lightingForMinutes(1440)).toEqual(lightingForMinutes(0));

    const play = start();
    play.walk("mercato");
    expect(characterAtPlace(pack, play.state, "chiara")).toBe(true);
    play.send({ type: "tick", ms: (690 - DAY_START_MINUTES) * 2_000 });
    expect(characterAtPlace(pack, play.state, "chiara")).toBe(false);
    play.walk("bar_aurora");
    expect(characterAtPlace(pack, play.state, "chiara")).toBe(true);
    play.send({ type: "tick", ms: (1020 - 690) * 2_000 });
    expect(characterAtPlace(pack, play.state, "chiara")).toBe(false);
    play.walk("lungofiume");
    expect(characterAtPlace(pack, play.state, "chiara")).toBe(true);
  });

  it("keeps a conversation open at closing time and shows the summary after it closes", () => {
    const play = start();
    play.walk("bar_aurora");
    play.send({ type: "open_free_talk", characterId: "matteo" });
    play.send({ type: "tick", ms: ACTIVE_DAY_DURATION_MS });
    expect(play.state).toMatchObject({ phase: "dialogue", dayMinutes: 23 * 60, activeDayMs: ACTIVE_DAY_DURATION_MS });
    play.send({ type: "close_dialogue" });
    expect(play.state.phase).toBe("day_summary");
  });

  it("pauses for incoming calls, can answer Davide remotely, and keeps call missions off the daily board", () => {
    const calls = { ...pack, rules: { ...pack.rules, callChance: 1 } };
    const play = start(calls);
    const interval = calls.rules.callIntervalMs;
    const originalBoard = play.state.board;
    play.send({ type: "tick", ms: interval });
    expect(play.state).toMatchObject({ phase: "ringing", activeDayMs: interval, pendingCall: { characterId: "davide" } });
    play.send({ type: "tick", ms: calls.rules.ringMs });
    expect(play.state).toMatchObject({ phase: "exploring", activeDayMs: interval, pendingCall: null });
    play.walk("farmacia");
    play.send({ type: "tick", ms: interval });
    play.send({ type: "answer_call", eventId: "davide-delivery" });
    expect(play.state.dialogue).toMatchObject({ mode: "mission", channel: "phone", characterId: "davide", placeId: "farmacia" });
    play.reply("Le dispiace ripetere?", { learnerMove: "ask_repeat", facts: ["name_given", "delivery_place_confirmed"], proposedOutcome: "agreed" });
    expect(play.state.dialogue?.repairMoves).toEqual(["ask_repeat"]);
    expect(play.state.completedMissionIdsToday).toEqual([]);
    play.reply("Sono Alex, lasci lì il pacco.", { facts: ["name_given", "delivery_place_confirmed"], proposedOutcome: "agreed" });
    expect(play.state.completedMissionIdsToday).toEqual(["courier-call"]);
    expect(play.state.board).toEqual(originalBoard);
    play.send({ type: "close_dialogue" });
    play.send({ type: "tick", ms: interval });
    expect(play.state.pendingCall?.missionId).not.toBe("courier-call");
  });
});

describe("Life missions and free talk", () => {
  it.each([
    { missionId: "pizzeria_menu_water", venueId: "pizzeria", characterId: "gennaro", openAfterMs: 420_000 },
    { missionId: "morning_states_chat", venueId: "bar_aurora", characterId: "matteo", openAfterMs: 0 },
  ])("walks to and opens $missionId during its exchange window", ({ missionId, venueId, characterId, openAfterMs }) => {
    const play = start();
    for (let day = 1; day < 24 && !play.state.board.some(run => run.missionId === missionId); day++) {
      play.send({ type: "rest_new_day" });
    }
    const venue = pack.venues.find(venue => venue.id === venueId)!;
    expectClearPath(play.state.playerPos, nav.route(play.state.playerPos, venue.entrance), venue.entrance);
    play.walk(venueId);
    if (openAfterMs) {
      play.send({ type: "open_mission_dialogue", missionId });
      expect(play.state.dialogue).toBeNull();
      play.send({ type: "tick", ms: openAfterMs });
    }
    play.send({ type: "open_mission_dialogue", missionId });
    expect(play.state.dialogue).toMatchObject({ mode: "mission", characterId, run: { missionId } });
  });

  it("deals a seeded story and two rotating venues, independently of the prior day's call checks", () => {
    const firstBoard = start().state.board;
    expect(start().state.board).toEqual(firstBoard);
    expect(firstBoard).toHaveLength(3);
    expect(pack.missions.find(mission => mission.id === firstBoard[0].missionId)?.kind).toBe("story");
    const play = start();
    play.send({ type: "rest_new_day" });
    expect(play.state.board).toHaveLength(3);
    expect(play.state.board[0].id).toBe(`2:${firstBoard[0].missionId}`);
    expect(play.state.board.slice(1).every(run => !firstBoard.some(previous => previous.missionId === run.missionId))).toBe(true);
    const withCalls = start(italianWorld);
    withCalls.send({ type: "tick", ms: italianWorld.rules.callIntervalMs * 2 });
    if (withCalls.state.pendingCall) withCalls.send({ type: "dismiss_call", eventId: withCalls.state.pendingCall.eventId });
    withCalls.send({ type: "rest_new_day" });
    expect(withCalls.state.board).toEqual(play.state.board);
  });

  it("completes the market only after stage facts and a valid outcome, applies the purchase once, and carries it into the next day", () => {
    const play = start();
    const run = play.state.board[0];
    const openingWallet = play.state.walletCents;
    expect(lifeGameReducer(pack, play.state, { type: "open_mission_dialogue", missionId: run.missionId })).toBe(play.state);
    play.walk("mercato");
    play.send({ type: "open_mission_dialogue", missionId: run.missionId });
    expect(activeMissionFor(pack, play.state)?.id).toBe(run.missionId);
    const prior = play.state;
    play.reply("Vorrei delle verdure.", { facts: ["produce_requested", "price_agreed", "invented_fact"], proposedOutcome: "agreed" });
    expect(play.state.dialogue).toMatchObject({ run: { facts: ["produce_requested"] }, stageIndex: 0 });
    expect(prior.dialogue).toMatchObject({ run: { facts: [] }, turn: 0 });
    play.reply("Mezzo chilo e un mazzetto, grazie.", { facts: ["quantity_given", "herb_requested"], proposedOutcome: "agreed" });
    expect(missionPermissionsFor(pack, play.state)).toEqual({ facts: ["price_agreed"], outcomes: ["agreed"], cast: ["rita"] });
    play.reply("Va bene il prezzo.", { facts: ["price_agreed"], proposedOutcome: "different_outcome" });
    expect(play.state.walletCents).toBe(openingWallet);
    play.reply("Sì, confermo.", { proposedOutcome: "agreed" });
    const completed = play.state;
    expect(completed.walletCents).toBe(openingWallet - run.costCents);
    expect(completed.board[0].status).toBe("completed");
    expect(completed.completedMissionIdsToday).toEqual([run.missionId]);
    expect(Object.keys(completed.bag)).toEqual([run.parameters.produce, run.parameters.herb]);
    play.reply("Sì, confermo.", { proposedOutcome: "agreed" });
    expect(play.state).toBe(completed);
    play.send({ type: "close_dialogue" });
    play.walk("casa");
    play.send({ type: "rest_new_day" });
    expect(play.state.day).toBe(2);
    expect(play.state.bag).toEqual(completed.bag);
    expect(play.state.walletCents).toBe(completed.walletCents);
    expect(play.state.completedMissionIdsToday).toEqual([]);
  });

  it("supports off-mission conversation with every character and grows familiarity across meetings", () => {
    const play = start();
    const board = play.state.board;
    for (const character of pack.characters) {
      play.walk(character.schedule.morning);
      play.send({ type: "open_free_talk", characterId: character.id });
      expect(play.state.dialogue).toMatchObject({ mode: "free_talk", characterId: character.id });
      expect(activeMissionFor(pack, play.state)).toBeUndefined();
      play.reply("Come va?", { facts: ["price_agreed"], proposedOutcome: "agreed" });
      play.send({ type: "close_dialogue" });
    }
    expect(play.state.freeTalkTurnsToday).toBe(pack.characters.length);
    expect(play.state.board).toBe(board);
    expect(play.state.completedMissionIdsToday).toEqual([]);
    expect(play.state.relationships.chiara).toEqual({ meetings: 1, familiarity: "recognized", warmth: 1 });

    play.walk("mercato");
    const note = { learnerSaid: "Come vai?", better: "Come va?", why: "Use the impersonal expression." };
    for (let meeting = 2; meeting <= 6; meeting++) {
      play.send({ type: "open_free_talk", characterId: "chiara" });
      play.reply(meeting === 2 ? "Come vai?" : "Come va?", { languageNote: note });
      play.send({ type: "close_dialogue" });
    }
    expect(play.state.relationships.chiara).toEqual({ meetings: 6, familiarity: "friend", warmth: 6 });
    expect(play.state.notes).toEqual([note]);
    expect(play.state.freeTalkTurnsToday).toBe(pack.characters.length + 5);
    play.walk("casa");
    play.send({ type: "rest_new_day" });
    expect(play.state.freeTalkTurnsToday).toBe(0);
    expect(play.state.notes).toEqual([note]);
    expect(play.state.relationships.chiara.familiarity).toBe("friend");
  });

  it("keeps a mission retryable if the learner cannot pay at checkout", () => {
    const poorPack = { ...pack, rules: { ...pack.rules, initialWalletCents: 0 } };
    const play = start(poorPack);
    const { missionId } = play.state.board[0];
    play.walk("mercato");
    play.send({ type: "open_mission_dialogue", missionId });
    play.reply("Vorrei mezzo chilo di pomodori e del basilico.", {
      facts: ["produce_requested", "quantity_given", "herb_requested"], proposedOutcome: "agreed",
    });
    play.reply("Sì, va bene.", { facts: ["price_agreed"], proposedOutcome: "agreed" });
    expect(play.state).toMatchObject({ walletCents: 0, bag: {}, completedMissionIdsToday: [], notice: pack.notices.insufficientFunds });
    expect(play.state.board[0].status).toBe("available");
    play.send({ type: "close_dialogue" });
    play.walk("bar_aurora");
    play.send({ type: "work_shift" });
    play.walk("mercato");
    play.send({ type: "open_mission_dialogue", missionId });
    expect(play.state.dialogue).toMatchObject({ mode: "mission", stageIndex: 0, run: { missionId, facts: [] } });
  });

  it("ignores stale dialogue responses and keeps other characters out of an exchange", () => {
    const play = start();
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
    expect(play.state.freeTalkTurnsToday).toBe(1);
  });

  it("enforces venue hours and funds, credits only one shift per day, and unpacks only groceries at home", () => {
    const poorPack = { ...pack, rules: { ...pack.rules, initialWalletCents: 0 } };
    const play = start(poorPack);
    play.walk("alimentari");
    play.send({ type: "buy_item", itemId: "pane" });
    expect(play.state).toMatchObject({ walletCents: 0, bag: {}, notice: pack.notices.insufficientFunds });
    play.walk("bar_aurora");
    play.send({ type: "work_shift" });
    const afterShift = play.state;
    play.send({ type: "work_shift" });
    expect(play.state).toBe(afterShift);
    expect(afterShift.walletCents).toBe(900);
    play.send({ type: "buy_item", itemId: "espresso" });
    play.walk("alimentari");
    play.send({ type: "buy_item", itemId: "pane" });
    expect(play.state.walletCents).toBe(570);
    const beforeUnpack = play.state;
    play.send({ type: "unpack_groceries" });
    expect(play.state).toBe(beforeUnpack);
    play.send({ type: "tick", ms: (21 * 60 - DAY_START_MINUTES) * 2_000 });
    const afterHours = play.state;
    play.send({ type: "buy_item", itemId: "pane" });
    expect(play.state).toBe(afterHours);
    const grocer = pack.venues.find(venue => venue.id === "alimentari")!;
    expect(venueOpenAtMinutes(grocer, 20 * 60 + 29)).toBe(true);
    expect(venueOpenAtMinutes(grocer, 20 * 60 + 30)).toBe(false);
    play.walk("casa");
    play.send({ type: "unpack_groceries" });
    expect(play.state.bag).toEqual({ espresso: { label: "Espresso", count: 1 } });
    expect(play.state.pantry).toEqual({ pane: { label: "Pane", count: 1 } });
    play.send({ type: "rest_new_day" });
    expect(play.state.workedShiftToday).toBe(false);
    expect(play.state.pantry.pane.count).toBe(1);
  });
});
