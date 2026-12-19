import type { CoachMessage } from "../model";

export const ROTATION_LEARNER_TURNS = 3;

function hash(text: string) {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

export type Rotation = {
  window: number;
  random: (purpose: string) => () => number;
};

export function conversationRotation(history: ReadonlyArray<Pick<CoachMessage, "id" | "role">>, userMessage: string): Rotation {
  const learnerTurns = history.filter((message) => message.role === "user").length;
  return seededRotation(history[0]?.id ?? userMessage, learnerTurns);
}

/** The rotation for any conversation that has a stable anchor and counts the learner's turns. */
export function seededRotation(anchor: string, learnerTurns: number): Rotation {
  const window = Math.floor(learnerTurns / ROTATION_LEARNER_TURNS);
  return {
    window,
    random: (purpose) => {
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

export const FIRST_ROTATION: Rotation = conversationRotation([], "");
