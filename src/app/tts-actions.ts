"use server";

import { TextToSpeechClient } from "@google-cloud/text-to-speech";
import { Speed } from "@/types";
import { getGCPVoiceName } from "@/lib/tts-config";

// Initialize client with explicit API key if available, or rely on ADC/env vars
const client = new TextToSpeechClient({
    apiKey: process.env.GCP_TTS_API_KEY
});

// Map app language code ('it', 'de', 'es') to GCP language code
const LANGUAGE_CODE_MAP: Record<string, string> = {
    'Italian': 'it-IT',
    'German': 'de-DE',
    'Spanish': 'es-ES',
    // Fallback/Safety
    'it': 'it-IT',
    'de': 'de-DE',
    'es': 'es-ES'
};

export const generateSpeech = async (
    text: string,
    speed: Speed,
    voiceId: string,
    languageName: string
): Promise<string> => {
    if (!text.trim()) {
        throw new Error("Text cannot be empty");
    }

    // 1. Resolve Language Code
    const languageCode = LANGUAGE_CODE_MAP[languageName] || LANGUAGE_CODE_MAP[languageName.toLowerCase()] || 'it-IT';

    // 2. Resolve Voice Name
    const name = getGCPVoiceName(voiceId, languageCode);

    // 3. Set speaking rate
    // 1.0 is normal, 0.7 is slower for clarity
    const speakingRate = speed === Speed.Slow ? 0.7 : 1.0;

    // 4. Configure Request
    const request = {
        input: { text: text },
        voice: {
            languageCode: languageCode,
            name: name,
        },
        audioConfig: {
            audioEncoding: 'MP3' as const,
            speakingRate: speakingRate,
            pitch: 0.0,
        },
    };

    try {
        const [response] = await client.synthesizeSpeech(request);

        if (!response.audioContent) {
            throw new Error("No audio content received from Google Cloud TTS");
        }

        // Return base64 string
        return response.audioContent.toString('base64');
    } catch (error: any) {
        console.error("Google Cloud TTS Error:", error);
        throw new Error(error.message || "Failed to generate speech");
    }
};
