export const ZONE_INTENTS = ["clue", "explain", "choose_for_me", "show", "change_topic", "easier", "lead"] as const;
export type ZoneIntent = (typeof ZONE_INTENTS)[number];

/** One gap Zone can cut in a reply, with two wrong choices that are exact for that gap. */
export type ZoneCloze = { word: string; wrong: [string, string] };

/**
 * A piece of language Zone teaches on purpose. `forms` are the lowercase spellings that count as the item in a
 * sentence; `by` says who uses it first: L2 in its own line, or the learner in a reply.
 */
export type ZoneItem = {
  key: string;
  kind: "intent" | "discovery" | "idiom" | "phrase" | "pattern";
  text: string;
  gloss: string;
  note: string;
  forms: string[];
  cloze: ZoneCloze[];
  level: 1 | 2 | 3;
  by: "l2" | "you";
  intent?: ZoneIntent;
};

/** A photo L2 can show: what to draw, and why it is worth showing. Shared by every learner and language. */
export type ZonePhotoPremise = { key: string; scene: string; detail: string; payoff: string };
