import type { Band, CastId, EncounterId, Episode, Line, Move, Place, TurnResult } from "./model";
import type { CharacterLook, NeighborhoodWorld, WorldPoint } from "./world";

export type ScriptId =
  | "marketOpening" | "marketReturn" | "callOpening" | "parcelKioskOpening" | "parcelHomeOpening" | "lunchOpening"
  | "delivery" | "company" | "callArrive" | "callNeighbor" | "callDefer" | "callMissed"
  | "companyAccepted" | "companyDeclined" | "companyIgnored" | "resumeAlone" | "resumeCompany"
  | "marketCap" | "lunchCap" | "parcelCollected" | "waitAck" | "slowDelivery" | "slowShopping"
  | "slowCompany" | "slowDrink" | "slowCollect" | "slowFood" | "mealConfirmed" | "parcelClarify"
  | "marketDone" | "marketQuantity" | "marketExtra" | "lunchFoodQuestion" | "callBadLine";
export type RepairMove = Extract<Move, "answer_call" | "ask_identity" | "ask_wait" | "ask_slower" | "ask_repeat" | "not_understood" | "defer_callback">;
export type Help = { nudge: string; chunks: string[]; reply: string };
export type NoticeId = "start" | "wait" | "repeat" | "restaurantClosed" | "kioskEmpty" | "homeEmpty" | "square" | "parcelHome" | "parcelKiosk" | "lunchReady" | "nextPlace";

export type TimeSlot = "morning" | "afternoon" | "evening";
export type CharacterCard = {
  name: string; role: string; look: CharacterLook; place: Place;
  schedule: Record<TimeSlot, Place>; personality: string; speakingStyle: string;
  voiceId: string; wants: string; relationships: Record<string, string>;
};
export type MissionStage = {
  id: string; goal: string; opening: { text: string; translation: string };
  facts: string[]; requiredFacts: string[]; outcomes: string[];
  help: Help;
};
export type MissionDefinition = {
  id: string; title: string; goal: string; kind: "story" | "side" | "event";
  place: Place; characterId: CastId; minDay: number; bands: Band[];
  relationship?: { characterId: string; meetings: number };
  parameters: Record<string, string[]>; complications: { id: string; text: string; opening: string; translation: string }[];
  stages: MissionStage[]; maxTurns: number; priceParameter?: string;
  rewards: { item: string; label: string; quantityParameter?: string }[];
  result: { text: string; translation: string }; generatedContext?: boolean;
};
export type WalkingEvent = { id: string; kind: "call" | "encounter" | "notice"; missionId?: string; text: string; translation: string };
export type GameContent = {
  home: Place; initialWalletCents: number; missions: MissionDefinition[]; events: WalkingEvent[];
  moods: string[]; eventCooldownMs: number; eventChance: number;
};

/** Content and bounded variations for the shared neighborhood episode, not a game-building framework. */
export interface EpisodePack {
  game?: GameContent;
  id: string;
  language: string;
  languageName: string;
  locale: string;
  direction: "ltr" | "rtl";
  title: string;
  neighborhood: string;
  dayLabel: string;
  cast: Record<CastId, { name: string; role: string; look: CharacterLook } & Partial<CharacterCard>>;
  places: { id: Place; name: string; entrance: WorldPoint }[];
  world: NeighborhoodWorld;
  rules: {
    callAfterMs: number; ringMs: number; waitMs: number; patience: number;
    silenceMs: Record<Band, number>; maxTurns: Record<EncounterId, number>;
    companyAfterTurn: number; shoppingMinimumTurns: number; seedOffset: number;
  };
  scripts: Record<ScriptId, Line | Line[]>;
  notices: Record<NoticeId, string>;
  repairLabels: Record<RepairMove, string>;
  detectRepair: (text: string) => Move | null;
  classifyFallback: (state: Episode, text: string) => TurnResult;
  acceptsParcelReply: (name: string, text: string) => boolean;
  help: (state: Episode) => Help;
  copy: {
    items: Record<"tomatoes" | "basil" | "parcel" | "lunch", string>;
    later: string; messagesTitle: string; postcardGreeting: (name: string) => string; stamp: string;
    introEyebrow: string; introTitle: [string, string]; introDescription: string; introCoach: string;
    errandsTitle: string; postcardEyebrow: string;
    phone: { answer: string; decline: string; hangUp: string; showWords: string; hideWords: string; incoming: string; unknown: string; active: string; missed: string; ended: string; caller: string };
    errands: (state: Episode) => { title: string; detail: string }[];
    /** The in-world verb shown when the learner stands at a place. */
    interact: (place: Place, state: Episode) => string;
    /** Messages already on the learner's phone when the day starts. */
    messages: { from: string; text: string; translation: string; time: string }[];
    postcard: (state: Episode) => { text: string; translation: string }[];
  };
}

export function scriptLine(pack: EpisodePack, id: ScriptId, state: Episode, speaker?: CastId): Line {
  const script = pack.scripts[id];
  const variants = Array.isArray(script) ? script : [script];
  const selected = variants[Math.abs(state.seed + pack.rules.seedOffset) % variants.length];
  return {
    speaker: speaker ?? selected.speaker,
    text: selected.text.replaceAll("{name}", state.name),
    translation: selected.translation.replaceAll("{name}", state.name),
  };
}

export function missionFor(pack: EpisodePack, id: string | null | undefined) {
  return pack.game?.missions.find(mission => mission.id === id);
}
export function interpolate(text: string, parameters: Record<string, string>, name = "") {
  return text.replace(/\{([^}]+)\}/g, (_, key: string) => key === "name" ? name : parameters[key] ?? `{${key}}`);
}
export function missionHelp(pack: EpisodePack, state: Episode): Help {
  const run = state.board.find(r => r.id === state.encounter?.runId);
  const mission = missionFor(pack, run?.missionId);
  const stage = mission?.stages.find(s => s.id === state.encounter?.beat);
  if (!run || !stage) return pack.help(state);
  const fill = (text: string) => interpolate(text, run.parameters, state.name);
  return { nudge: fill(stage.help.nudge), chunks: stage.help.chunks.map(fill), reply: fill(stage.help.reply) };
}
