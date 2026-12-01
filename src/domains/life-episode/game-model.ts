import type { LifePoint, LifeRepairMove, LifeText } from "./world-pack";

export type LifeBand = "low" | "mid" | "high";
export type LifeAvatar = "male" | "female";

export type LifeLanguageNote = { learnerSaid: string; better: string; why: string };
export type LifeTurnResult = {
  npcLines: (LifeText & { speakerId: string })[];
  learnerMove: string;
  facts: string[];
  proposedOutcome: string | null;
  npcMood: "neutral" | "warm" | "impatient" | "confused";
  languageNote: LifeLanguageNote | null;
  situation?: string | null;
};

export type LifeMissionRun = {
  id: string;
  missionId: string;
  status: "available" | "completed";
  parameters: Record<string, string>;
  costCents: number;
  facts: string[];
  outcome: string | null;
};

export type LifeRelationship = {
  familiarity: "stranger" | "recognized" | "regular" | "friend";
  meetings: number;
  warmth: number;
};

type Dialogue = {
  id: string;
  characterId: string;
  placeId: string;
  channel: "in_person" | "phone";
  greeted: boolean;
  turn: number;
  lines: (LifeText & { speakerId: string })[];
  situation: string | null;
  repairMoves: LifeRepairMove[];
};

export type LifeDialogueSession = Dialogue & (
  | { mode: "mission"; run: LifeMissionRun; stageIndex: number; stageFacts: string[] }
  | { mode: "free_talk" }
);

export type LifePendingCall = LifeText & {
  eventId: string;
  characterId: string;
  missionId: string;
  remainingMs: number;
};

type ItemStack = { label: string; count: number };

export type LifeGameState = {
  packId: string;
  language: string;
  day: number;
  dayMinutes: number;
  activeDayMs: number;
  totalActiveMs: number;
  name: string;
  avatar: LifeAvatar;
  band: LifeBand;
  phase: "intro" | "exploring" | "ringing" | "dialogue" | "day_summary";
  playerPos: LifePoint;
  placeId: string;
  walletCents: number;
  bag: Record<string, ItemStack>;
  pantry: Record<string, ItemStack>;
  board: LifeMissionRun[];
  selectedMissionId: string | null;
  relationships: Record<string, LifeRelationship>;
  moods: Record<string, string>;
  pendingCall: LifePendingCall | null;
  dialogue: LifeDialogueSession | null;
  notes: LifeLanguageNote[];
  completedMissionIdsToday: string[];
  freeTalkTurnsToday: number;
  workedShiftToday: boolean;
  seed: number;
  rng: number;
  revision: number;
  notice: string;
};

export type LifeGameEvent =
  | { type: "start"; name: string }
  | { type: "set_avatar"; avatar: LifeAvatar }
  | { type: "move_to"; position: LifePoint }
  | { type: "tick"; ms: number }
  | { type: "select_mission"; missionId: string | null }
  | { type: "open_mission_dialogue"; missionId: string }
  | { type: "open_free_talk"; characterId: string }
  | { type: "npc_greeting"; dialogueId: string; result: LifeTurnResult }
  | { type: "reply"; dialogueId: string; turn: number; text: string; result: LifeTurnResult }
  | { type: "close_dialogue" }
  | { type: "answer_call"; eventId: string }
  | { type: "dismiss_call"; eventId: string }
  | { type: "rest_new_day" }
  | { type: "buy_item"; itemId: string }
  | { type: "work_shift" }
  | { type: "unpack_groceries" }
  | { type: "mark_notice"; notice: string };
