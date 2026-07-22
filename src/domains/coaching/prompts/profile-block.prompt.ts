import { getCoachStyleById, getProficiencyLevelById } from "@/domains/coaching/config";
import { INTEREST_AREA_LABELS } from "@/domains/learning-profile/profile-options";
import { LANGUAGES } from "@/domains/learning-profile/languages";
import type { CoachProfile } from "../model-runtime";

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

export function buildCoachProfileBlock(profile: CoachProfile, learningLanguage: string) {
  const language = LANGUAGES[learningLanguage as keyof typeof LANGUAGES]?.label ?? learningLanguage;
  const coachStyle = getCoachStyleById(profile.coachStyle ?? 1);
  const proficiencyLevel = getProficiencyLevelById(profile.proficiencyLevel ?? 1);
  const interestAreas = (profile.interestAreas ?? []).map((interestArea) => INTEREST_AREA_LABELS[interestArea]?.label ?? interestArea);
  const learningGoals = (profile.learningGoals ?? []).map((goal) => LEARNING_GOAL_LABELS[goal] ?? `Goal ${goal}`);

  return `LEARNING PROFILE
Name: ${profile.displayName ?? "Learner"}
Age: ${ageFromBirthYear(profile.birthYear)}
Learning language: ${language}
Proficiency: ${proficiencyLevel.level}
Vocabulary range: ${proficiencyLevel.vocabulary}
Sentence range: ${proficiencyLevel.sentenceLength}
Allowed features: ${proficiencyLevel.features}
Interest areas: ${compactList(interestAreas)}
Goals: ${compactList(learningGoals)}
Preferred coach style: ${coachStyle.title}
Preferred tone: ${coachStyle.tone}
Correction style: ${coachStyle.correctionLevel}`;
}
