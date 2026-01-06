import { GoogleGenAI, Type } from "@google/genai";
import { createWideEvent } from "@/lib/wide-events";

export type TranslationResult = {
    termTranslation: string;
    contextTranslation?: string;
};

export type MeaningSuggestion = {
    grammaticalContext: string;   // e.g., "Adjective (Plural Feminine)"
    translation: string;          // e.g., "abandoned places/things"
    contextPhrase: string;        // e.g., "Le case abbandonate sono silenziose."
    contextTranslation: string;   // e.g., "The abandoned houses are quiet."
};

// Use provided model ID or fallback
const MODEL_NAME = "gemini-flash-lite-latest";

const getApiKey = () => {
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing. Check env configuration.");
    return apiKey;
};

export const translateText = async (
    term: string,
    contextPhrase?: string
): Promise<TranslationResult> => {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });

    const prompt = `
Translate the following term into English: "${term}".
${contextPhrase ? `Also translate this context phrase into English: "${contextPhrase}".` : ""}

Return the result strictly as JSON.
`.trim();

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

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    const json = JSON.parse(resultText);
    return {
        termTranslation: json.termTranslation,
        contextTranslation: json.contextTranslation || ""
    };
};

export type ContextAwareMeaning = {
    translation: string;          // The meaning in this specific context
    grammaticalContext: string;   // e.g., "Verb (Past Participle)"
    contextTranslation: string;   // Translation of the full context sentence
};

export const getContextAwareMeaning = async (
    term: string,
    contextSentence: string,
    language: string
): Promise<ContextAwareMeaning> => {
    // Create wide event for translation request
    const wideEvent = createWideEvent('translation_request')
        .set('translation.term', term)
        .set('translation.language', language)
        .set('translation.context_length', contextSentence.length)
        .set('translation.model', MODEL_NAME)
        .startTiming('llm_call');

    const ai = new GoogleGenAI({ apiKey: getApiKey() });

    const prompt = `
You are a language learning assistant. A user is learning ${language} and has selected the word/phrase "${term}" from this sentence:

"${contextSentence}"

Provide the meaning of "${term}" as it is used in THIS SPECIFIC context.

Return:
- translation: The English meaning of the term as used in this context
- grammaticalContext: The grammatical form (e.g., "Verb (Infinitive)", "Noun (Feminine Plural)", "Adjective", "Idiomatic Expression")
- contextTranslation: The full English translation of the context sentence
`.trim();

    try {
        const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        translation: { type: Type.STRING },
                        grammaticalContext: { type: Type.STRING },
                        contextTranslation: { type: Type.STRING }
                    },
                    required: ["translation", "grammaticalContext", "contextTranslation"]
                }
            }
        });

        const resultText = response.text;
        if (!resultText) throw new Error("No response from AI");

        const result = JSON.parse(resultText) as ContextAwareMeaning;

        wideEvent
            .endTiming('llm_call')
            .set('translation.result_length', result.translation.length)
            .success()
            .emit();

        return result;
    } catch (error) {
        wideEvent
            .endTiming('llm_call')
            .failure(error instanceof Error ? error : 'Unknown error')
            .emit();
        throw error;
    }
};

export const generateMeaningSuggestions = async (
    term: string,
    language: string
): Promise<MeaningSuggestion[]> => {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });

    const prompt = `
For the ${language} word "${term}", provide 3-5 of the most common meanings/usages in English.
Focus on the 80/20 rule - the most frequently used meanings that cover most real-world usage.

For each meaning, include:
- grammaticalContext: The grammatical role and form (e.g., "Verb (Past Participle)", "Noun (Masculine Singular)", "Adjective (Plural Feminine)", "Imperative (Plural)")
- translation: The English translation for this specific meaning
- contextPhrase: An example sentence in ${language} demonstrating this usage
- contextTranslation: English translation of the example sentence

Return as a JSON array.
`.trim();

    const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        grammaticalContext: { type: Type.STRING },
                        translation: { type: Type.STRING },
                        contextPhrase: { type: Type.STRING },
                        contextTranslation: { type: Type.STRING }
                    },
                    required: ["grammaticalContext", "translation", "contextPhrase", "contextTranslation"]
                }
            }
        }
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    return JSON.parse(resultText) as MeaningSuggestion[];
};

export const transcribeAudio = async (
    base64Audio: string,
    mimeType: string,
    language: string
): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });

    const systemInstruction = `You are a speech transcription assistant. Your task is to transcribe audio EXACTLY as spoken, with NO corrections, polishing, or improvements.

CRITICAL RULES:
- Transcribe EXACTLY what was said, word for word
- Include ALL fillers (um, uh, well, like, you know, etc.)
- Include hesitations (...) and false starts
- Add appropriate punctuation based on natural pauses
- Preserve the speaker's natural speech patterns
- DO NOT correct grammar or improve the language
- DO NOT remove repetitions or stutters
- DO NOT translate between languages - transcribe in the language spoken

The speaker may use ${language} or English. Transcribe in whichever language is spoken.`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.0-flash-exp',
        contents: {
            parts: [
                {
                    inlineData: {
                        mimeType: mimeType,
                        data: base64Audio
                    }
                },
                {
                    text: `Transcribe this audio. The speaker may be speaking in ${language} or English.`
                }
            ]
        },
        config: {
            systemInstruction: systemInstruction,
        }
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No transcription from AI");

    return resultText.trim();
};

