import type { LanguageCode } from "../languages";
import { boundedLevelScore, HIGHEST_LEVEL_SCORE, type LearnerLevel } from "../learner_level";
import { LEVEL_CHECK_ITEMS, type LevelCheckItem, type LevelCheckKind } from "./items";

export const CHECK_STARTS = [
  { id: "words", label: "A few words", note: "Hello, thank you, a coffee please", score: 100 },
  { id: "some", label: "I get by", note: "Simple chats, with gaps", score: 240 },
  { id: "comfortable", label: "I’m comfortable in it", note: "I can talk about most things", score: 430 },
] as const;

export type CheckStart = (typeof CHECK_STARTS)[number]["id"];
export type CheckAnswer = { itemId: string; choice: number };
export const DONT_KNOW = -1;

export const MOST_CHECK_ITEMS = 10;
const FEWEST_CHECK_ITEMS = 7;
const SURE_ENOUGH = 42;
const START_SPREAD = 170;
const USUAL_SPEAKING_GAP = 30;
const STEEPNESS = 32;
const LUCKY_GUESS = 0.2;
const OTHER_KIND_WEIGHT = 0.45;
const GRID = Array.from({ length: HIGHEST_LEVEL_SCORE / 10 + 1 | 0 }, (_, index) => index * 10);

function itemsFor(language: LanguageCode) {
  return LEVEL_CHECK_ITEMS[language];
}

export function levelCheckItem(language: LanguageCode, itemId: string) {
  return itemsFor(language).find((item) => item.id === itemId);
}

function chanceRight(ability: number, difficulty: number) {
  return LUCKY_GUESS + (1 - LUCKY_GUESS) / (1 + Math.exp((difficulty - ability) / STEEPNESS));
}

function belief(kind: LevelCheckKind, language: LanguageCode, start: CheckStart, answers: readonly CheckAnswer[]) {
  const centre = CHECK_STARTS.find((option) => option.id === start)!.score - (kind === "say" ? USUAL_SPEAKING_GAP : 0);
  const logs = GRID.map((ability) => {
    let log = -((ability - centre) ** 2) / (2 * START_SPREAD ** 2);
    for (const answer of answers) {
      const item = levelCheckItem(language, answer.itemId);
      if (!item) continue;
      const right = chanceRight(ability, item.level);
      log += Math.log(answer.choice === 0 ? right : 1 - right) * (item.kind === kind ? 1 : OTHER_KIND_WEIGHT);
    }
    return log;
  });
  const top = Math.max(...logs);
  const weights = logs.map((log) => Math.exp(log - top));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const mean = GRID.reduce((sum, ability, index) => sum + ability * weights[index], 0) / total;
  const variance = GRID.reduce((sum, ability, index) => sum + (ability - mean) ** 2 * weights[index], 0) / total;
  return { mean, spread: Math.sqrt(variance) };
}

export function levelCheckBelief(language: LanguageCode, start: CheckStart, answers: readonly CheckAnswer[]) {
  const understanding = belief("understand", language, start, answers);
  const speaking = belief("say", language, start, answers);
  return {
    level: { understanding: boundedLevelScore(understanding.mean), speaking: boundedLevelScore(speaking.mean) } satisfies LearnerLevel,
    spread: Math.max(understanding.spread, speaking.spread),
  };
}

export function nextLevelCheckItem(language: LanguageCode, start: CheckStart, answers: readonly CheckAnswer[]): LevelCheckItem | null {
  if (answers.length >= MOST_CHECK_ITEMS) return null;
  const { level, spread } = levelCheckBelief(language, start, answers);
  if (answers.length >= FEWEST_CHECK_ITEMS && spread <= SURE_ENOUGH) return null;
  const kind: LevelCheckKind = answers.length % 2 ? "say" : "understand";
  const aim = kind === "say" ? level.speaking : level.understanding;
  const used = new Set(answers.map((answer) => answer.itemId));
  return itemsFor(language)
    .filter((item) => item.kind === kind && !used.has(item.id))
    .sort((left, right) => Math.abs(left.level - aim) - Math.abs(right.level - aim))[0] ?? null;
}

export function shownOptions(item: LevelCheckItem, seed: number) {
  const turn = (seed + [...item.id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0)) % 6;
  const orders = [[0, 1, 2], [1, 0, 2], [1, 2, 0], [0, 2, 1], [2, 0, 1], [2, 1, 0]];
  return orders[turn].map((choice) => ({ choice, text: item.options[choice] }));
}

export function checkedLevel(language: LanguageCode, start: CheckStart, answers: readonly CheckAnswer[]) {
  const distinct = [...new Map(answers.map((answer) => [answer.itemId, answer])).values()].slice(0, MOST_CHECK_ITEMS);
  return levelCheckBelief(language, start, distinct).level;
}

const SAMPLE_WEIGHT = 0.65;
const FURTHEST_SAMPLE_CAN_MOVE = 120;

export function speakingWithSample(tapped: number, sample: number) {
  const move = Math.max(-FURTHEST_SAMPLE_CAN_MOVE, Math.min(FURTHEST_SAMPLE_CAN_MOVE, (sample - tapped) * SAMPLE_WEIGHT));
  return boundedLevelScore(tapped + move);
}
