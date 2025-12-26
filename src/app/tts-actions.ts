"use server";

import { GoogleGenAI, Modality } from "@google/genai";
import { Speed } from "@/types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateSpeech = async (
    text: string,
    speed: Speed,
    voiceName: string,
    language: string
): Promise<string> => {
    if (!text.trim()) {
        throw new Error("Text cannot be empty");
    }

    // Determine if this is a single word or a phrase
    const wordCount = text.trim().split(/\s+/).length;
    const isSingleWord = wordCount <= 2;

    // Use different prompts for single words vs phrases
    // Single words: focus on clear pronunciation
    // Phrases: natural conversational flow
    let promptText = "";

    if (isSingleWord) {
        // For single words, still use "say" phrasing but emphasize pronunciation
        if (speed === Speed.Slow) {
            promptText = `Read aloud in ${language}, very slowly and clearly: "${text}"`;
        } else {
            promptText = `Read aloud in ${language}, clearly: "${text}"`;
        }
    } else {
        // For phrases, use natural conversational flow
        if (speed === Speed.Slow) {
            promptText = `Say this ${language} phrase slowly and clearly, articulating every word for a beginner student: "${text}"`;
        } else {
            promptText = `Say this ${language} phrase naturally at a normal conversational speed: "${text}"`;
        }
    }

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: promptText }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: voiceName },
                    },
                },
            },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

        if (!base64Audio) {
            throw new Error("No audio data received from Gemini API");
        }

        return base64Audio;
    } catch (error: any) {
        console.error("Gemini TTS Error:", error);
        throw new Error(error.message || "Failed to generate speech");
    }
};
