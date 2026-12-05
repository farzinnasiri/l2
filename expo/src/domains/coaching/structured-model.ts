import type { FunctionReturnType } from 'convex/server';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { FEATURES } from '@backend/platform/features';
import type { CoachLearningActivityLaunch } from '@/domains/coaching/learning-activity-entry';
import type { LearningTarget } from '@backend/domains/guided_learning/learning_target';

export type Availability = FunctionReturnType<typeof api.domains.coach_access.availability_interface.getStatus>;
export type SpeakingAvailability = FunctionReturnType<typeof api.domains.speaking.interface.availability>;
export type CoachRecord = NonNullable<FunctionReturnType<typeof api.domains.coaching.interface.get>>;
export type CoachProfile = NonNullable<FunctionReturnType<typeof api.domains.learning_profile.interface.getActive>>;
export type StructuredMode = 'roleplay' | 'guided_learning' | 'scene_description' | 'speaking';
export type TextMode = Exclude<StructuredMode, 'speaking'>;
export type SessionPreset = Extract<CoachLearningActivityLaunch, { kind: Exclude<TextMode, 'roleplay'> }>
  | (Extract<CoachLearningActivityLaunch, { kind: 'roleplay' }> & { learningFocus?: LearningTarget; editableSkill?: boolean });
export type ActivityEntry = { id: Id<'masteryMissions'>; launch: CoachLearningActivityLaunch };
export const structuredTitles = {
  roleplay: 'Roleplay',
  guided_learning: 'Learn with L2',
  scene_description: 'Describe a scene',
  speaking: 'Speak with L2',
} satisfies Record<StructuredMode, string>;

export function structuredMode(value: unknown): StructuredMode | null {
  switch (value) {
    case 'roleplay':
    case 'guided_learning':
    case 'scene_description':
    case 'speaking':
      return value;
    default:
      return null;
  }
}

export function structuredEnabled(mode: StructuredMode, profile: CoachProfile) {
  if (mode === 'speaking') return speakingEnabled && profile.learningLanguage === 'it';
  return mode !== 'scene_description' || FEATURES.SCENE_DESCRIPTION_ENABLED;
}

const speakingEnabled = process.env.EXPO_PUBLIC_SPEAKING_ENABLED === 'true';

export function startAllowed(mode: TextMode, access: Availability | undefined) {
  return access?.capabilities[`${mode}_start`].allowed === true;
}

export function turnAllowed(mode: TextMode, access: Availability | undefined, session: CoachRecord) {
  if (!access) return false;
  if (access.capabilities[`${mode}_turn`].allowed) return true;
  if (mode !== 'scene_description' && !access.policy.enabledStructuredFlows.includes(mode)) return false;
  return (session.accessLeaseExpiresAt ?? 0) > access.presentationNow;
}

export function structuredError(reason: unknown, fallback: string) {
  const message = reason && typeof reason === 'object' && 'data' in reason && typeof reason.data === 'string'
    ? reason.data : reason instanceof Error ? reason.message : String(reason);
  if (/COACH_CAPABILITY_UNAVAILABLE|COACH_SCHEDULE_REQUIRED/.test(message)) return 'This activity opens during your Coach Appointment.';
  if (/BUDGET_EXHAUSTED|daily.*limit/i.test(message)) return 'Your allowance for this activity is used up.';
  if (/TURN_CONFLICT/.test(message)) return 'This session changed on another device. Check the latest replies before retrying.';
  return fallback;
}
