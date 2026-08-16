import { beforeEach, describe, expect, it, vi } from "vitest";
import { runCoachTurn, runExpressiveCoachTurn } from "../../platform/ai/coach_turn";
import { runGeneralConversationTurn } from "../../platform/ai/general_conversation";
import { generateCoachReply } from "./reply";

vi.mock("../../platform/ai/coach_turn", () => ({
  runCoachTurn: vi.fn(),
  runExpressiveCoachTurn: vi.fn(),
}));

vi.mock("../../platform/ai/general_conversation", () => ({
  runGeneralConversationTurn: vi.fn(),
}));

const mockedRunCoachTurn = vi.mocked(runCoachTurn);
const mockedRunExpressiveCoachTurn = vi.mocked(runExpressiveCoachTurn);
const mockedRunGeneralConversationTurn = vi.mocked(runGeneralConversationTurn);

const profile = {
  learningLanguage: "it",
  proficiencyLevel: 2,
  interests: [],
  interestAreas: [],
  learningGoals: [],
  trainingRhythm: [],
  exposureChannels: [],
  coachStyle: 1,
  accessPlanKey: "standard",
};

const history = [{
  id: "opening",
  role: "assistant" as const,
  content: "Che cosa vedi?",
  createdAt: new Date("2026-08-09T16:23:34.000Z"),
}];

describe("generateCoachReply", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps timestamps out of conversational message content", async () => {
    mockedRunGeneralConversationTurn.mockResolvedValue({ content: "Certo." });

    await generateCoachReply({
      profile,
      learningLanguage: "it",
      flow: { kind: "general" },
      history,
      userMessage: "Aiutami a iniziare.",
    });

    const messages = mockedRunGeneralConversationTurn.mock.calls[0]?.[0] ?? [];
    const conversation = messages.filter((message) => message.role !== "system");
    expect(conversation).toEqual([
      { role: "assistant", content: "Che cosa vedi?" },
      { role: "user", content: "Aiutami a iniziare." },
    ]);
  });

  it("preserves the expression returned by the Scene Description coach", async () => {
    mockedRunExpressiveCoachTurn.mockResolvedValue({
      content: "Certo.",
      expression: "happy",
      sessionDirection: "continue",
    });

    const reply = await generateCoachReply({
      profile,
      learningLanguage: "it",
      history,
      userMessage: "Vedo un tavolo.",
      flow: {
        kind: "scene_description",
        session: {
          request: {
            topic: "a kitchen",
            difficulty: "adaptive",
            complexity: "focused",
            language: "Italian",
          },
          style: "gouache",
          plan: {
            title: "Una pausa",
            sceneSummary: "A person stands beside a table.",
            imagePrompt: "A person beside a table.",
            altText: "A person beside a table.",
            visibleElements: ["a table"],
            languageOpportunities: ["Vedo un tavolo."],
            openingQuestion: "Che cosa vedi?",
          },
        } as never,
      },
    });

    expect(mockedRunCoachTurn).not.toHaveBeenCalled();
    expect(mockedRunExpressiveCoachTurn).toHaveBeenCalledOnce();
    expect(reply).toEqual({ content: "Certo.", expression: "happy", sessionDirection: "continue" });
  });
});
