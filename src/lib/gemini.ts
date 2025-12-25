import { GoogleGenAI, Type } from "@google/genai";

export type TranslationResult = {
    termTranslation: string;
    contextTranslation?: string;
};

// Use provided model ID or fallback
const MODEL_NAME = "gemini-flash-lite-latest";

export const translateText = async (
    term: string,
    contextPhrase?: string
): Promise<TranslationResult> => {
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing. Check env configuration.");

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
Translate the following term into English: "${term}".
${contextPhrase ? `Also translate this context phrase into English: "${contextPhrase}".` : ""}

Return the result strictly as JSON.
`.trim();

    // Note: Using Type compatible with latest @google/genai.

    const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    termTranslation: { type: Type.STRING },
                    contextTranslation: { type: Type.STRING }
                },
                required: ["termTranslation"]
            }
        }
    });

    // response.text is a function in @google/genai? 
    // Docs say response.text()
    // User example says response.text
    // If I get "expression is not callable", then it's a property.
    // I will access it as a property first. If it's undefined, I'll log.
    // Wait, I can cast it or check.
    // The lint said: 'response.text' is possibly 'undefined'.
    // And "This expression is not callable ... Type 'String' has no call signatures."
    // This confirms response.text is a STRING (or undefined), NOT a function.
    // So likely the SDK version installed returns a property.

    const resultText = response.text;

    if (!resultText) throw new Error("No response from AI");

    const json = JSON.parse(resultText);
    return {
        termTranslation: json.termTranslation,
        contextTranslation: json.contextTranslation || ""
    };
};
