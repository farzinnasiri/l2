"use server";

import { translateText } from "@/lib/gemini";

export async function translate(term: string, contextPhrase?: string) {
    try {
        return await translateText(term, contextPhrase);
    } catch (error) {
        console.error("Translation error:", error);
        // Return null or throw? Throwing allows frontend to catch.
        const errorMessage = error instanceof Error ? error.message : String(error);
        throw new Error(`Translation failed: ${errorMessage}`);
    }
}
