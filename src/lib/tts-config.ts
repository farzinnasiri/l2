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

// Internal mapping for Google Cloud TTS Neural2 voices
// Format: VoiceID -> Language Code -> Google Voice Name
export const VOICE_MAP: Record<string, Record<string, string>> = {
    'female-1': {
        'it-IT': 'it-IT-Neural2-A',
        'de-DE': 'de-DE-Neural2-C',
        'es-ES': 'es-ES-Neural2-C',
    },
    'male-1': {
        'it-IT': 'it-IT-Neural2-C',
        'de-DE': 'de-DE-Neural2-D',
        'es-ES': 'es-ES-Neural2-B',
    }
};

export function getGCPVoiceName(voiceId: string, languageCode: string): string {
    const voiceMapping = VOICE_MAP[voiceId];
    if (!voiceMapping) return 'it-IT-Neural2-A'; // Fallback

    // Check for exact match or supported language prefix
    // Our app uses 'it', 'de', 'es' in context, but we might need to map to full locale
    const supportedLocales = Object.keys(voiceMapping);

    // Try to find a matching locale (e.g., 'it' matches 'it-IT')
    const match = supportedLocales.find(locale => locale.startsWith(languageCode) || languageCode.startsWith(locale));

    return match ? voiceMapping[match] : 'it-IT-Neural2-A'; // Fallback
}
