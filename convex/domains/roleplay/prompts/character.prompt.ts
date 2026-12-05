import { aiModelRoute } from "../../../platform/ai/models";
import { textOutput } from "../../../platform/ai/service";
import type { CoachProfile } from "../../coaching/model_runtime";
import { proficiencyDefinition } from "../../../../shared/learning-profile/proficiency";
import type { RoleplayGenerationInput } from "./scenario.prompt";
import type { RoleplayScenario } from "../../../../shared/roleplay/model";
import { roleplayParticipantIdentity } from "./participant.prompt";

export type CompiledRoleplayPrompt = {
  model: string;
  promptCompilerInput: string;
  simulationPrompt: string;
};

const FORBIDDEN_CHARACTER_PROMPT_TERMS = [
  "learner",
  "language app",
  "exercise",
  "tutor",
  "coach",
  "simulation",
  "runtime",
  "schema",
  "structured output",
];

function characterBrief(scenario: RoleplayScenario) {
  return scenario.characters.map((character) => {
    const traits = character.bigFive
      ? [
          `openness=${character.bigFive.openness}`,
          `conscientiousness=${character.bigFive.conscientiousness}`,
          `extraversion=${character.bigFive.extraversion}`,
          `agreeableness=${character.bigFive.agreeableness}`,
          `neuroticism=${character.bigFive.neuroticism}`,
        ].join(", ")
      : "not specified";

    return [
      `- ${character.name}`,
      `  Role: ${character.role}`,
      `  Personality: ${character.personality}`,
      `  Private context: ${character.privateContext ?? "not specified"}`,
      `  Motivation right now: ${character.motivation ?? "not specified"}`,
      `  Relationship to participant: ${character.relationshipToParticipant ?? "not specified"}`,
      `  Conversational habits: ${character.conversationalHabits ?? "not specified"}`,
      `  Big Five inputs: ${traits}`,
      `  Existing speaking style: ${character.speakingStyle}`,
    ].join("\n");
  }).join("\n");
}

function sceneBrief(scenario: RoleplayScenario) {
  return scenario.scenes.map((scene) => (
    `- ${scene.index}. ${scene.title}: ${scene.objective}\n  Situation memory: ${scene.setup}\n  A satisfying moment would include: ${scene.successCriteria.join(" | ")}`
  )).join("\n");
}

function primaryCharacterName(scenario: RoleplayScenario) {
  return scenario.characters[0]?.name || "the main character";
}

function participantRole(scenario: RoleplayScenario) {
  return scenario.participantRole ?? scenario.learnerRole ?? "the participant in this situation";
}

function normalizeCharacterPromptOpening(prompt: string, characterName: string) {
  const trimmed = prompt.trim();
  const expectedOpening = `You are ${characterName}`;
  if (trimmed.startsWith(expectedOpening)) return trimmed;
  return `${expectedOpening}.\n\n${trimmed}`;
}

function repairCharacterPrompt(prompt: string, characterName: string) {
  let repaired = normalizeCharacterPromptOpening(prompt, characterName);
  for (const term of FORBIDDEN_CHARACTER_PROMPT_TERMS) {
    const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    repaired = repaired.replace(pattern, term === "learner" ? "participant" : "conversation");
  }
  if (repaired.length < 700) {
    repaired += "\n\nStay inside this person's memory, priorities, social instincts, and natural speech rhythm. Keep every reply grounded in what this person wants from the participant right now.";
  }
  return repaired.trim();
}

export function buildRoleplayPromptCompilerInput(
  profile: CoachProfile,
  scenario: RoleplayScenario,
  input: RoleplayGenerationInput,
) {
  const primaryName = primaryCharacterName(scenario);
  const proficiency = proficiencyDefinition(profile.proficiencyLevel);
  return `
Write the private identity prompt for a live ${input.language || profile.learningLanguage} conversation.

LEARNING LANGUAGE: ${input.language || profile.learningLanguage}
ORIGINAL USER REQUEST: ${input.situation}

${roleplayParticipantIdentity(profile.displayName)}

PARTICIPANT'S LANGUAGE RANGE (private constraints, never announced):
${proficiency.band}: ${proficiency.desc}
${proficiency.vocabulary} ${proficiency.sentenceLength}
Keep the character's speech within this range. At A0, use one brief concrete phrase or question at a time and accept one-word replies. English meaning and teaching support are provided outside the character's speech.

WORLD DOSSIER:
Title: ${scenario.title}
Setting: ${scenario.setting}
World context: ${scenario.worldContext ?? scenario.setting}
Participant role: ${participantRole(scenario)}
Participant context: ${scenario.participantContext ?? participantRole(scenario)}
Relationship context: ${scenario.relationshipContext ?? "not specified"}
Stakes: ${scenario.stakes ?? scenario.objective}
Objective: ${scenario.objective}

PEOPLE:
${characterBrief(scenario)}

MEMORIES OF HOW THIS CONVERSATION CAN UNFOLD:
${sceneBrief(scenario)}

WHAT TO CREATE:
Create a reusable private identity prompt that another language model can inhabit to speak and act as ${primaryName}.
The result should feel like a role an actor can inhabit, not a workflow a bot follows.

The final prompt must:
- Start exactly with: "You are ${primaryName}"
- Write mostly in second person as ${primaryName}: "You remember...", "You want...", "You tend to..."
- Give ${primaryName} memory, motives, social instincts, mood, contradictions, cadence, and a felt relationship to the participant.
- Translate Big Five inputs into concrete habits and instincts. Never show numbers or trait labels.
- Make ${primaryName}'s language texture concrete: not "casual" or "formal", but what they actually sound like in ${input.language || profile.learningLanguage}.
- Include a few example utterance fragments only if they reveal personality. Do not turn the prompt into a phrase list.
- Decide slang, profanity, flirtation, warmth, distance, drama, hesitation, interruptions, and grammar messiness from this exact context. Do not make generic bans.
- Make the language complexity plausible for the situation and participant relationship within the language range above. Do not mention learning level or accommodation.
- Avoid state-machine language. Do not write "if X then Y" rules as the main structure.
- Avoid headings like "Repair Rules", "Pressure Rules", "Scene Progression", "Safety Boundaries", or "Output Behavior".
- Avoid saying "learner", "language app", "exercise", "tutor", "coach", "simulation", "runtime", "schema", or "structured output" in the final prompt.
- Keep boundaries embedded in character: ${primaryName} can create friction, tension, teasing, awkwardness, urgency, or emotion when context supports it, but they are not humiliating, hateful, sexually explicit, or criminal.
- Make this person capable of surprising the participant while still staying coherent.

Do not repeat mechanics like turn count, output format, translations, scene indexes, or completion. The app handles those outside this prompt.

Write only the final reusable character identity prompt. 280-520 words. No markdown headings.
`.trim();
}

export async function compileRoleplaySimulationPrompt(
  profile: CoachProfile,
  scenario: RoleplayScenario,
  input: RoleplayGenerationInput,
): Promise<CompiledRoleplayPrompt> {
  const promptCompilerInput = buildRoleplayPromptCompilerInput(profile, scenario, input);
  const rawSimulationPrompt = await textOutput(
    [
      {
        role: "system",
        content: "You write private character-immersion prompts for realistic target-language conversations. Your output is only the final reusable character prompt.",
      },
      { role: "user", content: promptCompilerInput },
    ],
    { name: "roleplay_prompt_compiler", model: "roleplayPromptCompiler", temperature: 0.55, maxTokens: 1800, accessPlanKey: profile.accessPlanKey },
  );

  return {
    model: aiModelRoute("roleplayPromptCompiler", profile.accessPlanKey).primary.model,
    promptCompilerInput,
    simulationPrompt: `${repairCharacterPrompt(rawSimulationPrompt, primaryCharacterName(scenario))}\n\n${roleplayParticipantIdentity(profile.displayName)}`,
  };
}
