import { expect, it } from "vitest";
import { conversationStarters } from "./chat_suggestions";

const learningProfile = { _id: "profile-1", interests: ["formula_one"], language: "it" as const, proficiency: 2 };

it("keeps the same conversation starters for the whole learner day", () => {
  expect(conversationStarters(learningProfile, "2026-12-05")).toEqual(conversationStarters(learningProfile, "2026-12-05"));
  expect(conversationStarters(learningProfile, "2026-12-05").map((starter) => starter.intent)).toEqual(["prepare", "explore", "practice"]);
});

it("does not repeat yesterday's conversation starters", () => {
  const yesterday = conversationStarters(learningProfile, "2026-12-04").map((starter) => starter.message);
  const today = conversationStarters(learningProfile, "2026-12-05").map((starter) => starter.message);
  expect(today.filter((message) => yesterday.includes(message))).toEqual([]);
});

it("starts from zero with the beginner starters", () => {
  const beginner = conversationStarters({ ...learningProfile, proficiency: 0 }, "2026-12-05");
  expect(beginner[1].message).toBe("Teach me one useful word for talking about formula one.");
});
