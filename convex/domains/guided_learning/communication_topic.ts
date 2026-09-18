import { LANGUAGES, type LanguageCode } from "../../../src/domains/learning-profile/languages";
import { COMMUNICATION_FAMILIES } from "../../../src/domains/guided-learning/communication-catalog";
import {
  assertValidGuidedLearningTopic,
  type GuidedLearningRequirement,
  type GuidedLearningTopic,
} from "../../../src/domains/guided-learning/topic";
import authoring from "./communication-authoring.generated.json";

type AuthoredRequirement = Omit<GuidedLearningRequirement, "id"> & {
  idSuffix: "meaning" | "interaction" | "register";
};

const COMMUNICATION_AUTHORING = authoring as Record<
  string,
  AuthoredRequirement[]
>;

const LEVEL_LABELS = [
  "Beginner 1",
  "Beginner 2",
  "Intermediate 1",
  "Intermediate 2",
  "Advanced 1",
  "Advanced 2",
] as const;
const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export function communicationTopic(input: {
  languageCode: LanguageCode;
  levelId: number;
  familyId: string;
  targetId: string;
}): GuidedLearningTopic | null {
  const family = COMMUNICATION_FAMILIES.find((item) => item.id === input.familyId);
  const target = family?.targets.find((item) => item.id === input.targetId);
  if (!family || !target || input.levelId < 1 || input.levelId > 6) return null;
  const id = `${input.languageCode}.communication.${family.id}.${target.id}.l${input.levelId}`;
  const requirements = COMMUNICATION_AUTHORING[id];
  if (!requirements) throw new Error(`Missing communication authoring for ${id}.`);
  return assertValidGuidedLearningTopic({
    id,
    version: "2026-09-16.1",
    kind: "communication_target",
    languageCode: input.languageCode,
    languageName: LANGUAGES[input.languageCode].label,
    levelId: input.levelId,
    levelLabel: LEVEL_LABELS[input.levelId - 1],
    cefr: CEFR_LEVELS[input.levelId - 1],
    title: target.label,
    outcome: target.outcome,
    familyId: family.id,
    prerequisites: [],
    requirements: requirements.map(({ idSuffix, ...requirement }) => ({
      id: `${id}.${idSuffix}`,
      ...requirement,
    })),
    exclude: [
      "Regional accent imitation, dialect production, and language unrelated to this communication target.",
    ],
    practices: [],
  });
}
