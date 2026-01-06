"use server";

import { transcribeAudio } from "@/lib/gemini";

export const transcribeAudioAction = async (
    base64Audio: string,
    mimeType: string,
    language: string
): Promise<string> => {
    try {
        const transcription = await transcribeAudio(base64Audio, mimeType, language);
        return transcription;
    } catch (error: any) {
        console.error("Transcription Error:", error);
        throw new Error(error.message || "Failed to transcribe audio");
    }
};
