import { interpolate, missionFor, type EpisodePack, type MissionDefinition } from "./episode-pack";
import type { Episode, EpisodeEvent, EpisodeSnapshot, Line, MissionRun, Move, TurnResult } from "./model";

/** FNV seed + xorshift32. All random state is saved; no clock or network enters the referee. */
export function learnerDaySeed(learner: string, pack: string, day: number) {
  let seed = 2166136261;
  for (const c of `${learner}:${pack}:${day}`) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  return seed >>> 0 || 1;
}
function draw(s: Episode) {
  let x = s.rng || 1; x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  s.rng = x >>> 0; return s.rng / 4294967296;
}
function choose<T>(s: Episode, values: T[]): T { return values[Math.floor(draw(s) * values.length)]; }
export function missionUnlocked(s: Episode, m: MissionDefinition) {
  return s.day >= m.minDay && m.bands.includes(s.band) && (!m.relationship || (s.relationships[m.relationship.characterId]?.meetings ?? 0) >= m.relationship.meetings);
}
function makeRun(s: Episode, m: MissionDefinition): MissionRun {
  return { id: `${s.day}:${m.id}`, missionId: m.id, status: "available", parameters: Object.fromEntries(Object.entries(m.parameters).map(([key, values]) => [key, choose(s, values)])), complication: choose(s, m.complications).id, facts: [], outcome: null, spentCents: 0, phrases: [] };
}
function board(pack: EpisodePack, s: Episode) {
  const available = pack.game?.missions.filter(m => m.kind !== "event" && missionUnlocked(s, m) && pack.places.some(p => p.id === m.place)) ?? [];
  const story = available.filter(m => m.kind === "story");
  const sides = available.filter(m => m.kind === "side");
  // Day one introduces the original errands; subsequent boards rotate all unlocked side missions.
  const selected = s.day === 1 ? sides.slice(0, 2) : [];
  const rest = sides.filter(m => !selected.includes(m));
  while (selected.length < 3 && rest.length) selected.push(rest.splice(Math.floor(draw(s) * rest.length), 1)[0]);
  s.board = [...story.slice(0, 1), ...selected].map(m => makeRun(s, m));
  s.moods = Object.fromEntries(Object.keys(pack.cast).map(id => [id, choose(s, pack.game?.moods ?? ["neutral"])]));
  s.selectedMission = s.board[0]?.missionId ?? null;
  s.unlocks = available.map(m => m.id);
}
export function createEpisode(pack: EpisodePack, seed: number, proficiency = 1, attempt = 1): Episode {
  const s: Episode = {
    day: 1, timeSlot: "morning", walletCents: pack.game?.initialWalletCents ?? 4000, bag: {}, unlocks: [], rng: seed >>> 0 || 1,
    board: [], selectedMission: null, relationships: {}, moods: {}, lastEventMs: 0, pendingEvent: null, walking: false,
    packId: pack.id, seed: seed >>> 0 || 1, attempt, name: "", band: proficiency <= 2 ? "low" : proficiency <= 4 ? "mid" : "high",
    phase: "intro", place: pack.game?.home ?? pack.places[0]?.id ?? "", elapsedMs: 0, ringMs: 0, callTriggered: false,
    callOutcome: null, parcel: "waiting", items: [], marketVisited: false, company: "pending",
    lunchOrdered: false, encounter: null, notice: "", repairMoves: [], silenceTicks: 0,
    maxHelp: 0, notes: [], outcome: null, revision: 0, checkpoint: null,
  };
  board(pack, s); return s;
}
function say(s: Episode, line: Line) {
  if (!s.encounter) return;
  s.encounter.prompt = line; s.encounter.lines.push(line); s.encounter.lines = s.encounter.lines.slice(-24);
}
function runFor(s: Episode) { return s.board.find(r => r.id === s.encounter?.runId); }
export function activeMission(pack: EpisodePack, s: Episode) { return missionFor(pack, s.encounter?.missionId ?? s.selectedMission); }
export function missionPermissions(pack: EpisodePack, s: Episode) {
  const m = activeMission(pack, s), stage = m?.stages.find(stage => stage.id === s.encounter?.beat);
  return { facts: stage?.facts ?? [], outcomes: stage?.outcomes ?? [], cast: m ? [m.characterId] : [] };
}
function begin(pack: EpisodePack, s: Episode, run: MissionRun) {
  const m = missionFor(pack, run.missionId); if (!m || run.status !== "available") return;
  s.checkpoint = snapshotEpisode(s);
  const stage = m.stages[0], c = m.complications.find(c => c.id === run.complication)!;
  const fill = (text: string) => interpolate(text, run.parameters, s.name);
  const prompt = { speaker: m.characterId, text: `${fill(stage.opening.text)} ${fill(c.opening)}`, translation: `${fill(stage.opening.translation)} ${fill(c.translation)}` };
  s.encounter = { missionId: m.id, runId: run.id, situation: "", greeted: false, id: m.id, beat: stage.id, turn: 0, patience: pack.rules.patience, elapsedMs: 0, waitMs: 0, slowed: false, repeats: 0, help: 0, maxHelp: 0, nudged: false, identityKnown: true, lines: [prompt], prompt };
  run.status = "active"; s.phase = "encounter"; s.selectedMission = m.id; s.notice = ""; s.outcome = null; s.walking = false;
}
function finish(pack: EpisodePack, s: Episode, success: boolean, outcome: string) {
  const e = s.encounter!, run = runFor(s)!, m = missionFor(pack, run.missionId)!;
  if (run.status !== "active") return;
  const cents = m.priceParameter ? Math.round(Number(run.parameters[m.priceParameter]) * 100) : 0;
  success = success && Number.isSafeInteger(cents) && cents >= 0 && s.walletCents >= cents;
  run.status = success ? "completed" : "failed"; run.outcome = success ? outcome : "unfinished";
  run.phrases = e.lines.filter(l => l.speaker === "learner").map(l => l.text).slice(-8);
  if (success) {
    s.walletCents -= cents; run.spentCents = cents;
    for (const reward of m.rewards) {
      const key = interpolate(reward.label, run.parameters, s.name);
      const quantity = reward.quantityParameter ? Number(run.parameters[reward.quantityParameter]) : 1;
      if (Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 99) s.bag[key] = (s.bag[key] ?? 0) + quantity;
    }
    s.items = Object.keys(s.bag);
  }
  const relationship = s.relationships[m.characterId] ?? { meetings: 0, warmth: 0 };
  s.relationships[m.characterId] = { meetings: relationship.meetings + 1, warmth: Math.max(-10, Math.min(10, relationship.warmth + (success ? 1 : -1))) };
  s.outcome = run.outcome; s.phase = "resolved";
  s.timeSlot = s.board.filter(r => ["completed", "failed"].includes(r.status)).length >= 3 ? "evening" : "afternoon";
  if (success) say(s, { speaker: m.characterId, text: interpolate(m.result.text, run.parameters, s.name), translation: interpolate(m.result.translation, run.parameters, s.name) });
  // A failed exchange keeps its last truthful line. Silence and turn caps never fabricate purchases.
  // Nothing is a dead end: an unfinished mission comes back as a fresh attempt with the same situation.
  if (!success) {
    const attempt = (run.attempt ?? 0) + 1;
    s.board.push({ ...run, id: `${run.id.split("#")[0]}#${attempt}`, attempt, status: "available", facts: [], outcome: null, spentCents: 0, phrases: [] });
  }
}

/** The board as the learner sees it: the latest attempt of each mission, in board order. */
export function visibleBoard(s: Pick<Episode, "board">): MissionRun[] {
  const latest = new Map<string, MissionRun>();
  for (const run of s.board) latest.set(run.missionId, run);
  return [...new Set(s.board.map(r => r.missionId))].map(id => latest.get(id)!);
}

/** Past this many turns the character proposes the whole deal; a clear yes then completes it. */
export function wrapUpTurn(m: MissionDefinition) { return Math.max(3, m.maxTurns - 3); }
/** The hard cap, a few turns after wrap-up, only for exchanges that are going nowhere. */
export function hardTurnCap(m: MissionDefinition) { return m.maxTurns + 3; }
function repair(pack: EpisodePack, s: Episode, move: Move) {
  const e = s.encounter!;
  if (!["answer_call", "ask_identity", "ask_wait", "ask_slower", "ask_repeat", "not_understood", "defer_callback"].includes(move)) return false;
  s.repairMoves = [...new Set([...s.repairMoves, move])];
  if (move === "ask_wait") e.waitMs = pack.rules.waitMs;
  if (move === "ask_repeat") e.repeats += 1;
  if (["ask_slower", "ask_repeat", "not_understood"].includes(move)) e.slowed = true;
  if (move === "defer_callback") finish(pack, s, false, "deferred");
  return true;
}
function reply(pack: EpisodePack, s: Episode, text: string, supplied?: TurnResult, offline = false) {
  const e = s.encounter!, run = runFor(s)!, m = missionFor(pack, e.missionId)!;
  const stage = m.stages.find(stage => stage.id === e.beat)!;
  e.lines.push({ speaker: "learner", text, translation: "" }); e.elapsedMs = 0; e.help = 0;
  const local = pack.detectRepair(text);
  if (local && repair(pack, s, local)) return;
  const result = supplied ?? (offline ? pack.classifyFallback(s, text) : null);
  if (!result) return;
  const isRepair = repair(pack, s, result.learnerMove);
  if (s.phase === "resolved") return;
  if (!isRepair) e.turn += 1;
  if (m.generatedContext && result.situation && !e.situation) e.situation = result.situation.slice(0, 500);
  const allowed = missionPermissions(pack, s);
  run.facts = [...new Set([...run.facts, ...result.facts.filter(f => allowed.facts.includes(f))])];
  if (result.languageNote && result.languageNote.learnerSaid.trim().length >= 2 && text.includes(result.languageNote.learnerSaid) && s.notes.length < 6) s.notes.push({ learnerSaid: result.languageNote.learnerSaid.slice(0, 600), better: result.languageNote.better.slice(0, 600), why: result.languageNote.why.slice(0, 400) });
  for (const line of result.npcLines.filter(line => allowed.cast.includes(line.speakerId)).slice(0, 1)) say(s, { speaker: line.speakerId, text: line.text.slice(0, 450), translation: line.translation.slice(0, 500) });
  if (result.proposedOutcome && allowed.outcomes.includes(result.proposedOutcome) && stage.requiredFacts.every(f => run.facts.includes(f))) {
    const next = m.stages[m.stages.indexOf(stage) + 1];
    if (!next) return finish(pack, s, true, result.proposedOutcome);
    e.beat = next.id; e.patience = pack.rules.patience;
    say(s, { speaker: m.characterId, text: interpolate(next.opening.text, run.parameters, s.name), translation: interpolate(next.opening.translation, run.parameters, s.name) });
  }
  if (e.turn >= hardTurnCap(m)) finish(pack, s, false, "turn_limit");
  e.lines = e.lines.slice(-24);
}
function randomEvent(pack: EpisodePack, s: Episode) {
  const game = pack.game;
  if (!game || s.phase !== "exploring" || !s.walking || s.pendingEvent || s.elapsedMs - s.lastEventMs < game.eventCooldownMs) return;
  s.lastEventMs = s.elapsedMs;
  if (draw(s) >= game.eventChance) return;
  const eligible = game.events.filter(event => !event.missionId || !s.board.some(r => r.missionId === event.missionId && r.status !== "available"));
  if (!eligible.length) return;
  const event = choose(s, eligible); s.pendingEvent = event.id;
  if (event.missionId && !s.board.some(r => r.missionId === event.missionId)) {
    const m = missionFor(pack, event.missionId);
    if (m && missionUnlocked(s, m)) s.board.push(makeRun(s, m));
  }
  if (event.kind === "call") { s.phase = "ringing"; s.ringMs = 0; }
  s.notice = event.text; s.revision += 1;
}
export function episodeReducer(pack: EpisodePack, current: Episode, event: EpisodeEvent): Episode {
  if (current.packId !== pack.id) return current;
  const s = structuredClone(current); s.revision += event.type === "tick" ? 0 : 1;
  switch (event.type) {
    case "start":
      if (s.phase !== "intro") return current;
      s.name = event.name.trim().slice(0, 32) || "Alex"; s.phase = "exploring"; break;
    case "select_mission":
      if (s.phase !== "exploring" || !s.board.some(r => r.missionId === event.missionId && r.status === "available")) return current;
      s.selectedMission = event.missionId; break;
    case "interact": {
      if (s.phase !== "exploring" || !pack.places.some(p => p.id === event.place)) return current;
      s.place = event.place;
      const candidates = s.board.filter(r => r.status === "available" && missionFor(pack, r.missionId)?.place === event.place);
      const run = candidates.find(r => r.missionId === s.selectedMission) ?? candidates[0];
      if (run) begin(pack, s, run);
      break;
    }
    case "walked": if (s.phase === "exploring") { s.walking = true; randomEvent(pack, s); } break;
    case "stopped": s.walking = false; break;
    case "accept_event": case "answer": {
      const event = pack.game?.events.find(e => e.id === s.pendingEvent);
      if (!event || !["exploring", "ringing"].includes(s.phase)) return current;
      const run = s.board.find(r => r.missionId === event.missionId && r.status === "available");
      if (run && event.kind === "call") begin(pack, s, run);
      else if (run) s.selectedMission = run.missionId;
      s.pendingEvent = null; break;
    }
    case "miss_call": case "dismiss_event":
      s.pendingEvent = null; if (s.phase === "ringing") s.phase = "exploring"; break;
    case "npc_greeting": {
      if (s.phase !== "encounter" || !s.encounter || s.encounter.greeted) return current;
      const allowed = missionPermissions(pack, s);
      const line = event.result.npcLines.find(l => allowed.cast.includes(l.speakerId));
      // The generated greeting replaces the authored opening (its offline fallback); a person opens once.
      if (line) { s.encounter.lines = s.encounter.lines.filter(l => l.speaker === "learner"); say(s, { speaker: line.speakerId, text: line.text.slice(0, 450), translation: line.translation.slice(0, 500) }); }
      if (activeMission(pack, s)?.generatedContext && event.result.situation && !s.encounter.situation) s.encounter.situation = event.result.situation.slice(0, 500);
      s.encounter.greeted = true; break;
    }
    case "reply":
      if (s.phase !== "encounter" || !s.encounter || !event.text.trim()) return current;
      reply(pack, s, event.text.trim().slice(0, 1200), event.result, event.offline); break;
    case "help":
      if (s.phase !== "encounter" || !s.encounter) return current;
      s.encounter.help = Math.min(3, s.encounter.help + 1); s.encounter.maxHelp = Math.max(s.encounter.maxHelp, s.encounter.help); s.maxHelp = Math.max(s.maxHelp, s.encounter.help); break;
    case "draft_activity": if (s.encounter && s.phase === "encounter") s.encounter.elapsedMs = 0; break;
    case "continue":
      if (s.phase !== "resolved") return current;
      s.phase = "exploring"; s.encounter = null; s.checkpoint = null; s.selectedMission = s.board.find(r => r.status === "available")?.missionId ?? null; break;
    case "restart_encounter": {
      // An attempt is final once rewards or relationship effects have been applied.
      if (!s.checkpoint || s.phase !== "encounter" || !s.encounter) return current;
      const restored: Episode = { ...structuredClone(s.checkpoint), checkpoint: null, revision: s.revision };
      const run = restored.board.find(r => r.id === s.encounter!.runId); if (run) begin(pack, restored, run);
      return restored;
    }
    case "rest":
      if (s.phase !== "exploring") return current;
      s.timeSlot = s.timeSlot === "morning" ? "afternoon" : "evening"; s.walking = false; break;
    case "end_day":
      if (s.phase !== "exploring") return current;
      s.phase = "postcard"; s.timeSlot = "evening"; s.pendingEvent = null; break;
    case "next_day": {
      if (s.phase !== "postcard") return current;
      const next = createEpisode(pack, learnerDaySeed(String(s.seed), pack.id, s.day + 1), s.band === "low" ? 1 : s.band === "mid" ? 3 : 5, s.attempt + 1);
      Object.assign(next, { day: s.day + 1, name: s.name, phase: "exploring", walletCents: s.walletCents, bag: s.bag, relationships: s.relationships, revision: s.revision });
      board(pack, next); return next;
    }
    case "tick": {
      const ms = Number.isFinite(event.ms) ? Math.max(0, Math.min(1000, event.ms)) : 0;
      if (!["exploring", "ringing", "encounter"].includes(s.phase)) return current;
      s.elapsedMs += ms;
      if (s.phase === "exploring") randomEvent(pack, s);
      if (s.phase === "ringing") { s.ringMs += ms; if (s.ringMs >= pack.rules.ringMs) { s.pendingEvent = null; s.phase = "exploring"; } }
      if (s.phase === "encounter" && s.encounter) {
        const e = s.encounter;
        if (e.waitMs > 0) e.waitMs = Math.max(0, e.waitMs - ms);
        else {
          e.elapsedMs += ms;
          if (e.elapsedMs >= pack.rules.silenceMs[s.band]) { e.elapsedMs = 0; e.patience -= 1; s.silenceTicks += 1; e.nudged = true; if (e.patience <= 0) finish(pack, s, false, "silence"); }
        }
      }
      break;
    }
  }
  return s;
}
export function snapshotEpisode(state: Episode): EpisodeSnapshot {
  const snapshot = { ...state };
  delete (snapshot as Partial<Episode>).checkpoint;
  return structuredClone(snapshot);
}
