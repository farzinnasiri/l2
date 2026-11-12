import type {
  CoachCapability,
  CoachPolicySettings,
} from "../../../src/domains/coach-access/model";
import type { CoachSessionMode } from "../../../src/domains/coaching/model";

type StructuredCoachFlow = CoachPolicySettings["enabledStructuredFlows"][number];

type CapabilityDefinition = {
  structuredFlow?: StructuredCoachFlow;
  resultPersistence: "required" | "ephemeral" | "none";
  ai?: {
    kind: string;
    fallbackDailyLimit: number;
  };
};

export const COACH_CAPABILITIES = {
  general_conversation: {
    resultPersistence: "required",
    ai: { kind: "coach_chat", fallbackDailyLimit: 200 },
  },
  conversation_focus: {
    resultPersistence: "required",
    ai: { kind: "coach_chat", fallbackDailyLimit: 200 },
  },
  reading_lab_start: {
    structuredFlow: "reading_lab",
    resultPersistence: "required",
    ai: { kind: "reading_generation", fallbackDailyLimit: 30 },
  },
  reading_lab_discuss: {
    structuredFlow: "reading_lab",
    resultPersistence: "required",
    ai: { kind: "coach_chat", fallbackDailyLimit: 200 },
  },
  roleplay_start: {
    structuredFlow: "roleplay",
    resultPersistence: "required",
    ai: { kind: "roleplay_scenario", fallbackDailyLimit: 30 },
  },
  roleplay_suggestion: {
    structuredFlow: "roleplay",
    resultPersistence: "ephemeral",
    ai: { kind: "roleplay_suggestion", fallbackDailyLimit: 60 },
  },
  roleplay_turn: {
    structuredFlow: "roleplay",
    resultPersistence: "required",
    ai: { kind: "roleplay_turn", fallbackDailyLimit: 150 },
  },
  life_episode_turn: {
    structuredFlow: "roleplay",
    resultPersistence: "ephemeral",
    ai: { kind: "roleplay_turn", fallbackDailyLimit: 150 },
  },
  roleplay_coach_help: {
    structuredFlow: "roleplay",
    resultPersistence: "required",
    ai: { kind: "roleplay_coach", fallbackDailyLimit: 150 },
  },
  roleplay_situation_read: {
    structuredFlow: "roleplay",
    resultPersistence: "ephemeral",
    ai: { kind: "roleplay_situation_read", fallbackDailyLimit: 150 },
  },
  guided_learning_start: {
    structuredFlow: "guided_learning",
    resultPersistence: "required",
    ai: { kind: "guided_learning", fallbackDailyLimit: 80 },
  },
  guided_learning_turn: {
    structuredFlow: "guided_learning",
    resultPersistence: "required",
    ai: { kind: "guided_learning", fallbackDailyLimit: 80 },
  },
  scene_description_start: {
    resultPersistence: "required",
    ai: { kind: "scene_description", fallbackDailyLimit: 30 },
  },
  scene_description_turn: {
    resultPersistence: "required",
    ai: { kind: "coach_chat", fallbackDailyLimit: 200 },
  },
  structured_resume: { resultPersistence: "none" },
  structured_finalize: { resultPersistence: "none" },
} satisfies Record<CoachCapability, CapabilityDefinition>;

export function coachCapabilityDefinition(capability: CoachCapability): CapabilityDefinition {
  return COACH_CAPABILITIES[capability];
}

const STRUCTURED_CONTINUATION_MODES: Partial<Record<CoachCapability, CoachSessionMode>> = {
  reading_lab_discuss: "reading_lab",
  roleplay_suggestion: "roleplay",
  roleplay_turn: "roleplay",
  roleplay_coach_help: "roleplay",
  roleplay_situation_read: "roleplay",
  guided_learning_turn: "guided_learning",
  scene_description_turn: "scene_description",
};

export function structuredContinuationMode(capability: CoachCapability) {
  return STRUCTURED_CONTINUATION_MODES[capability];
}
