export interface Voice {
    id: string; // "female-1" or "male-1"
    label: string;
    gender: 'Female' | 'Male';
    description: string;
}

export const VOICES: Voice[] = [
    { id: 'female-1', label: 'Female 1', gender: 'Female', description: 'Natural & Balanced' },
    { id: 'male-1', label: 'Male 1', gender: 'Male', description: 'Deep & Clear' },
];

export const DEFAULT_VOICE = VOICES[0].id;
