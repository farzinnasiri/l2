import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachProfile } from "../../../../src/domains/coaching/model-runtime";
import type { RoleplayScenario } from "../../../../src/domains/roleplay/model";
import { textOutput } from "../../../platform/ai/service";
import {
  buildRoleplaySituationReadingPrompt,
  generateRoleplaySituationReading,
  type RoleplayCoachContext,
} from "./coach.prompt";

vi.mock("../../../platform/ai/service", () => ({
  textOutput: vi.fn(),
}));

const mockedTextOutput = vi.mocked(textOutput);

function context(): RoleplayCoachContext {
  return {
    profile: {
      proficiencyLevel: 4,
      accessPlanKey: "standard",
    } as unknown as CoachProfile,
    learningLanguage: "Italian",
    scenario: {
      title: "Rafting booking",
      setting: "A rafting centre",
      objective: "Confirm the route and required equipment",
      pressure: "realistic",
      castMode: "one",
      characters: [],
      scenes: [{
        index: 0,
        title: "Check in",
        objective: "Confirm the booking details",
        setup: "The guide needs to know which route the learner booked.",
        successCriteria: [],
      }],
      keyPhrases: [],
      opener: { speakerName: "Marco", content: "Siete qui per la prenotazione?" },
      maxTurns: 8,
      turnTimeLimitSeconds: 60,
    } satisfies RoleplayScenario,
    roleplayHistory: [{
      role: "npc",
      speakerName: "Marco",
      content: "Vi servono il giubbotto e le scarpe?",
      sceneIndex: 0,
      turnIndex: 0,
    }],
    coachHistory: [],
    userMessage: "",
  };
}

describe("roleplay situation reading", () => {
  beforeEach(() => mockedTextOutput.mockReset());

  it("uses one dedicated system prompt instead of the adaptive coach stack", async () => {
    mockedTextOutput.mockResolvedValue("The guide is checking what equipment you need.");

    await generateRoleplaySituationReading(context());

    const messages = mockedTextOutput.mock.calls[0]?.[0];
    expect(messages).toHaveLength(1);
    expect(messages?.[0]).toMatchObject({ role: "system" });
    expect(messages?.[0]?.content).toContain("mainly in clear English");
    expect(messages?.[0]?.content).toContain("two or three meaningfully different paths");
    expect(messages?.[0]?.content).not.toContain("HOW TO COACH THIS LEARNER");
  });

  it("uses level only to calibrate examples and analysis", () => {
    const prompt = buildRoleplaySituationReadingPrompt(context());

    expect(prompt).toContain("do not make the English explanation harder");
    expect(prompt).toContain("short Italian excerpts");
    expect(prompt).toContain("I can survive daily life with simple sentences");
    expect(prompt).toContain("Vi servono il giubbotto e le scarpe?");
  });
});
