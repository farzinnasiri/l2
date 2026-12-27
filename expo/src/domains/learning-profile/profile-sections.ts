export const PROFILE_EDIT_LABELS = {
  name: 'Name',
  birthYear: 'Birth year',
  language: 'Language',
  level: 'Level',
  interests: 'Interests',
  goal: 'Goal',
  coachStyle: 'Persona',
} as const;

export type ProfileEditSection = keyof typeof PROFILE_EDIT_LABELS;
export type SetupSection = Extract<ProfileEditSection, 'level' | 'interests' | 'goal'>;

export function isProfileEditSection(value: string | null | undefined): value is ProfileEditSection {
  return typeof value === 'string' && Object.hasOwn(PROFILE_EDIT_LABELS, value);
}

export function isSetupSection(value: string | null | undefined): value is SetupSection {
  return value === 'level' || value === 'interests' || value === 'goal';
}
