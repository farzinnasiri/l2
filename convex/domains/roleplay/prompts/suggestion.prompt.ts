import { z } from "zod";
import { structuredOutput } from "../../../platform/ai/service";
import type { CoachProfile } from "../../coaching/model_runtime";
import { INTEREST_AREA_LABELS, PROFICIENCY_LEVELS } from "../../../../shared/learning-profile/profile_options";

const situationSuggestionSchema = z.object({ situation: z.string() });

export type RoleplaySuggestionMode = "surprise" | "remix" | "shape";

function suggestionInstructions(input: {
  mode: RoleplaySuggestionMode;
  bucket?: string;
  baseSituation: string;
  variation?: { timing: string; socialContext: string; friction: string };
}) {
  const variation = input.variation
    ? `\nVariation brief:\n- Timing: ${input.variation.timing}\n- Social context: ${input.variation.socialContext}\n- Friction: ${input.variation.friction}`
    : "";
  if (input.mode === "surprise") {
    return `Create a fresh situation from this randomly selected starting point. Do not infer or preserve any previous user selection.\n\nSelected area: ${input.bucket ?? "not specified"}\nStarting point: ${input.baseSituation}${variation}\n\nUse the starting point and variation brief together. Do not drift into an unrelated familiar scenario.`;
  }
  if (input.mode === "remix") {
    return `Create a new concrete incident for the same selected challenge, rather than a paraphrase of it.\n\nSelected area: ${input.bucket ?? "not specified"}\nChallenge: ${input.baseSituation}${variation}\n\nKeep the learning purpose, but make the place, people, and practical complication follow the variation brief.`;
  }
  return `Turn this learner-written idea into one specific, usable roleplay situation. Preserve its core intent; expand it rather than replacing it with a different task.\n\nLearner's idea: ${input.baseSituation}`;
}

export async function generateRoleplaySuggestion(input: {
  profile: CoachProfile;
  language: string;
  mode: RoleplaySuggestionMode;
  bucket?: string;
  baseSituation: string;
  variation?: { timing: string; socialContext: string; friction: string };
}) {
  const domains = input.profile.interestAreas?.length
    ? input.profile.interestAreas.map((id) => INTEREST_AREA_LABELS[id]?.label ?? id).join(", ")
    : "daily life, work, food, travel";
  const proficiency = PROFICIENCY_LEVELS.find((level) => level.id === input.profile.proficiencyLevel);
  const speechRange = proficiency
    ? `${proficiency.band}. The participant described their ability as: “${proficiency.desc}” ${proficiency.vocabulary} ${proficiency.sentenceLength} ${proficiency.features}`
    : "Unknown. Keep the situation easy to repair without making it childish.";
  const parsed = await structuredOutput(
    situationSuggestionSchema,
    `Write one concrete roleplay situation for a live conversation in ${input.language}.

Participant interests: ${domains}
Current language range: ${speechRange}

${suggestionInstructions(input)}

Requirements:
- Create a specific adult incident, not a textbook category.
- Include the place, social relationship, participant's real-world goal, and one likely complication.
- Make the situation possible to navigate with imperfect language: the participant can understand enough, ask, clarify, repair, and continue.
- Do not write a title. Write one sentence of 18-35 words.`,
    { model: "roleplaySuggestion", name: "roleplay_situation_suggestion", accessPlanKey: input.profile.accessPlanKey },
  );
  return parsed.situation;
}
