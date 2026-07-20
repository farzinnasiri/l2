import { INTEREST_AREA_LABELS } from "@/domains/learning-profile/profile-options";
import type { CoachProfile } from "@/domains/coaching/model-runtime";
import { ADJACENT_TOPICS } from "@/domains/reading/lab/topics";
import { seededRandom, shuffleWithSeed } from "@/domains/reading/lab/random";

type TopicOverride = {
  topic: string;
  interestAreaId?: string;
  isExploration?: boolean;
};

type Directive = {
  label: string;
  instruction: string;
};

type DescribedDirective = {
  label: string;
  description: string;
};

export type ReadingLabScenario = {
  topic: string;
  topicInterestAreaId: string;
  isExploration: boolean;
  angleDirective: Directive;
  take: DescribedDirective;
  tone: DescribedDirective;
  narratorMode: Directive;
  contentForm: Directive;
};

const ANGLES: Directive[] = [
  {
    label: "concrete tension",
    instruction: "Start from a specific tension or contradiction instead of explaining the topic from above.",
  },
  {
    label: "unexpected consequence",
    instruction: "Focus on a consequence people often miss, then let the reading unfold from there.",
  },
  {
    label: "human cost",
    instruction: "Make the idea matter through decisions, habits, relationships, or social pressure.",
  },
  {
    label: "cultural lens",
    instruction: "Use a culturally plausible lens from the learning language rather than a generic international summary.",
  },
  {
    label: "small scene, larger idea",
    instruction: "Anchor the topic in a vivid small moment, then widen it into the central idea.",
  },
];

const TAKES: DescribedDirective[] = [
  {
    label: "skeptical",
    description: "Question the common story without becoming contrarian for its own sake.",
  },
  {
    label: "sympathetic but sharp",
    description: "Understand why people act this way while still naming the problem clearly.",
  },
  {
    label: "practical",
    description: "Care about what the idea changes in ordinary life, not only abstract theory.",
  },
  {
    label: "provocative",
    description: "Take a defensible opinion that gives the reading energy and direction.",
  },
];

const TONES: DescribedDirective[] = [
  {
    label: "warm and observant",
    description: "Humane, specific, and lightly intimate.",
  },
  {
    label: "dry and intelligent",
    description: "Controlled, a little ironic, but not smug.",
  },
  {
    label: "clear and journalistic",
    description: "Direct, contextual, and grounded in concrete details.",
  },
  {
    label: "reflective",
    description: "Thoughtful and essayistic, with room for ambiguity.",
  },
];

const NARRATOR_MODES: Directive[] = [
  {
    label: "close observer",
    instruction: "The voice notices details and lets them carry meaning.",
  },
  {
    label: "public thinker",
    instruction: "The voice sounds like a writer making an argument for an intelligent reader.",
  },
  {
    label: "situated narrator",
    instruction: "The voice feels located in a real social context, not a neutral classroom.",
  },
];

const CONTENT_FORMS: Directive[] = [
  {
    label: "argument with turn",
    instruction: "Build toward a turn in the idea rather than repeating the premise.",
  },
  {
    label: "scene to reflection",
    instruction: "Begin with a concrete moment, then make it reveal a broader claim.",
  },
  {
    label: "explanation with stakes",
    instruction: "Explain the topic by showing why it matters and what changes because of it.",
  },
  {
    label: "two-sided pressure",
    instruction: "Let two competing pressures shape the reading, then resolve or sharpen the tension.",
  },
];

function pick<T>(items: T[], seed: string, itemIndex: number): T {
  if (items.length === 0) {
    throw new Error("Cannot pick Reading Lab directive from an empty list");
  }
  return shuffleWithSeed(items, seed)[itemIndex % items.length];
}

function fallbackTopicForInterestArea(interestAreaId: string): string {
  return INTEREST_AREA_LABELS[interestAreaId]?.label ?? interestAreaId.replaceAll("_", " ");
}

function selectTopic(
  profile: CoachProfile,
  itemIndex: number,
  seed: string,
  override?: TopicOverride | string,
): Pick<ReadingLabScenario, "topic" | "topicInterestAreaId" | "isExploration"> {
  if (override) {
    const normalized = typeof override === "string" ? { topic: override } : override;
    return {
      topic: normalized.topic,
      topicInterestAreaId: normalized.interestAreaId || "custom",
      isExploration: normalized.isExploration ?? false,
    };
  }

  const interestAreas = profile.interestAreas?.length ? profile.interestAreas : ["general"];
  const interestAreaId = pick(interestAreas, `${seed}-interest-area`, itemIndex);
  const adjacentTopics = ADJACENT_TOPICS[interestAreaId] ?? [];
  const shouldExplore = adjacentTopics.length > 0 && seededRandom(`${seed}-explore-${itemIndex}`) < 0.25;

  if (shouldExplore) {
    return {
      topic: pick(adjacentTopics, `${seed}-adjacent-${interestAreaId}`, itemIndex),
      topicInterestAreaId: interestAreaId,
      isExploration: true,
    };
  }

  return {
    topic: fallbackTopicForInterestArea(interestAreaId),
    topicInterestAreaId: interestAreaId,
    isExploration: false,
  };
}

export function selectReadingLabScenario(
  profile: CoachProfile,
  itemIndex: number,
  topicOverride?: TopicOverride | string,
  seedSalt = "reading-lab",
): ReadingLabScenario {
  const seed = `${seedSalt}-${profile.coachStyle}-${profile.proficiencyLevel}`;
  const topic = selectTopic(profile, itemIndex, seed, topicOverride);

  return {
    ...topic,
    angleDirective: pick(ANGLES, `${seed}-angle`, itemIndex),
    take: pick(TAKES, `${seed}-take`, itemIndex),
    tone: pick(TONES, `${seed}-tone`, itemIndex),
    narratorMode: pick(NARRATOR_MODES, `${seed}-narrator`, itemIndex),
    contentForm: pick(CONTENT_FORMS, `${seed}-form`, itemIndex),
  };
}
