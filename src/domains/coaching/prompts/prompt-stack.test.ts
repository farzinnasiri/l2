import { describe, expect, it } from "vitest";
import type { CoachProfile } from "../model-runtime";
import { buildGeneralConversationModePrompt } from "./general-conversation.prompt";
import { buildCoachPromptStack, coachPromptTelemetry } from "./stack";

function profile(): CoachProfile {
  return {
    displayName: "Test learner",
    learningLanguage: "it",
    proficiencyLevel: 1,
    interestAreas: ["social_life"],
    interests: ["formula_one"],
    coachStyle: 1,
    learningGoals: [1],
    trainingRhythm: [],
    exposureChannels: [],
    accessPlanKey: "standard",
  } as unknown as CoachProfile;
}

describe("coach prompt stack", () => {
  it("reports the assembled prompt layers in telemetry", () => {
    const messages = buildCoachPromptStack({
      profile: profile(),
      learningLanguage: "it",
      adaptivePosture: "open_conversation",
      flowPrompt: "CURRENT ACTIVITY: OPEN CONVERSATION",
      extraSystemPrompts: [buildGeneralConversationModePrompt()],
      userMessage: "Ciao",
    });

    expect(coachPromptTelemetry(messages)).toMatchObject({
      "prompt.stack_version": 14,
      "prompt.personality_version": 12,
      "prompt.base_present": true,
      "prompt.profile_present": true,
      "prompt.adaptive_policy_present": true,
      "prompt.personality_present": true,
      "prompt.conversation_recall_present": false,
      "prompt.daily_mood_present": false,
    });
  });
});
