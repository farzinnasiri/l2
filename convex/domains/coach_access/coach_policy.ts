import type { CoachPolicySettings } from "./model";

export const COACH_POLICY_KEY = "base";
export const COACH_POLICY_VERSION = 5;

export const SAFE_COACH_POLICY: CoachPolicySettings = {
  limitedGeneralTurnsPerLocalDay: 30,
  limitedSessionsPerLocalDay: 1,
  limitedGeneralTurnsPerSession: 30,
  structuredFlowGraceMinutes: 30,
  coachActivityCounts: { pulse: 1, flow: 1, immersion: 2 },
  enabledStructuredFlows: ["reading_lab", "roleplay", "guided_learning"],
  operationalAiLimits: {
    coach_chat: 200,
    reading_generation: 30,
    roleplay_scenario: 30,
    roleplay_suggestion: 60,
    roleplay_turn: 150,
    roleplay_coach: 150,
    roleplay_review: 30,
    guided_learning: 80,
    scene_description: 30,
  },
};

export const COACH_POLICY_HARD_LIMITS = {
  maxLimitedTurns: 30,
  maxLimitedSessions: 10,
  maxGraceMinutes: 120,
} as const;
