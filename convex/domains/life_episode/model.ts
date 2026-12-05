export const MOVES = ["answer_call", "ask_identity", "ask_wait", "ask_slower", "ask_repeat", "not_understood", "defer_callback", "greeting", "confirm", "decline", "request", "provide_info", "small_talk", "closing", "off_topic", "unintelligible"] as const;
export type Move = typeof MOVES[number];
export const CAST_IDS = ["rita", "davide", "nino", "chiara"] as const;
export type CastId = typeof CAST_IDS[number];
export type Place = "casa" | "mercato" | "piazzetta" | "edicola" | "trattoria";
export type EncounterId = "market" | "call" | "parcel" | "lunch";
export type Beat = "shopping" | "quantity" | "extra" | "hello" | "delivery" | "collect" | "order" | "company" | "resume";
export type Band = "low" | "mid" | "high";
export type Line = { speaker: CastId | "learner"; it: string; en: string };
export type TurnResult = {
  npcLines: { speakerId: CastId; it: string; en: string }[];
  learnerMove: Move;
  facts: string[];
  proposedOutcome: string | null;
  npcMood: "neutral" | "warm" | "impatient" | "confused";
  languageNote: { learnerSaid: string; better: string; why: string } | null;
};
export type Encounter = {
  id: EncounterId; beat: Beat; turn: number; patience: number; elapsedMs: number;
  waitMs: number; slowed: boolean; repeats: number; help: number; maxHelp: number;
  nudged: boolean; identityKnown: boolean; lines: Line[]; prompt: Line;
};
export type EpisodeSnapshot = {
  seed: number; attempt: number; name: string; band: Band;
  phase: "intro" | "exploring" | "ringing" | "encounter" | "resolved" | "postcard";
  place: Place; elapsedMs: number; ringMs: number; callTriggered: boolean;
  callOutcome: string | null; parcel: "waiting" | "home" | "kiosk" | "collected" | "neighbor";
  items: string[]; marketVisited: boolean; company: "pending" | "accepted" | "declined" | "ignored";
  lunchOrdered: boolean; encounter: Encounter | null; notice: string;
  repairMoves: Move[]; silenceTicks: number; maxHelp: number;
  notes: NonNullable<TurnResult["languageNote"]>[];
  outcome: string | null; revision: number;
};
export type Episode = EpisodeSnapshot & { checkpoint: EpisodeSnapshot | null };
export type EpisodeEvent =
  | { type: "start"; name: string }
  | { type: "move"; place: Place }
  | { type: "answer" }
  | { type: "miss_call" }
  | { type: "tick"; ms: number }
  | { type: "reply"; text: string; result?: TurnResult; offline?: boolean }
  | { type: "help" }
  | { type: "continue" }
  | { type: "restart_encounter" };
