import type { LanguageCode } from "../../../shared/learning-profile/languages";
import { CLOSINGS, GREETINGS, type ZoneMoment } from "./opener_words";
import type { ZoneExchange } from "./tables";
import { pick } from "./topics";

export type { ZoneMoment };

/** A repeatable random source, so a choice made from a session and turn comes out the same on every read. */
export function seeded(seed: string) {
  let state = 2166136261;
  for (let index = 0; index < seed.length; index += 1) state = Math.imul(state ^ seed.charCodeAt(index), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507) >>> 0;
    return (state % 100_000) / 100_000;
  };
}

const TIRED = 2;
export const STOP_REPLY = "stop";
export const MORE_REPLY = "more";

/** The handwritten hello every chat opens with, worded for the moment. */
export function greeting(language: LanguageCode, moment: ZoneMoment, random: () => number = Math.random): ZoneExchange {
  const { lines, moods } = GREETINGS[language];
  const line = pick(moment === "again" ? lines.again : [...lines[moment], ...lines.any], random);
  return {
    key: "greeting",
    kind: "greeting",
    beat: "chat",
    topicMove: "first",
    line: { text: line[0], translation: line[1], face: "happy" },
    replies: moods.map((mood, index) => {
      const answer = pick(mood.answers, random);
      const reaction = pick(mood.reactions, random);
      return {
        key: `greeting-${index + 1}`,
        meaning: answer.meaning,
        text: answer.text,
        ...(answer.word ? { word: { text: answer.word[0], translation: answer.word[1] } } : {}),
        wrongWords: answer.word ? answer.word[2] : [],
        reaction: { text: reaction[0], translation: reaction[1], face: mood.face },
        ...(index === TIRED ? { intent: "easier" as const, item: "intent-easier" } : {}),
      };
    }),
  };
}

/** The offer to stop. It is read on every look at the session, so its wording comes from the session and turn rather than chance. */
export function closing(language: LanguageCode, turn: number, late: boolean, seed: string): ZoneExchange {
  const words = CLOSINGS[language];
  const random = seeded(`${seed}:${turn}`);
  const line = pick(late ? words.late : words.lines, random);
  const stopped = pick(words.stopped, random);
  const going = pick(words.going, random);
  return {
    key: `closing-${turn}`,
    kind: "closing",
    beat: "chat",
    topicMove: "continue",
    line: { text: line[0], translation: line[1], face: "happy" },
    replies: [
      { key: STOP_REPLY, meaning: words.stop[1], text: words.stop[0], wrongWords: [], reaction: { text: stopped[0], translation: stopped[1], face: "happy" } },
      { key: MORE_REPLY, meaning: words.more[1], text: words.more[0], wrongWords: [], reaction: { text: going[0], translation: going[1], face: "excited" } },
    ],
  };
}
