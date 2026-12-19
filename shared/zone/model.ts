export const ZONE_FACES = ["happy", "excited", "surprised", "playful"] as const;
export type ZoneFace = (typeof ZONE_FACES)[number];

export const ZONE_SAYS = ["tap", "fill", "type", "write"] as const;
export type ZoneSay = (typeof ZONE_SAYS)[number];

export type ZoneOutcome = "right" | "close" | "miss" | "skip";
export type ZonePhrase = { text: string; translation: string };
export type ZoneLine = ZonePhrase & { face: ZoneFace };

export type ZoneGap = { before: string; word: string; after: string; cue: string };

export type ZoneReplyView = {
  key: string;
  meaning: string;
  text: string;
  gap: ZoneGap | null;
  choices: string[];
  reaction: ZoneLine;
};

export type ZoneTurnView = {
  key: string;
  turn: number;
  line: ZoneLine;
  say: ZoneSay;
  closing: boolean;
  focus: boolean;
  cue: string | null;
  photo: string | null;
  replies: ZoneReplyView[];
};

export type ZoneLevelUp = { term: string; from: number; to: number };

export type ZoneMessage = {
  key: string;
  from: "l2" | "you";
  text: string;
  translation?: string;
  face?: ZoneFace;
  photo?: string;
  outcome?: ZoneOutcome;
  correction?: string;
  note?: string;
  levelUp?: ZoneLevelUp;
  word?: { text: string; translation: string; saved: boolean; level?: number };
};

export const ZONE_REPLY_PATIENCE_MS = 3_000;
export const ZONE_MESSAGE_MAX_LENGTH = 400;
