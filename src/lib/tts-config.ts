
export interface Voice {
    id: string;
    label: string;
    gender: 'Female' | 'Male';
    description: string;
}

export const VOICES: Voice[] = [
    { id: 'Kore', label: 'Kore', gender: 'Female', description: 'Warm & Balanced' },
    { id: 'Zephyr', label: 'Zephyr', gender: 'Female', description: 'Bright & Clear' },
    { id: 'Puck', label: 'Puck', gender: 'Male', description: 'Natural & Direct' },
    { id: 'Charon', label: 'Charon', gender: 'Male', description: 'Deep & Authoritative' },
];

export const DEFAULT_VOICE = VOICES[0].id; // Kore
