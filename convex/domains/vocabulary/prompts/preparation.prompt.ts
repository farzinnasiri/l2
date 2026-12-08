import { z } from "zod";
import type { CoachProfile } from "../../coaching/model_runtime";
import { interestById } from "../../../../shared/learning-profile/interest_catalog";
import { LANGUAGES } from "../../../../shared/learning-profile/languages";
import {
  INTEREST_AREA_LABELS,
  PROFICIENCY_LEVELS,
} from "../../../../shared/learning-profile/profile_options";
import {
  DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID,
  DESIRED_LANGUAGE_SELF_QUALITY_BY_ID,
} from "../../../../shared/learning-profile/desired_language_self_catalog";
import type { PreparedTerm } from "../../../../shared/vocabulary/prepared_term";
import { structuredOutput } from "../../../platform/ai/service";

export type TermPreparationProfile = Pick<
  CoachProfile,
  | "learningLanguage"
  | "proficiencyLevel"
  | "interestAreas"
  | "interests"
  | "coachStyle"
  | "desiredLanguageSelf"
  | "accessPlanKey"
>;

const preparedTermSchema = z.object({
  term: z.string().describe("The useful word, expression, or short language chunk in the learning language."),
  meaning: z.string().describe("Its concise English meaning."),
  grammaticalContext: z.string().describe("A short usage or grammar note that helps the learner use it correctly."),
  contextPhrase: z.string().describe("One short, natural sentence in the learning language that demonstrates the Term."),
  contextTranslation: z.string().describe("The English translation of contextPhrase."),
});

function buildPrompt(profile: TermPreparationProfile, count: number, excludedTerms: string[], part?: StarterPart) {
  const language = LANGUAGES[profile.learningLanguage];
  const proficiency = PROFICIENCY_LEVELS.find((level) => level.id === profile.proficiencyLevel);
  const interests = profile.interests.flatMap((id) => {
    const interest = interestById(id);
    return interest ? [interest.label] : [];
  });
  const interestAreas = profile.interestAreas.flatMap((id) => {
    const area = INTEREST_AREA_LABELS[id];
    return area ? [area.label] : [];
  });
  const contexts = profile.desiredLanguageSelf.contexts
    .map((id) => DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID[id].label);
  const qualities = profile.desiredLanguageSelf.qualities
    .map((id) => DESIRED_LANGUAGE_SELF_QUALITY_BY_ID[id].label);
  const proficiencyDescription = proficiency
    ? `${proficiency.level.split(" - ")[0]} — ${proficiency.desc}`
    : `level ${profile.proficiencyLevel}`;

  return [
    {
      role: "system" as const,
      content: `Choose a personal starter vocabulary set for an adult learning ${language.label}. A “Term” in the structured result means one useful word, expression, or short reusable chunk—not a grammar topic or a thematic category.`,
    },
    {
      role: "user" as const,
      content: `Choose exactly ${count} ${language.label} Terms for this learner.

Use an 80/20 principle: choose the smallest core with the greatest practical communicative coverage. Prefer language people constantly reach for in real speech—not merely the most frequent tokens in a corpus. In English, the selection intuition would include things such as "hi/hello", "have", "don't", "I need…", "can you…?", "I don't understand", "because", "still", and "maybe". These are examples of usefulness, not a list to translate mechanically.

The learner information should shape the selection without turning it into niche vocabulary:
- Current ability estimate: ${proficiencyDescription}
- Language scope and support: ${proficiency ? `${proficiency.vocabulary} ${proficiency.sentenceLength} ${proficiency.features}` : "Use clear, concrete everyday language."}
- Interests: ${[...interests, ...interestAreas].join(", ") || "general everyday life"}
- Where the language should matter: ${contexts.join(", ")}
- How they want to sound: ${qualities.join(", ")}

For a beginner, build the essential core. For an experienced learner, apply the same 80/20 principle at their current frontier and avoid elementary language they should already know.

For every Term, give one concise English meaning, a short grammatical or usage note, and one natural context phrase. A context phrase is a short sentence showing real use—for example, for English "have": "Do you have a minute?"

Keep the set varied, immediately useful, natural, and free of duplicates.${part
        ? ` This request is one part of a larger starter set built in parallel. Choose only Terms for this part's focus: ${part.focus}. Other parts cover: ${part.others.join("; ")}.`
        : ""}${excludedTerms.length
        ? ` Do not return any of these existing Terms: ${excludedTerms.join(", ")}.`
        : ""}`,
    },
  ];
}

const STARTER_FOCUSES = [
  "social contact: greetings, thanks, apologies, agreeing and disagreeing, small talk",
  "needs and requests: asking for things and for help, questions, saying you don't understand",
  "everyday actions: the most useful verbs, places, time and quantities",
  "connecting and expressing yourself: connectors, opinions, feelings, plans and hedges",
];
const TERMS_PER_PARALLEL_REQUEST = 20;

type StarterPart = { focus: string; others: string[] };

export function starterParts(count: number) {
  const parts = Math.min(STARTER_FOCUSES.length, Math.ceil(count / TERMS_PER_PARALLEL_REQUEST));
  if (parts <= 1) return [{ count, part: undefined }];
  const focuses = STARTER_FOCUSES.slice(0, parts);
  return focuses.map((focus, index) => ({
    count: Math.floor(count / parts) + (index < count % parts ? 1 : 0),
    part: { focus, others: focuses.filter((other) => other !== focus) },
  }));
}

export function mergeStarterParts(parts: PreparedTerm[][], excludedTerms: string[]) {
  const seen = new Set(excludedTerms.map((term) => term.trim().toLocaleLowerCase()));
  return parts.flat().filter((item) => {
    const key = item.term.trim().toLocaleLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function requestPreparedTerms(profile: TermPreparationProfile, count: number, excludedTerms: string[], part?: StarterPart) {
  const result = await structuredOutput(
    z.object({ terms: z.array(preparedTermSchema).length(count) }),
    buildPrompt(profile, count, excludedTerms, part),
    {
      model: "termPreparation",
      accessPlanKey: profile.accessPlanKey,
      maxTokens: 16_000,
      name: "prepare_personal_terms",
    },
  );
  return result.terms;
}

export async function generatePreparedTerms(
  profile: TermPreparationProfile,
  count: number,
  excludedTerms: string[],
): Promise<PreparedTerm[]> {
  const parts = await Promise.all(starterParts(count).map((request) =>
    requestPreparedTerms(profile, request.count, excludedTerms, request.part)));
  const merged = mergeStarterParts(parts, excludedTerms);
  if (merged.length >= count) return merged.slice(0, count);
  const topUp = await requestPreparedTerms(profile, count - merged.length, [...excludedTerms, ...merged.map((item) => item.term)]);
  return mergeStarterParts([merged, topUp], excludedTerms).slice(0, count);
}
