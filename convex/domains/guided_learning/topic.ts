import type { LanguageCode } from "../../../shared/learning-profile/languages";

export type GuidedLearningMode = "lesson" | "practice";
export type GuidedLearningTopicKind = "chapter" | "communication_target";

export type GuidedLearningRequirement = {
  id: string;
  outcome: string;
  focus: string[];
  examples: Array<{ target: string; english: string }>;
  commonErrors: string[];
  acceptableEvidence: string;
  evidenceMode: "text" | "listening" | "speech";
};

export type GuidedLearningRequirementSeed = Omit<
  GuidedLearningRequirement,
  "examples" | "commonErrors" | "evidenceMode"
> & {
  examples?: GuidedLearningRequirement["examples"];
  commonErrors?: string[];
  evidenceMode?: GuidedLearningRequirement["evidenceMode"];
};

export type GuidedLearningAssistance = {
  kind: "hint" | "template" | "generated_answer" | "translation" | "correction";
  depth: "partial" | "full";
  source: "production_dock" | "teacher";
};

export type GuidedLearningInputMode = "text" | "audio" | "mixed";

export type GuidedLearningAudioEvidence = {
  kind: "listening_stimulus" | "learner_speech";
  audioId: string;
  script: string | null;
};

export type GuidedLearningPracticeSlot = {
  id: string;
  index: number;
  requirementIds: string[];
  transferBrief: string;
};

export type GuidedLearningTopic = {
  id: string;
  version: string;
  kind: GuidedLearningTopicKind;
  languageCode: LanguageCode;
  languageName: string;
  levelId: number;
  levelLabel: string;
  cefr: string;
  title: string;
  outcome: string;
  familyId: string | null;
  prerequisites: string[];
  requirements: GuidedLearningRequirement[];
  exclude: string[];
  practices: GuidedLearningPracticeSlot[];
};

export type GuidedLearningTopicSeed = Omit<
  GuidedLearningTopic,
  "version" | "prerequisites" | "requirements"
> & {
  version: string;
  prerequisites?: string[];
  requirements: GuidedLearningRequirementSeed[];
};

const AUDIO_REQUIRED_TOPIC_IDS = new Set([
  "it.a1.sounds-and-spelling",
  "it.b2.connected-standard-italian",
  "es.a1.sounds-stress-and-spelling",
  "es.b2.stress-and-accents-in-connected-language",
  "fr.a1.sounds-and-written-french",
  "fr.b2.connected-standard-french",
  "de.a1.sounds-spelling-and-noun-capitals",
]);

export function guidedLearningTopicRequiresAudio(topicId: string) {
  return AUDIO_REQUIRED_TOPIC_IDS.has(topicId);
}

export function resolveGuidedLearningTopicEvidence(
  topic: GuidedLearningTopicSeed,
): GuidedLearningTopic {
  const defaultMode = guidedLearningTopicRequiresAudio(topic.id) ? "speech" : "text";
  return {
    ...topic,
    prerequisites: topic.prerequisites ?? [],
    requirements: topic.requirements.map((requirement) => ({
      ...requirement,
      examples: requirement.examples ?? [],
      commonErrors: requirement.commonErrors ?? [],
      evidenceMode: requirement.evidenceMode ?? defaultMode,
    })),
  };
}

export type GuidedLearningSelectionInput = {
  mode: GuidedLearningMode;
  topicId: string;
  practiceSlotId: string | null;
  familyId?: string;
  targetId?: string;
};

export type GuidedLearningTask = {
  id: string;
  instruction: string;
  requirementIds: string[];
  contextKey: string;
  contextFamily:
    | "transaction"
    | "schedule"
    | "personal"
    | "work"
    | "travel"
    | "social"
    | "service"
    | "narrative"
    | "instruction"
    | "comparison"
    | "other";
  answerRevealing: boolean;
};

export type GuidedLearningRequirementAssessment = {
  requirementId: string;
  result: "not_assessed" | "struggling" | "supported" | "independent";
  observation: string;
};

export type GuidedLearningCompletionProposal =
  | "continue"
  | "completion_check"
  | "pause"
  | "end_incomplete";

export function assertValidGuidedLearningTopic(
  topic: GuidedLearningTopic,
): GuidedLearningTopic {
  const requirementIds = topic.requirements.map((item) => item.id);
  const requirementSet = new Set(requirementIds);
  if (requirementIds.length === 0 || requirementSet.size !== requirementIds.length) {
    throw new Error(`Invalid requirements for guided-learning topic ${topic.id}.`);
  }
  for (const requirement of topic.requirements) {
    if (
      !requirement.id.startsWith(`${topic.id}.`)
      || requirement.focus.length === 0
      || requirement.examples.length < 2
      || requirement.examples.length > 4
      || requirement.examples.some(
        (example) => !example.target.trim() || !example.english.trim(),
      )
      || requirement.commonErrors.length === 0
      || requirement.commonErrors.some((error) => !error.trim())
      || !requirement.outcome.trim()
      || !requirement.acceptableEvidence.trim()
    ) {
      throw new Error(`Invalid requirement ${requirement.id} in ${topic.id}.`);
    }
  }
  if (
    new Set(topic.prerequisites).size !== topic.prerequisites.length
    || topic.prerequisites.some((id) => id.startsWith(`${topic.id}.`))
  ) {
    throw new Error(`Invalid prerequisites for guided-learning topic ${topic.id}.`);
  }
  if (topic.kind === "communication_target") {
    if (topic.practices.length !== 0 || !topic.familyId) {
      throw new Error(`Invalid communication target ${topic.id}.`);
    }
    return topic;
  }
  if (topic.familyId !== null || topic.practices.length < 2 || topic.practices.length > 4) {
    throw new Error(`Invalid chapter practice structure for ${topic.id}.`);
  }
  const practiceIds = new Set<string>();
  const coveredRequirementIds = new Set<string>();
  topic.practices.forEach((practice, index) => {
    if (
      practiceIds.has(practice.id)
      || practice.index !== index + 1
      || practice.requirementIds.length === 0
      || practice.requirementIds.some((id) => !requirementSet.has(id))
    ) {
      throw new Error(`Invalid practice ${practice.id} in ${topic.id}.`);
    }
    practiceIds.add(practice.id);
    practice.requirementIds.forEach((id) => coveredRequirementIds.add(id));
  });
  const finalRequirements = new Set(
    topic.practices[topic.practices.length - 1].requirementIds,
  );
  if (
    requirementIds.some((id) => !coveredRequirementIds.has(id))
    || requirementIds.some((id) => !finalRequirements.has(id))
  ) {
    throw new Error(`Incomplete practice coverage for ${topic.id}.`);
  }
  return topic;
}
