import { companyLine, deliveryLine, line, opening, turnPermissions } from "./content";
import type { EncounterId, Episode, EpisodeEvent, EpisodeSnapshot, Line, Move, TurnResult } from "./model";

export function createEpisode(seed: number, proficiency = 1, attempt = 1): Episode {
  return {
    seed, attempt, name: "", band: proficiency <= 2 ? "low" : proficiency <= 4 ? "mid" : "high",
    phase: "intro", place: "casa", elapsedMs: 0, ringMs: 0, callTriggered: false,
    callOutcome: null, parcel: "waiting", items: [], marketVisited: false, company: "pending",
    lunchOrdered: false, encounter: null, notice: "", repairMoves: [], silenceTicks: 0,
    maxHelp: 0, notes: [], outcome: null, revision: 0, checkpoint: null,
  };
}

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

/** Only complete interaction-management phrases match. A mixed repair + request goes to AI. */
export function detectRepair(text: string): Move | null {
  const t = normalize(text);
  if (/^(pronto|pronto chi parla)( per favore)?$/.test(t)) return "answer_call";
  if (/^(scusi )?(chi parla|con chi parlo|chi e)( per favore)?$/.test(t)) return "ask_identity";
  if (/^(scusi )?(un attimo|un momento|aspetti|aspetta)( per favore| grazie)?$/.test(t)) return "ask_wait";
  if (/^(scusi )?((puo|puoi|potrebbe) )?(parlare |parli |parla )?(piu piano|piu lentamente)( per favore| grazie)?$/.test(t)) return "ask_slower";
  if (/^(scusi )?((puo|puoi|potrebbe) )?(ripetere|ripeta|ripeti|ancora una volta)( per favore| grazie)?$/.test(t)) return "ask_repeat";
  if (/^(scusi )?(non ho capito|non capisco)( niente| bene)?$/.test(t)) return "not_understood";
  if (/^(scusi )?(la |ti )?richiamo( io)?( piu tardi| dopo)( grazie)?$/.test(t)) return "defer_callback";
  return null;
}

function say(state: Episode, prompt: Line) {
  if (!state.encounter) return;
  state.encounter.prompt = prompt;
  state.encounter.lines.push(prompt);
  state.encounter.lines = state.encounter.lines.slice(-16);
}

function begin(state: Episode, id: EncounterId) {
  state.checkpoint = snapshotEpisode(state);
  const prompt = opening(id, state);
  state.encounter = {
    id, beat: id === "market" ? "shopping" : id === "call" ? "hello" : id === "parcel" ? "collect" : "order",
    turn: 0, patience: 3, elapsedMs: 0, waitMs: 0, slowed: false, repeats: 0,
    help: 0, maxHelp: 0, nudged: false, identityKnown: false, lines: [prompt], prompt,
  };
  if (id === "market") state.marketVisited = true;
  state.phase = "encounter";
  state.notice = "";
  state.outcome = null;
}

function end(state: Episode, outcome: string, prompt: Line) {
  say(state, prompt);
  state.outcome = outcome;
  state.phase = "resolved";
}

function resolveCall(state: Episode, outcome: string) {
  state.callOutcome = outcome;
  if (outcome === "agreed_arrive_now") {
    state.parcel = "home";
    end(state, outcome, line("davide", "Va bene, l'aspetto qui sotto. A subito!", "All right, I'll wait downstairs. See you in a moment!"));
  } else if (outcome === "agreed_neighbor") {
    state.parcel = "neighbor";
    end(state, outcome, line("davide", "Perfetto, lo lascio alla vicina. Buona giornata!", "Perfect, I'll leave it with the neighbor. Have a good day!"));
  } else {
    state.parcel = "kiosk";
    end(state, outcome, line("davide", outcome === "defer_callback" ? "Va bene, lo lascio all'edicola. Lo può ritirare lì." : "Non la sento… Le lascio il pacco all'edicola.", "I'll leave your parcel at the newspaper kiosk. You can collect it there."));
  }
}

function resolveCompany(state: Episode, outcome: string) {
  state.company = outcome === "accepted_company" ? "accepted" : outcome === "declined_company" ? "declined" : "ignored";
  say(state, line("chiara", state.company === "accepted" ? "Volentieri! Che bello vederti." : state.company === "declined" ? "Certo, tranquillo! Ci vediamo lunedì." : "Vabbè, ci vediamo lunedì!", state.company === "accepted" ? "Gladly! Lovely to see you." : "All right, see you Monday!"));
  const e = state.encounter!;
  e.beat = "resume";
  e.patience = 3;
  e.help = 0;
  say(state, line("nino", state.company === "accepted" ? "Allora, per due? Per lei abbiamo pasta al pomodoro. Cosa prende?" : "Eccomi. Oggi abbiamo pasta al pomodoro. Cosa prende?", "Here I am. Today we have pasta with tomato sauce. What would you like?"));
}

function capEncounter(state: Episode) {
  const e = state.encounter!;
  if (e.id === "call") return resolveCall(state, "patience_out");
  if (e.id === "market") {
    state.items = [...new Set([...state.items, "item:pomodori"])];
    return end(state, state.items.includes("item:basilico") ? "shopping_done" : "basil_missing", line("rita", "Le do i pomodori, va bene? Ecco qui. Buona giornata!", "I'll give you the tomatoes, all right? Here you go. Have a good day!"));
  }
  if (e.id === "lunch" && e.beat === "company") return resolveCompany(state, "ignored");
  if (e.id === "lunch") {
    state.lunchOrdered = true;
    return end(state, "daily_special", line("nino", "Le porto il piatto del giorno. Si rilassi, arrivo subito!", "I'll bring you the dish of the day. Relax, I'll be right back!"));
  }
  state.parcel = "collected";
  return end(state, "parcel_collected", line("davide", "Ecco il suo pacco. Buona giornata!", "Here's your parcel. Have a good day!"));
}

function repair(state: Episode, move: Move): boolean {
  const e = state.encounter!;
  if (move === "answer_call" && e.id !== "call") return false;
  if (move === "defer_callback" && e.id !== "call") return false;
  if (move === "ask_identity" && e.id !== "call") return false;
  if (!["answer_call", "ask_identity", "ask_wait", "ask_slower", "ask_repeat", "not_understood", "defer_callback"].includes(move)) return false;
  state.repairMoves = [...new Set([...state.repairMoves, move])];
  const speaker = e.prompt.speaker === "learner" ? "nino" : e.prompt.speaker;
  if (move === "defer_callback") resolveCall(state, "defer_callback");
  else if (move === "answer_call" || move === "ask_identity") {
    e.identityKnown = move === "ask_identity" || e.identityKnown;
    e.beat = "delivery";
    say(state, deliveryLine(state.seed));
  } else if (move === "ask_wait") {
    e.waitMs = 15_000;
    e.lines.push(line(speaker, "Certo, prego.", "Of course, take your time."));
    state.notice = "A moment to breathe. They're waiting for you.";
  } else if (move === "ask_slower" || move === "not_understood") {
    e.slowed = true;
    const simple = e.id === "call" ? line("davide", "Ho un pacco. Sono sotto casa. Può scendere?", "I have a parcel. I'm downstairs. Can you come down?")
      : e.id === "market" ? line("rita", "Cosa vuole? Pomodori? Basilico?", "What would you like? Tomatoes? Basil?")
      : e.beat === "company" ? line("chiara", "Ciao! Posso sedermi qui?", "Hi! Can I sit here?")
      : e.beat === "order" ? line("nino", "Cosa vuole da bere? Acqua?", "What would you like to drink? Water?")
      : e.beat === "collect" ? line(speaker, "Un pacco per lei. Come si chiama?", "A parcel for you. What's your name?")
      : line("nino", "Cosa vuole mangiare? Pasta?", "What would you like to eat? Pasta?");
    say(state, simple);
  } else if (move === "ask_repeat") {
    e.repeats += 1;
    e.slowed = true;
    state.notice = "One more time, a little slower.";
    if (e.repeats % 3 === 0) {
      e.patience = Math.max(0, e.patience - 1);
      if (e.patience === 0) capEncounter(state);
    }
  }
  return true;
}

/** A failed model never grants facts. Authored intents let the learner finish without a provider. */
function offlineResult(state: Episode, text: string): TurnResult {
  const t = normalize(text);
  const e = state.encounter!;
  const facts = e.id === "market" ? [t.includes("pomodor") ? "item:pomodori" : "", t.includes("basilic") ? "item:basilico" : ""].filter(Boolean) : [];
  let outcome: string | null = null;
  if (e.id === "call" && e.beat === "delivery") {
    if (/vicin/.test(t)) outcome = "agreed_neighbor";
    else if (/arrivo|scendo|vengo/.test(t)) outcome = "agreed_arrive_now";
  }
  if (e.beat === "company") outcome = /non posso|preferisco|un altra|no grazie/.test(t) ? "declined_company" : /certo|sied|volentieri|si|va bene/.test(t) ? "accepted_company" : null;
  if (e.beat === "resume" && /pasta|piatto|pomodoro|vorrei|prendo/.test(t)) outcome = "order_placed";
  return { npcLines: [], learnerMove: "request", facts, proposedOutcome: outcome, npcMood: "neutral", languageNote: null };
}

function applyReply(state: Episode, text: string, supplied?: TurnResult, offline = false) {
  const e = state.encounter!;
  const move = detectRepair(text) ?? supplied?.learnerMove;
  e.lines.push({ speaker: "learner", it: text, en: "" });
  e.elapsedMs = 0;
  e.help = 0;
  state.notice = "";
  if (move && repair(state, move)) return;
  e.repeats = 0;
  e.turn += 1;
  const result = supplied ?? (offline ? offlineResult(state, text) : null);
  const permitted = turnPermissions(e.id, e.beat);
  if (result) {
    state.items = [...new Set([...state.items, ...result.facts.filter(f => permitted.facts.includes(f))])];
    if (result.languageNote && state.notes.length < 3) state.notes.push(result.languageNote);
    for (const npc of result.npcLines.filter(n => permitted.cast.includes(n.speakerId)).slice(0, 2)) {
      say(state, line(npc.speakerId, npc.it.slice(0, 350), npc.en.slice(0, 400)));
    }
    if (result.proposedOutcome && permitted.outcomes.includes(result.proposedOutcome)) {
      if (e.id === "call") return resolveCall(state, result.proposedOutcome);
      if (e.beat === "company") return resolveCompany(state, result.proposedOutcome);
      if (result.proposedOutcome === "order_placed") {
        state.lunchOrdered = true;
        return end(state, "order_placed", line("nino", "Perfetto. La pasta arriva subito. Buon appetito!", "Perfect. Your pasta will be right out. Enjoy your meal!"));
      }
    }
  }
  if (e.id === "parcel") {
    state.parcel = "collected";
    return end(state, "parcel_collected", line(e.prompt.speaker === "rita" ? "rita" : "davide", "Ecco il suo pacco. Buona giornata!", "Here's your parcel. Have a good day!"));
  }
  if (e.id === "call" && e.beat === "hello") {
    e.beat = "delivery";
    return say(state, deliveryLine(state.seed));
  }
  if (e.id === "market") {
    if (state.items.length === 2 && e.turn >= 2) return end(state, "shopping_done", line("rita", "Pomodori e basilico, ecco qua. Buona giornata!", "Tomatoes and basil, here you go. Have a good day!"));
    e.beat = e.turn === 1 ? "quantity" : "extra";
    if (offline || !result?.npcLines.length) say(state, e.turn === 1
      ? line("rita", "Mezzo chilo, va bene? Vuole anche del basilico?", "Half a kilo, all right? Would you like some basil too?")
      : line("rita", state.seed % 2 ? "E dei limoni? O le manca solo il basilico?" : "Vuole anche delle zucchine? O solo il basilico?", "Anything else? Or just the basil?"));
  }
  if (e.id === "lunch" && e.beat === "order" && e.turn >= 2) {
    e.beat = "company";
    e.patience = 3;
    say(state, companyLine(state));
  } else if (offline && e.id === "lunch" && e.beat === "order") {
    say(state, line("nino", "Un'acqua, certo. E da mangiare? Oggi abbiamo pasta al pomodoro.", "Water, of course. And to eat? Today we have pasta with tomato sauce."));
  }
  if (e.turn >= (e.id === "market" ? 8 : e.id === "lunch" ? 10 : 7)) capEncounter(state);
  else if (offline && e.id === "call") say(state, line("davide", "Scusi, la linea è disturbata. Può scendere, o lo lascio alla vicina?", "Sorry, the line is bad. Can you come down, or shall I leave it with the neighbor?"));
}

export function episodeReducer(current: Episode, event: EpisodeEvent): Episode {
  if (event.type === "restart_encounter") {
    if (!current.checkpoint || !current.encounter) return current;
    const restored = { ...structuredClone(current.checkpoint), checkpoint: null };
    begin(restored, current.encounter.id);
    restored.revision = current.revision + 1;
    return restored;
  }
  const s = structuredClone(current);
  s.revision += event.type === "tick" ? 0 : 1;
  switch (event.type) {
    case "start":
      s.name = event.name.trim().slice(0, 32) || "Alex";
      s.phase = "exploring";
      s.notice = "A sunny Saturday. Start at the market; lunch can wait.";
      break;
    case "move":
      if (s.phase !== "exploring") return current;
      s.place = event.place;
      if (s.marketVisited && !s.callTriggered) {
        s.phase = "ringing"; s.callTriggered = true; s.ringMs = 0; break;
      }
      if (event.place === "mercato") begin(s, "market");
      else if ((event.place === "casa" && s.parcel === "home") || (event.place === "edicola" && s.parcel === "kiosk")) begin(s, "parcel");
      else if (event.place === "trattoria" && ["collected", "neighbor"].includes(s.parcel)) begin(s, "lunch");
      else s.notice = event.place === "trattoria" ? "Nino: «Siamo ancora chiusi. Apriamo alle dodici e mezza!»" : event.place === "edicola" ? "Today's newspapers, a shady bench. No parcel here yet." : event.place === "casa" ? "Your front door. The parcel hasn't arrived yet." : "A little shade by the fountain. Where to next?";
      break;
    case "answer":
      if (s.phase === "ringing") begin(s, "call");
      break;
    case "miss_call":
      if (s.phase !== "ringing") return current;
      begin(s, "call"); resolveCall(s, "missed");
      break;
    case "reply":
      if (s.phase !== "encounter" || !s.encounter || !event.text.trim()) return current;
      applyReply(s, event.text.trim().slice(0, 1200), event.result, event.offline);
      break;
    case "help":
      if (!s.encounter || s.phase !== "encounter") return current;
      s.encounter.help = Math.min(3, s.encounter.help + 1);
      s.encounter.maxHelp = Math.max(s.encounter.maxHelp, s.encounter.help);
      s.maxHelp = Math.max(s.maxHelp, s.encounter.help);
      break;
    case "continue":
      if (s.phase !== "resolved") return current;
      s.phase = s.lunchOrdered ? "postcard" : "exploring";
      s.encounter = null;
      s.notice = s.parcel === "home" ? "Davide is waiting downstairs. Head home for your parcel." : s.parcel === "kiosk" ? "Your parcel is at the edicola. Drop by and collect it." : ["collected", "neighbor"].includes(s.parcel) ? "12:30. The tables at Nino's are ready." : "Your phone is in your pocket. Where to next?";
      break;
    case "tick": {
      const ms = Math.max(0, Math.min(event.ms, 1000));
      if (s.phase === "intro" || s.phase === "postcard" || s.phase === "resolved") return current;
      s.elapsedMs += ms;
      if (s.phase === "exploring" && !s.callTriggered && s.elapsedMs >= 45_000) {
        s.callTriggered = true; s.phase = "ringing"; s.ringMs = 0; s.revision += 1;
      } else if (s.phase === "ringing") {
        s.ringMs += ms;
        if (s.ringMs >= 18_000) { begin(s, "call"); resolveCall(s, "missed"); s.revision += 1; }
      } else if (s.phase === "encounter" && s.encounter) {
        const e = s.encounter;
        if (e.waitMs > 0) { e.waitMs = Math.max(0, e.waitMs - ms); break; }
        e.elapsedMs += ms;
        const threshold = s.band === "low" ? 9000 : s.band === "mid" ? 7000 : 6000;
        if (e.elapsedMs >= threshold) {
          e.elapsedMs = 0; e.patience -= 1; s.silenceTicks += 1; e.nudged = true;
          if (e.patience <= 0) { capEncounter(s); s.revision += 1; }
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
