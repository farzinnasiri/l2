import type { ProductionAssistanceServices } from "@/domains/coaching/client/use-production-assistance";
import { interpolate, missionFor, missionHelp, type EpisodePack } from "../episode-pack";
import type { Episode, EpisodeEvent, TurnResult } from "../model";

export type TurnRequest = { pack: EpisodePack; state: Episode; utterance: string };
export type EpisodeServices = {
  mode?: "real" | "mock";
  assistance: (pack: EpisodePack, state: Episode) => ProductionAssistanceServices | null;
  turn: (request: TurnRequest) => Promise<TurnResult & { savedState?: Episode }>;
  greeting?: (request: TurnRequest) => Promise<TurnResult & { savedState?: Episode }>;
  transcribe: (audio: Blob, state: Episode, pack: EpisodePack) => Promise<string>;
  load?: () => Promise<Episode>;
  checkpoint?: (events: EpisodeEvent[]) => Promise<void>;
};
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const normalize = (text: string) => text.toLocaleLowerCase().replace(/[.,!?]/g, "").replace(/\s+/g, " ").trim();
/** Explicit offline rehearsal: authored sample replies advance; arbitrary text is never treated as AI understanding. */
export function offlineMissionTurn(pack: EpisodePack, state: Episode, utterance: string): TurnResult {
  const e = state.encounter!, run = state.board.find(r => r.id === e.runId)!;
  const mission = missionFor(pack, e.missionId)!, stage = mission.stages.find(s => s.id === e.beat)!;
  const matches = normalize(utterance) === normalize(missionHelp(pack, state).reply);
  return { npcLines: [{ speakerId: mission.characterId,
    text: matches ? interpolate(mission.result.text, run.parameters, state.name) : interpolate(stage.opening.text, run.parameters, state.name),
    translation: matches ? interpolate(mission.result.translation, run.parameters, state.name) : interpolate(stage.opening.translation, run.parameters, state.name) }],
    learnerMove: matches ? "request" : "unintelligible", facts: matches ? stage.facts : [], proposedOutcome: matches ? stage.outcomes[0] : null, npcMood: matches ? "warm" : "confused", languageNote: null };
}
export const mockEpisodeServices: EpisodeServices = {
  mode: "mock",
  assistance(pack, state) {
    return {
      async request(request) {
        await wait(100);
        if (request.intent === "check") return { kind: "check", verdict: "clear", label: "Offline rehearsal", title: "Try your words", explanation: "Offline mode follows the authored sample reply. Real conversations use AI.", replacement: null };
        const help = missionHelp(pack, state);
        return { kind: request.intent, options: [
          { label: "Build a reply", text: help.chunks[0] ?? "", translation: help.nudge, assistanceDepth: "frame", insertion: "replace", completion: "requires_input", slot: { prompt: "Your words", instruction: help.nudge, hints: help.chunks.slice(1) } },
          { label: "A whole line", text: help.reply, translation: help.nudge, assistanceDepth: "rescue", insertion: "replace", completion: "ready", slot: null },
        ] };
      },
      async transcribe() { return missionHelp(pack, state).reply; },
    };
  },
  async turn({ pack, state, utterance }) { await wait(200); return offlineMissionTurn(pack, state, utterance); },
  async transcribe(_audio, state, pack) { return missionHelp(pack, state).reply; },
};
