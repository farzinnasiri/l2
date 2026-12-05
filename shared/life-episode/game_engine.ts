import {
  ACTIVE_DAY_DURATION_MS, DAY_START_MINUTES, characterVenueAtTime, clockMinutesFromActiveMs,
  timeSlotForMinutes, venueOpenAtMinutes,
} from "./clock";
import type {
  LifeDialogueSession, LifeGameEvent, LifeGameState, LifeMissionRun, LifeRelationship, LifeTurnResult,
} from "./game_model";
import { LIFE_VENUE_REACH, distance, isWorldSegmentWalkable } from "./navigation";
import {
  LIFE_REPAIR_MOVES, type LifeMissionDefinition, type LifePoint, type LifeRepairMove, type LifeText,
  type LifeWorldPack,
} from "./world_pack";

const FAMILIARITY: readonly LifeRelationship["familiarity"][] = ["stranger", "recognized", "regular", "friend"];
const MAX_DIALOGUE_LINES = 24;
const MAX_NOTES = 60;

export function learnerDaySeed(learner: string, packId: string, day: number): number {
  let seed = 2166136261;
  for (const char of `${learner}:${packId}:${day}`) seed = Math.imul(seed ^ char.codePointAt(0)!, 16777619);
  return seed >>> 0 || 1;
}

function draw(state: LifeGameState): number {
  let seed = state.rng || 1;
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  state.rng = seed >>> 0;
  return state.rng / 4294967296;
}

function choose<T>(state: LifeGameState, options: readonly T[]): T | undefined {
  return options.length ? options[Math.floor(draw(state) * options.length)] : undefined;
}

const missionFor = (pack: LifeWorldPack, id: string | null) => pack.missions.find(mission => mission.id === id);
const venueFor = (pack: LifeWorldPack, id: string) => pack.venues.find(venue => venue.id === id);
const characterFor = (pack: LifeWorldPack, id: string) => pack.characters.find(character => character.id === id);

function makeRun(state: LifeGameState, mission: LifeMissionDefinition): LifeMissionRun {
  let costCents = 0;
  const parameters = Object.fromEntries(Object.entries(mission.parameters).flatMap(([key, options]) => {
    const option = choose(state, options);
    if (option === undefined) return [];
    if (typeof option === "string") return [[key, option]];
    costCents += option.costCents;
    return [[key, option.text]];
  }));
  return {
    id: `${state.day}:${mission.id}`, missionId: mission.id, status: "available", parameters,
    costCents, facts: [], outcome: null,
  };
}

function dealBoard(pack: LifeWorldPack, state: LifeGameState, previous: readonly LifeMissionRun[] = []) {
  const previousIds = new Set(previous.map(run => run.missionId));
  const stories = pack.missions.filter(mission => mission.kind === "story");
  const story = choose(state, stories.filter(mission => !previousIds.has(mission.id))) ?? choose(state, stories);
  const missions = story ? [story] : [];
  const sides = pack.missions.filter(mission => mission.kind === "side");
  for (let slot = 0; slot < 2; slot++) {
    const remaining = sides.filter(mission => !missions.includes(mission));
    const fresh = remaining.filter(mission => !previousIds.has(mission.id));
    const spread = fresh.filter(mission => missions.every(picked => picked.placeId !== mission.placeId));
    const side = choose(state, spread) ?? choose(state, fresh) ?? choose(state, remaining);
    if (side) missions.push(side);
  }
  state.board = missions.map(mission => makeRun(state, mission));
  state.selectedMissionId = state.board[0]?.missionId ?? null;
}

export function createLifeGame(pack: LifeWorldPack, seed: number, proficiency = 1): LifeGameState {
  const state: LifeGameState = {
    packId: pack.id, language: pack.language,
    day: 1, dayMinutes: DAY_START_MINUTES, activeDayMs: 0, totalActiveMs: 0,
    name: "", avatar: "male", band: proficiency <= 2 ? "low" : proficiency <= 4 ? "mid" : "high",
    phase: "intro", playerPos: { ...pack.spawn }, placeId: pack.homeId,
    walletCents: pack.rules.initialWalletCents, bag: {}, pantry: {}, board: [], selectedMissionId: null,
    relationships: {}, moods: {}, pendingCall: null, dialogue: null, notes: [],
    completedMissionIdsToday: [], freeTalkTurnsToday: 0, workedShiftToday: false,
    seed: seed >>> 0 || 1, rng: seed >>> 0 || 1, revision: 0, notice: "",
  };
  dealBoard(pack, state);
  return state;
}

export function interpolateLifeText(text: string, parameters: Readonly<Record<string, string>>, name: string): string {
  return text.replace(/\{([^}]+)\}/g, (token, key: string) => {
    if (key === "name") return name;
    return Object.hasOwn(parameters, key) ? parameters[key] : token;
  });
}

function missionLine(state: LifeGameState, mission: LifeMissionDefinition, run: LifeMissionRun, line: LifeText) {
  return {
    speakerId: mission.characterId,
    text: interpolateLifeText(line.text, run.parameters, state.name),
    translation: interpolateLifeText(line.translation, run.parameters, state.name),
  };
}

export function activeMissionFor(pack: LifeWorldPack, state: LifeGameState) {
  if (state.dialogue?.mode === "free_talk") return undefined;
  return missionFor(pack, state.dialogue?.run.missionId ?? state.selectedMissionId);
}

export function missionPermissionsFor(pack: LifeWorldPack, state: LifeGameState) {
  const dialogue = state.dialogue;
  if (!dialogue) return { facts: [], outcomes: [], cast: [] };
  const stage = dialogue.mode === "mission" && dialogue.run.status === "available"
    ? activeMissionFor(pack, state)?.stages[dialogue.stageIndex]
    : undefined;
  return { facts: stage?.facts ?? [], outcomes: stage?.outcomes ?? [], cast: [dialogue.characterId] };
}

export function characterAtPlace(pack: LifeWorldPack, state: LifeGameState, characterId: string): boolean {
  const character = characterFor(pack, characterId);
  return !!character && characterVenueAtTime(character, timeSlotForMinutes(state.dayMinutes)) === state.placeId;
}

function placeAt(pack: LifeWorldPack, position: LifePoint): string {
  let closest = "";
  let range = LIFE_VENUE_REACH;
  for (const venue of pack.venues) {
    const gap = distance(position, venue.entrance);
    if (gap <= range && isWorldSegmentWalkable(pack, position, venue.entrance)) {
      closest = venue.id;
      range = gap;
    }
  }
  return closest;
}

function beginDialogue(state: LifeGameState, characterId: string, channel: LifeDialogueSession["channel"]) {
  state.phase = "dialogue";
  state.notice = "";
  return {
    id: `${state.day}:${state.revision}`, characterId, channel, placeId: state.placeId,
    greeted: false, turn: 0, situation: null, repairMoves: [],
  };
}

function beginMission(
  state: LifeGameState, mission: LifeMissionDefinition, run: LifeMissionRun, channel: LifeDialogueSession["channel"],
) {
  state.dialogue = {
    ...beginDialogue(state, mission.characterId, channel), mode: "mission", stageIndex: 0, stageFacts: [], run,
    lines: [missionLine(state, mission, run, mission.stages[0].opening)],
  };
}

function closeDialogue(state: LifeGameState) {
  state.dialogue = null;
  state.phase = state.activeDayMs >= ACTIVE_DAY_DURATION_MS ? "day_summary" : "exploring";
}

function updateRelationship(state: LifeGameState, characterId: string, meeting: boolean, mood: LifeTurnResult["npcMood"]) {
  const current = Object.hasOwn(state.relationships, characterId) ? state.relationships[characterId] : undefined;
  const meetings = (current?.meetings ?? 0) + Number(meeting);
  const familiarity = FAMILIARITY[meetings >= 6 ? 3 : meetings >= 3 ? 2 : meetings >= 1 ? 1 : 0];
  const change = mood === "impatient" ? -1 : mood === "confused" ? 0 : 1;
  const warmth = Math.max(-10, Math.min(10, (current?.warmth ?? 0) + change));
  state.relationships = { ...state.relationships, [characterId]: { meetings, familiarity, warmth } };
  state.moods = { ...state.moods, [characterId]: mood };
}

function npcLines(dialogue: LifeDialogueSession, result: LifeTurnResult) {
  return result.npcLines.filter(line => line.speakerId === dialogue.characterId && line.text.trim()).slice(0, 3)
    .map(({ speakerId, text, translation }) => ({ speakerId, text: text.slice(0, 450), translation: translation.slice(0, 500) }));
}

function addItem(state: LifeGameState, itemId: string, label: string, count: number) {
  const previous = Object.hasOwn(state.bag, itemId) ? state.bag[itemId].count : 0;
  state.bag = { ...state.bag, [itemId]: { label, count: previous + count } };
}

function nextMissionStage(pack: LifeWorldPack, state: LifeGameState, result: LifeTurnResult) {
  const dialogue = state.dialogue;
  if (dialogue?.mode !== "mission") return;
  const mission = activeMissionFor(pack, state);
  const stage = mission?.stages[dialogue.stageIndex];
  if (!mission || !stage) return;
  const { run } = dialogue;
  const stageFacts = [...new Set([...dialogue.stageFacts, ...result.facts.filter(fact => stage.facts.includes(fact))])];
  const facts = [...new Set([...run.facts, ...stageFacts])];
  state.dialogue = { ...dialogue, stageFacts, run: { ...run, facts } };
  if (!result.proposedOutcome || !stage.outcomes.includes(result.proposedOutcome) ||
      !stage.requiredFacts.every(fact => stageFacts.includes(fact))) return;

  const next = mission.stages[dialogue.stageIndex + 1];
  if (next) {
    state.dialogue.stageIndex++;
    state.dialogue.stageFacts = [];
    state.dialogue.lines = [...dialogue.lines, missionLine(state, mission, run, next.opening)].slice(-MAX_DIALOGUE_LINES);
    return;
  }
  if (run.costCents > state.walletCents) {
    state.notice = pack.notices.insufficientFunds;
    return;
  }

  const completed = { ...run, facts, status: "completed" as const, outcome: result.proposedOutcome };
  state.walletCents += (mission.rewards?.cents ?? 0) - run.costCents;
  for (const reward of mission.rewards?.items ?? []) {
    const itemId = interpolateLifeText(reward.itemId, run.parameters, state.name);
    const item = pack.items.find(item => item.id === itemId);
    if (item) addItem(state, item.id, item.label, reward.count);
  }
  state.board = state.board.map(boardRun => boardRun.id === run.id ? completed : boardRun);
  state.completedMissionIdsToday = [...state.completedMissionIdsToday, mission.id];
  if (state.selectedMissionId === mission.id) {
    state.selectedMissionId = state.board.find(boardRun => boardRun.status === "available")?.missionId ?? null;
  }
  state.dialogue.run = completed;
  state.dialogue.lines = [...dialogue.lines, missionLine(state, mission, run, mission.result)].slice(-MAX_DIALOGUE_LINES);
}

function reply(pack: LifeWorldPack, state: LifeGameState, dialogue: LifeDialogueSession, text: string, result: LifeTurnResult) {
  const repair = LIFE_REPAIR_MOVES.find(move => move === result.learnerMove);
  const repairMoves: LifeRepairMove[] = repair && !dialogue.repairMoves.includes(repair)
    ? [...dialogue.repairMoves, repair]
    : dialogue.repairMoves;
  state.dialogue = {
    ...dialogue, greeted: true, turn: dialogue.turn + 1, repairMoves,
    situation: dialogue.situation ?? (result.situation?.trim().slice(0, 500) || null),
    lines: [...dialogue.lines, { speakerId: "learner", text, translation: "" }, ...npcLines(dialogue, result)].slice(-MAX_DIALOGUE_LINES),
  };
  state.notice = "";
  updateRelationship(state, dialogue.characterId, dialogue.turn === 0, result.npcMood);
  const note = result.languageNote;
  const said = note?.learnerSaid.trim() ?? "";
  if (note && said.length >= 2 && text.normalize().toLowerCase().includes(said.normalize().toLowerCase()) && note.better.trim()) {
    state.notes = [...state.notes, { learnerSaid: said.slice(0, 600), better: note.better.slice(0, 600), why: note.why.slice(0, 400) }].slice(-MAX_NOTES);
  }
  if (dialogue.mode === "free_talk") state.freeTalkTurnsToday++;
  if (repair === "defer_callback" && dialogue.channel === "phone") closeDialogue(state);
  if (!repair && dialogue.mode === "mission") nextMissionStage(pack, state, result);
}

function maybeRing(pack: LifeWorldPack, state: LifeGameState) {
  const slot = timeSlotForMinutes(state.dayMinutes);
  const eligible = pack.walkingEvents.filter(event => {
    if (!event.slots.includes(slot) || state.completedMissionIdsToday.includes(event.missionId)) return false;
    const mission = missionFor(pack, event.missionId);
    return mission && (mission.kind === "event" || state.board.some(run => run.missionId === mission.id && run.status === "available"));
  });
  const event = eligible.length && draw(state) < pack.rules.callChance ? choose(state, eligible) : undefined;
  const mission = event && missionFor(pack, event.missionId);
  if (!event || !mission) return;
  state.pendingCall = {
    eventId: event.id, characterId: mission.characterId, missionId: mission.id, remainingMs: pack.rules.ringMs,
    text: event.text, translation: event.translation,
  };
  state.phase = "ringing";
}

function tick(pack: LifeWorldPack, state: LifeGameState, ms: number) {
  if (state.phase === "ringing" && state.pendingCall) {
    const remainingMs = state.pendingCall.remainingMs - ms;
    state.pendingCall = remainingMs > 0 ? { ...state.pendingCall, remainingMs } : null;
    if (!state.pendingCall) state.phase = "exploring";
    return;
  }
  const end = Math.min(ACTIVE_DAY_DURATION_MS, state.activeDayMs + ms);
  const interval = pack.rules.callIntervalMs;
  const canRing = state.phase === "exploring" && interval > 0 && pack.rules.callChance > 0;
  if (canRing) {
    const nextCallCheck = (Math.floor(state.activeDayMs / interval) + 1) * interval;
    for (let at = nextCallCheck; at <= end && at < ACTIVE_DAY_DURATION_MS; at += interval) {
      state.dayMinutes = clockMinutesFromActiveMs(DAY_START_MINUTES, at);
      maybeRing(pack, state);
      if (state.pendingCall) {
        state.totalActiveMs += at - state.activeDayMs;
        state.activeDayMs = at;
        return;
      }
    }
  }
  state.totalActiveMs += end - state.activeDayMs;
  state.activeDayMs = end;
  state.dayMinutes = clockMinutesFromActiveMs(DAY_START_MINUTES, end);
  if (end === ACTIVE_DAY_DURATION_MS && state.phase === "exploring") state.phase = "day_summary";
}

export function lifeGameReducer(pack: LifeWorldPack, current: LifeGameState, event: LifeGameEvent): LifeGameState {
  if (current.packId !== pack.id || current.language !== pack.language) return current;
  const state = { ...current, revision: current.revision + 1 };
  const exploring = state.phase === "exploring";
  const dialogue = state.phase === "dialogue" ? state.dialogue : null;
  switch (event.type) {
    case "start":
      if (state.phase !== "intro" || !event.name.trim()) return current;
      state.name = event.name.trim().slice(0, 32);
      state.phase = "exploring";
      break;
    case "set_avatar":
      if (state.avatar === event.avatar) return current;
      state.avatar = event.avatar;
      break;
    case "move_to":
      if (!exploring || !distance(state.playerPos, event.position) ||
          !isWorldSegmentWalkable(pack, state.playerPos, event.position)) return current;
      state.playerPos = { ...event.position };
      state.placeId = placeAt(pack, event.position);
      break;
    case "tick":
      if (!Number.isFinite(event.ms) || event.ms <= 0 ||
          !(state.phase === "ringing" || ((exploring || dialogue) && state.activeDayMs < ACTIVE_DAY_DURATION_MS))) return current;
      tick(pack, state, event.ms);
      break;
    case "select_mission":
      if (!exploring || event.missionId === state.selectedMissionId ||
          (event.missionId !== null && !state.board.some(run => run.missionId === event.missionId && run.status === "available"))) return current;
      state.selectedMissionId = event.missionId;
      break;
    case "open_mission_dialogue": {
      const run = state.board.find(run => run.missionId === event.missionId && run.status === "available");
      const mission = missionFor(pack, event.missionId);
      const venue = venueFor(pack, state.placeId);
      if (!exploring || !run || !mission || !venue || mission.placeId !== venue.id ||
          (mission.timeSlots && !mission.timeSlots.includes(timeSlotForMinutes(state.dayMinutes))) ||
          !venueOpenAtMinutes(venue, state.dayMinutes) || !characterAtPlace(pack, state, mission.characterId)) return current;
      state.selectedMissionId = mission.id;
      beginMission(state, mission, run, "in_person");
      break;
    }
    case "open_free_talk": {
      const character = characterFor(pack, event.characterId);
      if (!exploring || !character || !characterAtPlace(pack, state, character.id)) return current;
      state.dialogue = {
        ...beginDialogue(state, character.id, "in_person"), mode: "free_talk",
        lines: [{ speakerId: character.id, ...character.greetingByTime[timeSlotForMinutes(state.dayMinutes)] }],
      };
      break;
    }
    case "npc_greeting": {
      if (!dialogue || dialogue.id !== event.dialogueId || dialogue.greeted) return current;
      const lines = npcLines(dialogue, event.result);
      state.dialogue = {
        ...dialogue, greeted: true, lines: lines.length ? lines : dialogue.lines,
        situation: event.result.situation?.trim().slice(0, 500) || null,
      };
      break;
    }
    case "reply": {
      const text = event.text.trim().slice(0, 1200);
      if (!dialogue || dialogue.id !== event.dialogueId || dialogue.turn !== event.turn || !text ||
          (dialogue.mode === "mission" && dialogue.run.status === "completed")) return current;
      reply(pack, state, dialogue, text, event.result);
      break;
    }
    case "close_dialogue":
      if (!dialogue) return current;
      closeDialogue(state);
      break;
    case "answer_call": {
      const call = state.pendingCall;
      if (state.phase !== "ringing" || !call || event.eventId !== call.eventId) return current;
      const mission = missionFor(pack, call.missionId);
      if (!mission || state.completedMissionIdsToday.includes(mission.id)) return current;
      const run = state.board.find(entry => entry.missionId === mission.id && entry.status === "available");
      if (!run && mission.kind !== "event") return current;
      state.pendingCall = null;
      beginMission(state, mission, run ?? makeRun(state, mission), "phone");
      break;
    }
    case "dismiss_call":
      if (state.phase !== "ringing" || !state.pendingCall || event.eventId !== state.pendingCall.eventId) return current;
      state.pendingCall = null;
      state.phase = "exploring";
      break;
    case "rest_new_day":
      if (!(state.phase === "day_summary" || (exploring && state.placeId === pack.homeId))) return current;
      Object.assign(state, {
        day: state.day + 1, activeDayMs: 0, dayMinutes: DAY_START_MINUTES, phase: "exploring",
        playerPos: { ...pack.spawn }, placeId: pack.homeId, completedMissionIdsToday: [],
        freeTalkTurnsToday: 0, workedShiftToday: false, moods: {}, notice: "",
      });
      state.rng = learnerDaySeed(String(state.seed), pack.id, state.day);
      dealBoard(pack, state, current.board);
      break;
    case "buy_item": {
      const venue = venueFor(pack, state.placeId);
      const offer = venue?.shop?.find(offer => offer.itemId === event.itemId);
      const item = pack.items.find(item => item.id === event.itemId);
      if (!exploring || !venue || !offer || !item || !venueOpenAtMinutes(venue, state.dayMinutes)) return current;
      if (offer.costCents > state.walletCents) {
        state.notice = pack.notices.insufficientFunds;
        break;
      }
      state.walletCents -= offer.costCents;
      addItem(state, item.id, item.label, 1);
      state.notice = "";
      break;
    }
    case "work_shift": {
      const venue = venueFor(pack, state.placeId);
      const shift = venue?.shift;
      if (!exploring || state.workedShiftToday || !venue || !shift ||
          !venueOpenAtMinutes(venue, state.dayMinutes) || !characterAtPlace(pack, state, shift.characterId)) return current;
      state.walletCents += shift.payCents;
      state.workedShiftToday = true;
      state.notice = pack.notices.shiftComplete;
      break;
    }
    case "unpack_groceries": {
      if (!exploring || state.placeId !== pack.homeId) return current;
      const groceries = pack.items.filter(item => item.grocery && Object.hasOwn(state.bag, item.id));
      if (!groceries.length) return current;
      state.pantry = { ...state.pantry };
      state.bag = { ...state.bag };
      for (const item of groceries) {
        const stack = state.bag[item.id];
        const stored = Object.hasOwn(state.pantry, item.id) ? state.pantry[item.id].count : 0;
        state.pantry[item.id] = { ...stack, count: stored + stack.count };
        delete state.bag[item.id];
      }
      state.notice = pack.notices.groceriesUnpacked;
      break;
    }
    case "mark_notice":
      if (state.notice === event.notice) return current;
      state.notice = event.notice.slice(0, 500);
      break;
  }
  return state;
}
