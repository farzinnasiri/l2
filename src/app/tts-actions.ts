"use server";

import { Speed } from "@/types";
import { generateSpeechAudio } from "@/lib/ai-service";

export const generateSpeech = async (
    text: string,
    speed: Speed,
    voiceId: string
): Promise<string> => {
    if (!text.trim()) {
        throw new Error("Text cannot be empty");
    }

    try {
        return await generateSpeechAudio(text, speed, voiceId);
    } catch (error: unknown) {
        console.error("OpenAI TTS Error:", error);
        throw new Error(error instanceof Error ? error.message : "Failed to generate speech");
    }
};
