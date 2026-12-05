import { expect, it } from "vitest";
import { conversationStarters } from "./chat_suggestions";

const learningProfile = { _id: "profile-1", interests: ["formula_one"], language: "it" as const, proficiency: 2 };

it("keeps the same conversation starters for the whole learner day", () => {
  expect(conversationStarters(learningProfile, "2026-12-05")).toEqual(conversationStarters(learningProfile, "2026-12-05"));
  expect(conversationStarters(learningProfile, "2026-12-05").map((starter) => starter.intent)).toEqual(["prepare", "explore", "practice"]);
});

it("never shows the same starter two days running", () => {
  for (const profile of [
    learningProfile, { ...learningProfile, interests: [] }, { ...learningProfile, _id: "profile-2" }, { ...learningProfile, proficiency: 0 },
  ]) {
    let previous = conversationStarters(profile, "2026-11-01").map((starter) => starter.message);
    for (let day = 2; day <= 60; day += 1) {
      const date = new Date(Date.UTC(2026, 10, day)).toISOString().slice(0, 10);
      const current = conversationStarters(profile, date).map((starter) => starter.message);
      expect(current.filter((message, index) => previous[index] === message)).toEqual([]);
      previous = current;
    }
  }
});

it("starts from zero with the beginner starters, the learner's interest among them", () => {
  const days = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"];
  const explore = days.map((day) => conversationStarters({ ...learningProfile, proficiency: 0 }, day)[1].message);
  expect(explore).toContain("Teach me one useful word for talking about formula one.");
});
