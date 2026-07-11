import { getPersonaById, getProficiencyById } from "@/constants/chat-config";
import { DOMAIN_LABELS } from "@/constants/onboarding";
import { LANGUAGES } from "@/constants/languages";
import type { CoachProfile } from "./types";

const MISSION_LABELS: Record<number, string> = {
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
  const domains = (profile.domains ?? []).map((domain) => DOMAIN_LABELS[domain]?.label ?? domain);
  const missions = (profile.missions ?? []).map((mission) => MISSION_LABELS[mission] ?? `Mission ${mission}`);

  return `USER PROFILE
Name: ${profile.displayName ?? "Learner"}
Age: ${ageFromBirthYear(profile.birthYear)}
Target language: ${language}
Proficiency: ${proficiency.level}
Vocabulary range: ${proficiency.vocabulary}
Sentence range: ${proficiency.sentenceLength}
Allowed features: ${proficiency.features}
Interests: ${compactList(domains)}
Goals: ${compactList(missions)}
Preferred coach persona: ${persona.title}
Preferred tone: ${persona.tone}
Correction style: ${persona.correctionLevel}`;
}
