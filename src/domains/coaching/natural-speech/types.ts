/**
 * A natural-speech pack: what makes one language sound like a real person texting.
 *
 * The language-agnostic rules live in `prompts/natural-speech.prompt.ts`. A pack only supplies the
 * language's own material: its glue words, reactions, texting habits, what sounds fake in it, and
 * example chats. Adding a language means writing a pack, not new rules.
 */
export type NaturalSpeechPack = {
  /** English name of the language, as the prompt calls it. */
  language: string;
  /** Where the glue-word frequencies come from, so nobody mistakes a guess for a measurement. */
  source: string;
  /** Discourse markers ranked by use. `per1000` only when measured; `easy` marks the beginner-safe ones. */
  glue: Array<{ word: string; per1000?: number; use: string; easy?: boolean }>;
  /** Complete replies of one or two words (or one emoji) that a native friend would send. */
  minimalReplies: string[];
  /** Openers and reactions that come before the answer. */
  reactions: string;
  /** Laughter, abbreviations, punctuation, case. */
  texting: string;
  /** The English and loanwords natives really mix in. */
  mixing: string;
  /** What makes AI text in this language sound fake. */
  avoid: string;
  /** Stiff → natural rewrites. The lesson is the move, not the line. */
  rewrites: Array<{ stiff: string; natural: string[] }>;
  /** Short example chats. Each L2 turn is a list of bubbles. */
  chats: Array<Array<{ learner: string } | { l2: string[] }>>;
  /** Phrases that mark assistant or therapist voice, matched case-insensitively by the naturalness eval. */
  assistantisms: string[];
};
