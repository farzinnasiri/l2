"use server";

import { transcribeAudio } from "@/lib/ai-service";

export const transcribeAudioAction = async (
    base64Audio: string,
    mimeType: string,
    language: string
): Promise<string> => {
    try {
        const transcription = await transcribeAudio(base64Audio, mimeType, language);
        return transcription;
    } catch (error: unknown) {
        console.error("Transcription Error:", error);
        throw new Error(error instanceof Error ? error.message : "Failed to transcribe audio");
    }
};
