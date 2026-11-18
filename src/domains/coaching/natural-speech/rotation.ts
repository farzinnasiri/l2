import type { CoachMessage } from "@/domains/coaching/model";

/**
 * Prompt rotation against regression to the mean.
 *
 * A model shown the same instructions in the same order every turn settles into the same handful of
 * words and shapes. So the voice prompts come in variants that teach the same behavior: rules in a
 * different order, phrased fuller or terser, different examples, a different spotlight. The variant
 * changes every few learner turns.
 *
 * Stateless: the seed comes from the conversation itself (its first message and how many turns the
 * learner has taken), so nothing is stored and a retry of the same turn gets the same prompt.
 */
export const ROTATION_LEARNER_TURNS = 3;

/** FNV-1a: a small, stable string hash. */
function hash(text: string) {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

export type Rotation = {
  /** Which stretch of the conversation this is; changes every ROTATION_LEARNER_TURNS learner turns. */
  window: number;
  /** A fresh random stream for one purpose, so adding a purpose never reshuffles another. */
  random: (purpose: string) => () => number;
};

export function conversationRotation(history: ReadonlyArray<Pick<CoachMessage, "id" | "role">>, userMessage: string): Rotation {
  const anchor = history[0]?.id ?? userMessage;
  const learnerTurns = history.filter((message) => message.role === "user").length;
  const window = Math.floor(learnerTurns / ROTATION_LEARNER_TURNS);
  return {
    window,
    random: (purpose) => {
      // mulberry32
      let state = hash(`${anchor}:${window}:${purpose}`);
      return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
      };
    },
  };
}

export function seededShuffle<T>(values: readonly T[], random: () => number): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function seededPick<T>(values: readonly T[], random: () => number): T {
  return values[Math.floor(random() * values.length)]!;
}

/** A fixed rotation, for callers and tests that want the first variant. */
export const FIRST_ROTATION: Rotation = conversationRotation([], "");
