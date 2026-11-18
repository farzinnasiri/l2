export const MOVES = ["answer_call", "ask_identity", "ask_wait", "ask_slower", "ask_repeat", "not_understood", "defer_callback", "greeting", "confirm", "decline", "request", "provide_info", "small_talk", "closing", "off_topic", "unintelligible"] as const;
export type Move = typeof MOVES[number];
export const CAST_IDS = ["merchant", "courier", "host", "colleague"] as const;
export type CastId = string;
export type Place = string;
export type EncounterId = string;
export type Beat = string;
export type Band = "low" | "mid" | "high";
export type Line = { speaker: CastId | "learner"; text: string; translation: string };
export type TurnResult = {
  npcLines: { speakerId: CastId; text: string; translation: string }[];
  learnerMove: Move;
  facts: string[];
  proposedOutcome: string | null;
  npcMood: "neutral" | "warm" | "impatient" | "confused";
  situation?: string | null;
  languageNote: { learnerSaid: string; better: string; why: string } | null;
};
export type MissionRun = {
  id: string; missionId: string; status: "available" | "active" | "completed" | "failed";
  parameters: Record<string, string>; complication: string; facts: string[];
  outcome: string | null; spentCents: number; phrases: string[];
  /** 0 for the first attempt; a retry is a new run with the same parameters and complication. */
  attempt?: number;
};
export type Relationship = { meetings: number; warmth: number };
export type Encounter = {
  missionId: string; runId: string; situation: string; greeted: boolean; id: EncounterId; beat: Beat; turn: number; patience: number; elapsedMs: number;
  waitMs: number; slowed: boolean; repeats: number; help: number; maxHelp: number;
  nudged: boolean; identityKnown: boolean; lines: Line[]; prompt: Line;
};
export type EpisodeSnapshot = {
  day: number; timeSlot: "morning" | "afternoon" | "evening"; walletCents: number;
  bag: Record<string, number>; unlocks: string[]; rng: number; board: MissionRun[];
  selectedMission: string | null; relationships: Record<string, Relationship>;
  moods: Record<string, string>; lastEventMs: number; pendingEvent: string | null; walking: boolean;
  packId: string;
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
  | { type: "select_mission"; missionId: string }
  | { type: "end_day" }
  | { type: "next_day" }
  | { type: "dismiss_event" }
  | { type: "accept_event" }
  | { type: "rest" }
  | { type: "interact"; place: Place }
  | { type: "walked" }
  | { type: "stopped" }
  | { type: "answer" }
  | { type: "miss_call" }
  | { type: "tick"; ms: number }
  | { type: "npc_greeting"; result: TurnResult }
  | { type: "reply"; text: string; result?: TurnResult; offline?: boolean }
  | { type: "help" }
  | { type: "draft_activity" }
  | { type: "continue" }
  | { type: "restart_encounter" };
