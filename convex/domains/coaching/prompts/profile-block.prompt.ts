import { interestsInWords } from "../../../../shared/learning-profile/interest_catalog";
import { levelInWords } from "../../../../shared/learning-profile/learner_level";
import { LANGUAGES } from "../../../../shared/learning-profile/languages";
import type { CoachProfile } from "../model_runtime";

function ageFromBirthYear(birthYear?: number) {
  if (!birthYear) return "not specified";
  const currentYear = new Date().getFullYear();
  const age = currentYear - birthYear;
  return age > 0 && age < 120 ? `${age}` : "not specified";
}

export function buildCoachProfileBlock(profile: CoachProfile, learningLanguage: string) {
  const language = LANGUAGES[learningLanguage as keyof typeof LANGUAGES]?.label ?? learningLanguage;

  return `ABOUT THE LEARNER
Use these facts quietly to personalize the conversation. Do not recite them as a dossier, announce them to the learner, or infer a mood, history, or ability that is not listed.

Name: ${profile.displayName ?? "Learner"}
Age: ${ageFromBirthYear(profile.birthYear)}
Language they are learning: ${language}
Level: ${levelInWords(profile.level)}
What they are into: ${interestsInWords(profile.interests).join(", ") || "not specified"}`;
}
