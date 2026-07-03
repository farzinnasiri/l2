"use server";

import { translateText, generateMeaningSuggestions, MeaningSuggestion, getContextAwareMeaning, ContextAwareMeaning } from "@/lib/ai-service";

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

export async function getTermMeaning(
    term: string,
    contextSentence: string,
    language: string
): Promise<ContextAwareMeaning> {
    try {
        return await getContextAwareMeaning(term, contextSentence, language);
    } catch (error) {
        console.error("Term meaning error:", error);
        const errorMessage = error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to get term meaning: ${errorMessage}`);
    }
}

