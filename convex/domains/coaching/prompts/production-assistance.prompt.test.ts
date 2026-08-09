import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachProfile } from "../../../../src/domains/coaching/model-runtime";
import { structuredOutput } from "../../../platform/ai/service";
import { checkDraft, expressMeaning, generateNextStep } from "./production-assistance.prompt";

vi.mock("../../../platform/ai/service", () => ({
  structuredOutput: vi.fn(),
}));

const mockedStructuredOutput = vi.mocked(structuredOutput);

function messageContent(messages: unknown, index: number) {
  if (!Array.isArray(messages)) return "";
  const message = messages[index];
  if (typeof message === "string") return message;
  if (message && typeof message === "object" && "content" in message && typeof message.content === "string") {
    return message.content;
  }
  return "";
}

function profile() {
  return {
    learningLanguage: "it",
    proficiencyLevel: 3,
    accessPlanKey: "standard",
  } as unknown as CoachProfile;
}

describe("expressMeaning", () => {
  beforeEach(() => {
    mockedStructuredOutput.mockReset();
  });

  it("appends a requested fragment when the learner already has a draft", async () => {
    mockedStructuredOutput.mockResolvedValue({
      kind: "express_meaning",
      insertion: "append",
      options: [{
        label: "Natural option",
        text: "preparare il pranzo e la cena",
        translation: "prepare lunch and dinner",
        assistanceDepth: "chunk",
        completion: "ready",
        slot: null,
      }],
    });

    const result = await expressMeaning({
      profile: profile(),
      surface: "general_chat",
      draft: "Poi dovevo aiutare il mio amico a",
      meaning: "lunch and dinner",
    });

    expect(result.options[0]).toMatchObject({
      insertion: "append",
      text: "preparare il pranzo e la cena",
    });
  });

  it("allows replacement only when the request explicitly concerns the whole draft", async () => {
    mockedStructuredOutput.mockResolvedValue({
      kind: "express_meaning",
      insertion: "replace",
      options: [{
        label: "Natural rewrite",
        text: "Ieri ho dovuto organizzare molte cose.",
        translation: "Yesterday I had to organize many things.",
        assistanceDepth: "frame",
        completion: "ready",
        slot: null,
      }],
    });

    const result = await expressMeaning({
      profile: profile(),
      surface: "general_chat",
      draft: "Ieri organizzare molte cose",
      meaning: "Rewrite my whole message naturally.",
    });

    expect(result.options[0]?.insertion).toBe("replace");
  });

  it("grounds roleplay suggestions in the active scene and transcript", async () => {
    mockedStructuredOutput.mockResolvedValue({
      kind: "next_step",
      options: [{
        label: "Polite choice",
        text: "Prendo il panino vegetariano, grazie.",
        translation: "I’ll take the vegetarian sandwich, thank you.",
        assistanceDepth: "chunk",
        completion: "ready",
        slot: null,
      }],
    });

    await generateNextStep({
      profile: profile(),
      surface: "roleplay",
      draft: "",
      conversationContext: "Scenario: Lunch order\n[Luca] Cosa preferisce?",
    });

    const messages = mockedStructuredOutput.mock.calls[0]?.[1];
    expect(messageContent(messages, 0)).toContain("This is a live roleplay");
    expect(messageContent(messages, 1)).toContain("Active roleplay context");
    expect(messageContent(messages, 1)).toContain("[Luca] Cosa preferisce?");
  });

  it("identifies Reading Lab checks without importing the full reading into evaluation", async () => {
    mockedStructuredOutput.mockResolvedValue({
      kind: "check",
      verdict: "clear",
      label: "Looks good",
      title: "Natural response",
      explanation: "This is clear and natural.",
      replacement: null,
    });

    await checkDraft({
      profile: profile(),
      surface: "reading_lab",
      draft: "Mi è piaciuta la storia.",
      conversationContext: "A long generated reading that should not be sent for a draft check.",
    });

    const messages = mockedStructuredOutput.mock.calls[0]?.[1];
    expect(messageContent(messages, 0)).toContain("conversation with L2 about a reading");
    expect(messageContent(messages, 1)).not.toContain("A long generated reading");
  });

  it("limits Scene Description checks to the learner's language", async () => {
    mockedStructuredOutput.mockResolvedValue({
      kind: "check",
      verdict: "clear",
      label: "Looks good",
      title: "Natural description",
      explanation: "This is clear and natural.",
      replacement: null,
    });

    await checkDraft({
      profile: profile(),
      surface: "scene_description",
      draft: "La donna prepara il pranzo.",
    });

    const messages = mockedStructuredOutput.mock.calls[0]?.[1];
    expect(messageContent(messages, 0)).toContain("Evaluate the learner's language only");
  });
});
