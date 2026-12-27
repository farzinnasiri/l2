import { expect, it } from "vitest";
import { goalStanding, learningGoal } from "./goal";
import { DONT_KNOW, checkedLevel, nextLevelCheckItem, speakingWithSample, type CheckAnswer } from "./level_check/engine";
import { LEVEL_CHECK_ITEMS } from "./level_check/items";
import { LANGUAGES, type LanguageCode } from "./languages";

function takeCheck(language: LanguageCode, ability: number) {
  const answers: CheckAnswer[] = [];
  for (let item = nextLevelCheckItem(language, "some", answers); item; item = nextLevelCheckItem(language, "some", answers)) {
    answers.push({ itemId: item.id, choice: item.level <= ability ? 0 : DONT_KNOW });
  }
  return { level: checkedLevel(language, "some", answers), questions: answers.length };
}

it("places a beginner and an advanced learner apart in every language within ten questions", () => {
  for (const language of Object.keys(LANGUAGES) as LanguageCode[]) {
    const [beginner, advanced] = [takeCheck(language, 130), takeCheck(language, 520)];
    expect(Math.abs(beginner.level.understanding - 130)).toBeLessThan(70);
    expect(Math.abs(advanced.level.understanding - 520)).toBeLessThan(70);
    expect(Math.max(beginner.questions, advanced.questions)).toBeLessThanOrEqual(10);
  }
});

it("never shows two identical answers to one level question", () => {
  for (const items of Object.values(LEVEL_CHECK_ITEMS)) {
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    for (const item of items) expect(new Set(item.options).size).toBe(3);
  }
});

it("ignores repeated answers and lets a written sample move speaking only so far", () => {
  const right = nextLevelCheckItem("it", "some", [])!;
  const once = checkedLevel("it", "some", [{ itemId: right.id, choice: 0 }]);
  expect(checkedLevel("it", "some", Array.from({ length: 9 }, () => ({ itemId: right.id, choice: 0 })))).toEqual(once);
  expect(speakingWithSample(150, 650)).toBe(270);
});

it("asks for a realistic daily time, keeps impossible dates out, and notices falling behind", () => {
  const input = { startScore: 130, language: "it" as const, today: "2026-12-27" };
  const goal = learningGoal({ destination: "conversation", priorities: [], passive: [], months: 6 }, input);
  expect(goal).toMatchObject({ targetDate: "2027-06-27", targetScore: 350 });
  expect(goal.minutesPerDay).toBeGreaterThanOrEqual(60);
  expect(goal.minutesPerDay).toBeLessThanOrEqual(120);
  expect(learningGoal({ ...goal, destination: "mastery", months: 1 }, input).minutesPerDay).toBeLessThanOrEqual(180);
  expect(goalStanding(goal, { score: 130, language: "it", today: "2026-12-27" }).status).toBe("on_course");
  expect(goalStanding(goal, { score: 130, language: "it", today: "2027-04-01" }).status).toBe("behind");
  expect(goalStanding(goal, { score: 350, language: "it", today: "2027-04-01" })).toMatchObject({ status: "reached", share: 1 });
});
