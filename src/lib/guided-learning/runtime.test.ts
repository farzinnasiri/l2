import { describe, expect, it } from "vitest";
import { buildGuidedLearningPrompt } from "./runtime";
import { customLearningTarget } from "@/lib/learning-targets/catalog";

const baseContext = {
  profile: { proficiency: 2, persona: 1 } as Parameters<typeof buildGuidedLearningPrompt>[0]["profile"],
  request: {
    target: customLearningTarget("football scores"),
    difficulty: "adaptive" as const,
    language: "Italian",
  },
  phase: "check" as const,
  support: "medium" as const,
  challengeLevel: 2,
  turnCount: 0,
  independentSuccesses: 0,
  history: [],
  userMessage: "Begin the session.",
  opening: true,
};

describe("guided learning runtime prompt", () => {
  it("anchors teaching to an observable target and adaptive acquisition loop", () => {
    const prompt = buildGuidedLearningPrompt(baseContext);
    expect(prompt).toContain("football scores");
    expect(prompt).toContain("check -> show -> try -> use -> takeaway");
    expect(prompt).toContain("Do not teach the answer before the diagnostic");
  });

  it("requires varied independent evidence instead of self-reported understanding", () => {
    const prompt = buildGuidedLearningPrompt(baseContext);
    expect(prompt).toContain("genuinely different situation");
    expect(prompt).toContain("independent: the learner produced or understood");
    expect(prompt).toContain("Never declare mastery");
  });

  it("gives L2 a diagnostic teacher character rather than only a loop", () => {
    const prompt = buildGuidedLearningPrompt(baseContext);
    expect(prompt).toContain("experienced private language teacher");
    expect(prompt).toContain("Hold a changing hypothesis about the learner");
    expect(prompt).toContain("Do not reinterpret uncertainty punctuation");
    expect(prompt).toContain("Avoid a quiz conveyor belt");
    expect(prompt).toContain("TEACHING BRIEF");
  });

  it("communicates the soft and hard backend limits only to the coach", () => {
    const prompt = buildGuidedLearningPrompt({ ...baseContext, turnCount: 21 });
    expect(prompt).toContain("must settle the session now");
    expect(prompt).toContain("Do not mention internal phases");
  });
});
