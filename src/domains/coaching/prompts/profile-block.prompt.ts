import { getProficiencyLevelById } from "@/domains/coaching/config";
import { interestById } from "@/domains/learning-profile/interests";
import { INTEREST_AREA_LABELS } from "@/domains/learning-profile/profile-options";
import { LANGUAGES } from "@/domains/learning-profile/languages";
import type { CoachProfile } from "../model-runtime";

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
  const proficiencyLevel = getProficiencyLevelById(profile.proficiencyLevel ?? 1);
  const interestAreas = (profile.interestAreas ?? []).map((interestArea) => INTEREST_AREA_LABELS[interestArea]?.label ?? interestArea);
  const interests = (profile.interests ?? []).map((interest) => interestById(interest)?.label ?? interest);
  const proficiencyBand = proficiencyLevel.level.split(" - ")[0];

  return `ABOUT THE LEARNER
Use these facts quietly to personalize the conversation. Do not recite them as a dossier, announce them to the learner, or infer a mood, history, or ability that is not listed.

Name: ${profile.displayName ?? "Learner"}
Age: ${ageFromBirthYear(profile.birthYear)}
Language they are learning: ${language}
Starting level estimate: ${proficiencyBand}
How they described their current ability: ${proficiencyLevel.desc}
Broad interest areas: ${compactList(interestAreas)}
Specific interests they chose: ${compactList(interests)}`;
}
