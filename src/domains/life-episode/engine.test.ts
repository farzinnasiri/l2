import { describe, expect, it } from "vitest";
import { createEpisode, detectRepair, episodeReducer, snapshotEpisode } from "./engine";
import type { Episode, EpisodeEvent, TurnResult } from "./model";

const result = (patch: Partial<TurnResult> = {}): TurnResult => ({ npcLines: [], learnerMove: "request", facts: [], proposedOutcome: null, npcMood: "neutral", languageNote: null, ...patch });
function play(state: Episode, ...events: EpisodeEvent[]) { return events.reduce(episodeReducer, state); }
function started() { return play(createEpisode(1), { type: "start", name: "Farzin" }); }
function ticking(state: Episode, ms: number) { for (let elapsed = 0; elapsed < ms; elapsed += 1000) state = episodeReducer(state, { type: "tick", ms: 1000 }); return state; }
function ringing() { return ticking(started(), 45_000); }
function inCall() { return play(ringing(), { type: "answer" }, { type: "reply", text: "Pronto?" }); }
function lunch() {
  let s = play(inCall(), { type: "reply", text: "Lo lasci alla vicina.", result: result({ proposedOutcome: "agreed_neighbor" }) }, { type: "continue" }, { type: "move", place: "trattoria" });
  s = play(s, { type: "reply", text: "Un'acqua.", result: result() }, { type: "reply", text: "La pasta, grazie.", result: result({ proposedOutcome: "order_placed" }) });
  return s;
}

describe("a Saturday in the piazzetta", () => {
  it.each(["agreed_arrive_now", "agreed_neighbor", "defer_callback", "patience_out", "missed"])("a %s call still leaves a reachable parcel and lunch", outcome => {
    let s = outcome === "missed" ? ticking(ringing(), 18_000) : inCall();
    if (outcome === "patience_out") s = ticking(s, 27_000);
    else if (outcome === "defer_callback") s = play(s, { type: "reply", text: "La richiamo più tardi." });
    else if (outcome !== "missed") s = play(s, { type: "reply", text: "Va bene", result: result({ proposedOutcome: outcome }) });
    expect(s.callOutcome).toBe(outcome);
    s = play(s, { type: "continue" });
    if (outcome !== "agreed_neighbor") {
      const place = outcome === "agreed_arrive_now" ? "casa" : "edicola";
      s = play(s, { type: "move", place }, { type: "reply", text: "Sono Farzin, grazie.", offline: true }, { type: "continue" });
      expect(s.parcel).toBe("collected");
    } else expect(s.parcel).toBe("neighbor");
    s = play(s, { type: "move", place: "trattoria" });
    expect(s.encounter?.id).toBe("lunch");
  });

  it("repair buys time without buying goods or finishing the call", () => {
    let s = inCall();
    s = ticking(s, 8000);
    s = play(s, { type: "reply", text: "Un momento, per favore!" });
    s = ticking(s, 15_000);
    expect(s.encounter?.patience).toBe(3);
    expect(s.callOutcome).toBeNull();
    s = play(s, { type: "reply", text: "Chi parla?" }, { type: "reply", text: "Può parlare più piano?" }, { type: "reply", text: "Non ho capito" });
    expect(s.encounter?.identityKnown).toBe(true);
    expect(s.encounter?.slowed).toBe(true);
    const prompt = s.encounter?.prompt;
    s = play(s, { type: "reply", text: "Può ripetere, per favore?" });
    expect(s.encounter?.prompt).toEqual(prompt);
    expect(s.encounter?.patience).toBe(3);
    expect(s.items).toEqual([]);
    expect(detectRepair("Un attimo, voglio ordinare della pasta")).toBeNull();
  });

  it.each([false, true])("the market cap leaves a truthful bag, with basil already requested: %s", basilRequested => {
    let s = play(started(), { type: "move", place: "mercato" });
    for (let i = 0; i < 8; i++) s = play(s, { type: "reply", text: "Ehm", result: result({ facts: basilRequested && i === 0 ? ["item:basilico"] : ["item:diamonds"], proposedOutcome: "order_placed" }) });
    expect(s.phase).toBe("resolved");
    expect(s.items).toEqual(basilRequested ? ["item:basilico", "item:pomodori"] : ["item:pomodori"]);
    expect(s.lunchOrdered).toBe(false);
    if (!basilRequested) {
      s = play(s, { type: "continue" }, { type: "move", place: "piazzetta" }, { type: "miss_call" }, { type: "continue" }, { type: "move", place: "mercato" }, { type: "reply", text: "Basilico", result: result({ facts: ["item:basilico"] }) }, { type: "reply", text: "Grazie", result: result() });
      expect(s.items).toEqual(["item:pomodori", "item:basilico"]);
      expect(s.phase).toBe("resolved");
    }
  });

  it.each(["accepted_company", "declined_company", "ignored"])("Chiara's %s branch resumes Nino's order before completion", outcome => {
    let s = lunch();
    expect(s.encounter?.beat).toBe("company");
    expect(s.lunchOrdered).toBe(false); // The food order on the interrupted turn cannot skip Chiara.
    s = play(s, { type: "reply", text: "Ciao Chiara", result: result({ proposedOutcome: outcome, facts: ["item:basilico"] }) });
    expect(s.encounter?.beat).toBe("resume");
    expect(s.items).toEqual([]);
    s = play(s, { type: "reply", text: "La pasta", result: result({ proposedOutcome: "order_placed" }) }, { type: "continue" });
    expect(s.phase).toBe("postcard");
    expect(s.company).toBe(outcome === "accepted_company" ? "accepted" : outcome === "declined_company" ? "declined" : "ignored");
  });

  it("silence releases Chiara; a capped lunch still brings food", () => {
    let s = ticking(lunch(), 27_000);
    expect(s.company).toBe("ignored");
    expect(s.encounter?.beat).toBe("resume");
    for (let i = 0; i < 8; i++) s = play(s, { type: "reply", text: "Ehm", result: result() });
    expect(s.outcome).toBe("daily_special");
    expect(s.lunchOrdered).toBe(true);
  });

  it("an encounter restart restores the world and the same seed reproduces its interruptions", () => {
    const initial = inCall();
    const changed = play(initial, { type: "help" }, { type: "reply", text: "Arrivo", result: result({ proposedOutcome: "agreed_arrive_now" }) });
    const restored = play(changed, { type: "restart_encounter" });
    expect(restored.parcel).toBe("waiting");
    expect(restored.encounter?.beat).toBe("hello");
    expect(restored.maxHelp).toBe(0);
    const replayed = play(restored, { type: "reply", text: "Pronto?" });
    expect(replayed.encounter?.prompt).toEqual(initial.encounter?.prompt);
    expect(snapshotEpisode(replayed).seed).toBe(initial.seed);
    expect(initial.encounter?.lines).toHaveLength(3); // Reducer never mutates a prior state.
  });
});
