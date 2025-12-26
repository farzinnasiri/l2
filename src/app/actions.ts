"use server";

import { translateText, generateMeaningSuggestions, MeaningSuggestion } from "@/lib/gemini";

export async function translate(term: string, contextPhrase?: string) {
    try {
        return await translateText(term, contextPhrase);
    } catch (error) {
        console.error("Translation error:", error);
        const errorMessage = error instanceof Error ? error.message : String(error);
        throw new Error(`Translation failed: ${errorMessage}`);
    }
}

export async function generateMeanings(term: string, language: string): Promise<MeaningSuggestion[]> {
    try {
        return await generateMeaningSuggestions(term, language);
    } catch (error) {
        console.error("Meaning generation error:", error);
        const errorMessage = error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to generate meanings: ${errorMessage}`);
    }
}

