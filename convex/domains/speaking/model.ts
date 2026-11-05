import type { Doc } from "../../_generated/dataModel";

export const SPEAKING_POLICY_VERSION = "speaking-v3";
export const SPEAKING_PROMPT_VERSION = "live-speaking-v4";
export const SPEAKING_MODEL_VERSION = "gpt-live-1+terra61-low-v1";
export const SPEAKING_OPEN_CONVERSATION_TARGET_SECONDS = 300;
export const SPEAKING_ACTIVITY_SECONDS = 180;
export const SPEAKING_MINIMUM_START_SECONDS = 60;
export const SPEAKING_DAILY_SECONDS = 300;
export const SPEAKING_CYCLE_SECONDS = 6_000;
export const SPEAKING_CYCLE_MS = 30 * 24 * 60 * 60 * 1_000;
export const SPEAKING_DAILY_START_ATTEMPTS = 10;
export const SPEAKING_PILOT_CONCURRENCY = 2;
export const SPEAKING_RECONCILIATION_ATTEMPTS = 3;
export const SPEAKING_RECONCILIATION_RETRY_MS = 15_000;
export const SPEAKING_OBSERVATION_DRAIN_MS = 15_000;
// Terra lists at about ten times Luna's token price. The cap keeps the same
// amount of delegated language help before a live call closes.
export const SPEAKING_DELEGATED_SPEND_LIMIT_USD = 0.2;
export const SPEAKING_DELEGATED_IN_FLIGHT_ALLOWANCE_USD = 0.05;

export function delegatedSpendRequiresClose(observedSpendUsd: number) {
  return observedSpendUsd >= (
    SPEAKING_DELEGATED_SPEND_LIMIT_USD
    - SPEAKING_DELEGATED_IN_FLIGHT_ALLOWANCE_USD
  );
}

export type SpeakingVoice = Doc<"speakingSessions">["voice"];
export type SpeakingHelpIntent = "slower" | "repeat" | "help_me_start" | "continue";

export type SpeakingSessionContext = {
  learningLanguage: string;
  clarificationLanguage: string;
  startingLevelDescription: string;
  beginnerSupport: boolean;
  coachStyleGuidance: string | null;
  mode: "open_conversation" | "planned_practice";
  topic: string | null;
  communicationAim: string | null;
  usefulChunks: string[];
  recentContext: string | null;
};

export type SpeakingTranscriptFragment = {
  speaker: "learner" | "l2";
  eventId: string;
  delta: string;
  startMs: number;
  endMs: number;
  receiverSequence: number;
};
