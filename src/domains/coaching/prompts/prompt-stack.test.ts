import { describe, expect, it } from "vitest";
import { getCoachStyleById, getProficiencyLevelById } from "@/domains/coaching/config";
import type { CoachProfile } from "../model-runtime";
import { buildAdaptiveCoachPolicy } from "./adaptive-policy.prompt";
import { BASE_COACH_SYSTEM_PROMPT } from "./base.prompt";
import { buildGeneralConversationModePrompt } from "./general-conversation.prompt";
import { buildCoachProfileBlock } from "./profile-block.prompt";
import { buildQuickActionPrompt } from "./quick-action.prompt";
import { buildCoachPromptStack, coachPromptTelemetry } from "./stack";
import { buildCoachSurfacePrompt } from "@/domains/l2-presence/prompts/surface-context.prompt";
import type { CoachSurfaceContext } from "@/domains/l2-presence/model";

function profile(overrides: Partial<CoachProfile> = {}) {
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
    ...overrides,
  } as unknown as CoachProfile;
}

describe("coach prompt stack", () => {
  it("grounds L2's judgment in character and language-learning doctrine", () => {
    expect(BASE_COACH_SYSTEM_PROMPT).toContain("learning a language is never just about words");
    expect(BASE_COACH_SYSTEM_PROMPT).toContain("Connection comes before perfection");
    expect(BASE_COACH_SYSTEM_PROMPT).toContain("Input comes first, but it is not enough by itself");
    expect(BASE_COACH_SYSTEM_PROMPT).toContain("Grammar is a map, not the territory");
    expect(BASE_COACH_SYSTEM_PROMPT).toContain("Memory grows through retrieval and re-encounter");
    expect(BASE_COACH_SYSTEM_PROMPT).toContain("Mistakes are hypotheses, not verdicts");
    expect(BASE_COACH_SYSTEM_PROMPT).toContain("Productive discomfort stretches ability");
    expect(BASE_COACH_SYSTEM_PROMPT).toContain("a question is not required at the end of every turn");
    expect(BASE_COACH_SYSTEM_PROMPT).not.toContain("Prefer one correction, one explanation, and one next move");
    expect(BASE_COACH_SYSTEM_PROMPT).not.toContain("saved proficiency");
    expect(BASE_COACH_SYSTEM_PROMPT).not.toContain("active flow");
    expect(BASE_COACH_SYSTEM_PROMPT).not.toContain("contextual prompts");
  });

  it("keeps the learning profile factual instead of duplicating policy", () => {
    const prompt = buildCoachProfileBlock(profile(), "it");
    expect(prompt).toContain("ABOUT THE LEARNER");
    expect(prompt).toContain("Starting level estimate: A1");
    expect(prompt).toContain("How they described their current ability: I don't recognize a single word.");
    expect(prompt).toContain("Broad interest areas: Social Life & Dating");
    expect(prompt).toContain("Specific interests they chose: Formula One");
    expect(prompt).not.toContain("Coach Style");
    expect(prompt).not.toContain("Goals:");
    expect(prompt).not.toContain("Vocabulary range:");
    expect(prompt).not.toContain("Allowed features:");
    expect(prompt).not.toContain("Correction style:");
  });

  it("renders a compatible adaptive policy for every level and Coach Style", () => {
    const proficiencyLevels = [1, 2, 3, 4, 5, 6] as const;
    const coachStyles = [1, 2, 3, 4, 5] as const;
    for (const proficiencyLevel of proficiencyLevels) {
      for (const coachStyle of coachStyles) {
        const prompt = buildAdaptiveCoachPolicy(profile({ proficiencyLevel, coachStyle }), "it");
        expect(prompt).toContain("HOW TO COACH THIS LEARNER");
        expect(prompt).toContain(getProficiencyLevelById(proficiencyLevel).desc);
        expect(prompt).toContain(getCoachStyleById(coachStyle).title);
        expect(prompt).toContain("Use ease and struggle as evidence for ongoing comprehensibility");
        expect(prompt).not.toContain("Correction posture:");
        expect(prompt).not.toContain("Prefer one correction, one explanation, and one next move");
        expect(prompt).not.toContain("This layer");
        expect(prompt).not.toContain("profile is a prior");
        expect(prompt).not.toContain("saved profile");
      }
    }
  });

  it("lets Coach Style change energy and seriousness without replacing L2", () => {
    const insider = buildAdaptiveCoachPolicy(profile({ coachStyle: 1 }), "it");
    const journalist = buildAdaptiveCoachPolicy(profile({ coachStyle: 2 }), "it");
    const catalyst = buildAdaptiveCoachPolicy(profile({ coachStyle: 4 }), "it");
    expect(insider).toContain("light humor");
    expect(journalist).toContain("measured seriousness");
    expect(journalist).toContain("vague language as unfinished reporting");
    expect(catalyst).toContain("biased toward production and forward motion");
  });

  it("uses profile goals and Coach Style as texture rather than a teaching selector in open conversation", () => {
    const tourguide = buildAdaptiveCoachPolicy(
      profile({ proficiencyLevel: 1, coachStyle: 5 }),
      "it",
      "open_conversation",
    );
    const journalist = buildAdaptiveCoachPolicy(
      profile({ proficiencyLevel: 4, coachStyle: 2, learningGoals: [2] }),
      "it",
      "open_conversation",
    );
    expect(tourguide).toContain("Express the learner's selected Coach Style only through the conversational texture");
    expect(tourguide).toContain("Local reactions, light charm, and occasional emojis are welcome");
    expect(tourguide).toContain("usually answer with one fitting emoji of your own");
    expect(tourguide).toContain("The learner wants social language");
    expect(tourguide).toContain("very common Italian, short sentences");
    expect(tourguide).not.toContain("“Tourguide.”");
    expect(tourguide).not.toContain("Connect the present phrase or situation to culture");
    expect(tourguide).not.toContain("Usually introduce one reusable word or chunk");
    expect(tourguide).not.toContain("Correct only what matters");
    expect(journalist).toContain("Favor measured or dry reactions");
    expect(journalist).toContain("use emojis sparingly");
    expect(journalist).toContain("The learner wants professional language");
    expect(journalist).toContain("Converse naturally in Italian");
  });

  it("maps every selected Coach Style to a distinct open-conversation texture", () => {
    const expectedTexture = new Map<1 | 2 | 3 | 4 | 5, string>([
      [1, "Natural reactions, laughter, slang, playful fragments, and occasional emojis can come more freely"],
      [2, "Favor measured or dry reactions over constant exuberance"],
      [3, "Let warmth be quieter"],
      [4, "Short reactions, punchy fragments, and occasional emojis can come more freely"],
      [5, "Local reactions, light charm, and occasional emojis are welcome"],
    ]);

    for (const [coachStyle, texture] of expectedTexture) {
      const prompt = buildAdaptiveCoachPolicy(profile({ coachStyle }), "it", "open_conversation");
      expect(prompt).toContain(texture);
    }
  });

  it("lets beginners use meaningful Italian instead of isolated glosses", () => {
    const prompt = buildAdaptiveCoachPolicy(profile({ proficiencyLevel: 1 }), "it");
    expect(prompt).toContain("Keep Italian present from the beginning");
    expect(prompt).toContain("smallest useful language");
    expect(prompt).toContain("not as an instruction to make the very next reply harder");
    expect(prompt).not.toContain("Usually introduce one reusable word or chunk");
    expect(prompt).not.toContain("Use mostly English");
    expect(prompt).not.toContain("one word, one phrase");
  });

  it("changes explanation language and conversational range at every proficiency level", () => {
    const expected = new Map<1 | 2 | 3 | 4 | 5 | 6, string>([
      [1, "Give explanations, grammar notes, correction reasons, and repairs in plain English"],
      [2, "Explain new wording or grammar briefly in English"],
      [3, "Use a short English explanation when the learner asks for one"],
      [4, "Explain in Italian when the idea is within reach"],
      [5, "Discuss wording and grammar in Italian by default"],
      [6, "Treat English as material for explicit translation or comparison"],
    ]);

    for (const [proficiencyLevel, guidance] of expected) {
      const prompt = buildAdaptiveCoachPolicy(
        profile({ proficiencyLevel }),
        "it",
        "open_conversation",
      );
      expect(prompt).toContain(guidance);
    }
  });

  it("gives C1 and C2 materially different coaching jobs", () => {
    const c1 = buildAdaptiveCoachPolicy(profile({ proficiencyLevel: 5 }), "it");
    const c2 = buildAdaptiveCoachPolicy(profile({ proficiencyLevel: 6 }), "it");
    expect(c1).toContain("advanced user of Italian");
    expect(c1).toContain("domain-specific breakdown as a local gap");
    expect(c2).toContain("near-native user of Italian");
    expect(c2).toContain("professional or regional texture");
    expect(c1).not.toEqual(c2);
  });

  it("describes open conversation directly instead of referring to prompt machinery", () => {
    const prompt = buildGeneralConversationModePrompt();
    expect(prompt).toContain("meaning-first, learning-aware conversation");
    expect(prompt).toContain("Questions are optional");
    expect(prompt).toContain("Accept natural code-switching");
    expect(prompt).toContain("preferred conversational texture determine which expressive forms");
    expect(prompt).toContain("hesitation sounds, fillers, intensifiers, playful fragments");
    expect(prompt).toContain("an occasional emoji");
    expect(prompt).toContain("Do not add them on a quota");
    expect(prompt).not.toContain("shared coach behavior");
    expect(prompt).not.toContain("This mode extends");
    expect(prompt).not.toContain("OVERRIDE");
  });

  it("grounds Reading explanations and reflections in the actual text", () => {
    expect(buildQuickActionPrompt("main_idea")).toContain("exact sentences or phrases from the Reading");
    expect(buildQuickActionPrompt("main_idea")).not.toContain("ask for a short response");
    expect(buildQuickActionPrompt("reading_reflect")).toContain("beyond a summary");
    expect(buildQuickActionPrompt("reading_reflect")).toContain("one concrete sentence");
  });

  it("keeps contextual Reading help focused on the open activity", () => {
    const prompt = buildCoachSurfacePrompt({
      version: 2,
      kind: "reading",
      label: "Reading",
      facts: ["Title: Caos"],
      transientState: [],
      material: [{ kind: "product_content", label: "Reading", text: "Il caos apre strade nuove." }],
      omissions: [],
      diagnostics: { characters: 31, truncated: false, omissionCodes: [] },
      resolvedAt: 1,
    } satisfies CoachSurfaceContext);
    expect(prompt).toContain("CURRENT ACTIVITY: HELP WITH READING");
    expect(prompt).toContain("point to the relevant sentence or short phrase");
    expect(prompt).toContain("Do not bring up attendance, appointments, inactivity");
    expect(prompt).not.toContain("open conversation");
  });

  it("grounds Reading Lab surface help in the verified generated text", () => {
    const prompt = buildCoachSurfacePrompt({
      version: 2,
      kind: "reading_lab",
      label: "Un orto",
      facts: ["The learner selected ‘legami forti’."],
      transientState: [],
      material: [{ kind: "product_content", label: "Reading Lab text", text: "L'orto crea legami forti." }],
      omissions: [],
      diagnostics: { characters: 28, truncated: false, omissionCodes: [] },
      resolvedAt: 1,
    } satisfies CoachSurfaceContext);

    expect(prompt).toContain("CURRENT ACTIVITY: HELP WITH UN ORTO");
    expect(prompt).toContain("prioritize any selected passage");
    expect(prompt).toContain("L'orto crea legami forti.");
  });

  it("reports the revised stack and mode prompt in telemetry", () => {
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
