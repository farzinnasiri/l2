import { describe, expect, it } from "vitest";
import type { CoachProfile } from "../model_runtime";
import { buildCoachPromptStack, buildStableCoachContext, coachPromptTelemetry } from "./stack";

function profile(languageArchetype?: string | null): CoachProfile {
  return {
    displayName: "Test learner",
    learningLanguage: "it",
    proficiencyLevel: 1,
    interestAreas: ["social_life"],
    interests: ["formula_one"],
    coachStyle: 1,
    desiredLanguageSelf: { contexts: ["friendships"], qualities: ["quick_witted"] },
    languageArchetype,
    trainingRhythm: [],
    exposureChannels: [],
    accessPlanKey: "standard",
  } as unknown as CoachProfile;
}

describe("coach prompt stack", () => {
  it("adds the selected expression to direct turns while keeping stable context unchanged", () => {
    const selectedProfile = profile("it-passionate");
    const messages = buildCoachPromptStack({
      profile: selectedProfile,
      learningLanguage: "it",
      adaptivePosture: "open_conversation",
      flowPrompt: "CURRENT ACTIVITY: OPEN CONVERSATION",
      userMessage: "Ciao",
    });
    const stableContext = buildStableCoachContext(selectedProfile, "it", "open_conversation");

    expect(messages.find((message) => message.content.startsWith("THE LEARNER'S CHOSEN EXPRESSION"))).toMatchObject({
      role: "system",
    });
    expect(coachPromptTelemetry(messages)).toMatchObject({
      "prompt.language_archetype_present": true,
    });
    expect(stableContext.some((message) => message.content.startsWith("THE LEARNER'S CHOSEN EXPRESSION")))
      .toBe(false);
  });

  it("leaves direct prompt layers unchanged when the expression is empty or for another language", () => {
    for (const languageArchetype of [undefined, null, "", "fr-poetic"]) {
      const messages = buildCoachPromptStack({
        profile: profile(languageArchetype),
        learningLanguage: "it",
        adaptivePosture: "open_conversation",
        flowPrompt: "CURRENT ACTIVITY: OPEN CONVERSATION",
        userMessage: "Ciao",
      });

      expect(messages.some((message) => message.content.startsWith("THE LEARNER'S CHOSEN EXPRESSION")))
        .toBe(false);
      expect(coachPromptTelemetry(messages)["prompt.language_archetype_present"]).toBe(false);
    }
  });
});
