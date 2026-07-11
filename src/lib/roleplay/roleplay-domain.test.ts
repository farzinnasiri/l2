import { describe, expect, it } from "vitest";
import { calculateRoleplayReviewScore, canTransitionRoleplay } from "./roleplay-domain";
import { roleplayScenarioSchema } from "./roleplay-generation";

const validScenario = {
  title: "A real scene",
  setting: "A shop at noon",
  participantRole: "Customer",
  worldContext: "The shop is closing soon.",
  participantContext: "You need one item.",
  relationshipContext: "You are strangers.",
  stakes: "You leave without it.",
  objective: "Buy the item",
  pressure: "realistic" as const,
  castMode: "one" as const,
  characters: [{
    id: "clerk", name: "Marta", role: "Clerk", personality: "Direct", privateContext: "Busy",
    motivation: "Close the sale", relationshipToParticipant: "Customer", conversationalHabits: "Short replies",
    bigFive: { openness: 3, conscientiousness: 4, extraversion: 3, agreeableness: 4, neuroticism: 2 }, speakingStyle: "Brief",
  }],
  scenes: [0, 1].map((index) => ({ index, title: `Scene ${index}`, objective: "Continue", setup: "At the counter", setupTranslation: "At the counter", successCriteria: ["Respond"] })),
  keyPhrases: ["Buongiorno", "Vorrei questo", "Grazie"],
  opener: { speakerName: "Marta", content: "Buongiorno", translation: "Hello" },
  maxTurns: 8,
  turnTimeLimitSeconds: 45,
};

describe("roleplay domain", () => {
  it("allows only lifecycle transitions", () => {
    expect(canTransitionRoleplay("draft", "ready")).toBe(true);
    expect(canTransitionRoleplay("active", "completed")).toBe(true);
    expect(canTransitionRoleplay("completed", "active")).toBe(false);
  });

  it("computes the review score deterministically", () => {
    expect(calculateRoleplayReviewScore([{ score: 6 }, { score: 7 }, { score: 8 }])).toBe(7);
    expect(() => calculateRoleplayReviewScore([{ score: 6 }])).toThrow();
  });

  it("rejects invalid scenario bounds and topology", () => {
    expect(roleplayScenarioSchema.safeParse(validScenario).success).toBe(true);
    expect(roleplayScenarioSchema.safeParse({ ...validScenario, maxTurns: 40 }).success).toBe(false);
    expect(roleplayScenarioSchema.safeParse({ ...validScenario, scenes: validScenario.scenes.map((scene, index) => ({ ...scene, index: index + 1 })) }).success).toBe(false);
  });
});
