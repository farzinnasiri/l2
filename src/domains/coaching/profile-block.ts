import { getPersonaById, getProficiencyById } from "@/domains/coaching/config";
import { INTEREST_AREA_LABELS } from "@/domains/learning-profile/profile-options";
import { LANGUAGES } from "@/domains/learning-profile/languages";
import type { CoachProfile } from "./model-runtime";

const LEARNING_GOAL_LABELS: Record<number, string> = {
  1: "Social connections",
  2: "Professional advancement",
  3: "Travel and exploration",
  4: "Intellectual growth",
  5: "Relocation/residency",
};

function compactList(values: string[]) {
  return values.length ? values.join(", ") : "not specified";
}

function ageFromBirthYear(birthYear?: number) {
  if (!birthYear) return "not specified";
  const currentYear = new Date().getFullYear();
  const age = currentYear - birthYear;
  return age > 0 && age < 120 ? `${age}` : "not specified";
}

export function buildCoachProfileBlock(profile: CoachProfile, targetLanguage: string) {
  const language = LANGUAGES[targetLanguage as keyof typeof LANGUAGES]?.label ?? targetLanguage;
  const persona = getPersonaById(profile.persona ?? 1);
  const proficiency = getProficiencyById(profile.proficiency ?? 1);
  const domains = (profile.domains ?? []).map((domain) => INTEREST_AREA_LABELS[domain]?.label ?? domain);
  const learningGoals = (profile.learningGoals ?? []).map((goal) => LEARNING_GOAL_LABELS[goal] ?? `Goal ${goal}`);

  return `USER PROFILE
Name: ${profile.displayName ?? "Learner"}
Age: ${ageFromBirthYear(profile.birthYear)}
Target language: ${language}
Proficiency: ${proficiency.level}
Vocabulary range: ${proficiency.vocabulary}
Sentence range: ${proficiency.sentenceLength}
Allowed features: ${proficiency.features}
Interests: ${compactList(domains)}
Goals: ${compactList(learningGoals)}
Preferred coach persona: ${persona.title}
Preferred tone: ${persona.tone}
Correction style: ${persona.correctionLevel}`;
}
