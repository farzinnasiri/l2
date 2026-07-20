import { ChatOpenAI, tools } from "@langchain/openai";
import OpenAI, { toFile } from "openai";
import { z } from "zod";
import { AI_MODELS, OPENAI_TTS_VOICE_MAP } from "@/platform/ai/models";
import { Speed } from "@/platform/audio/model";
import type { Meaning } from "@/domains/vocabulary/model";
import { createWideEvent } from "@/platform/observability/wide-events";
import { observeGeneration, type AiUsage } from "@/platform/observability/ai-telemetry";
import { TTS_AUDIO_FORMAT } from "@/platform/audio/encoding";

export type TranslationResult = {
    termTranslation: string;
    contextTranslation?: string;
};

export type MeaningSuggestion = {
    grammaticalContext: string;
    translation: string;
    contextPhrase: string;
    contextTranslation: string;
};

export type ContextAwareMeaning = {
    term: string;
    translation: string;
    grammaticalContext: string;
    contextTranslation: string;
};

export type TextModelKind =
    | "guidedLearning"
    | "readingCoach"
    | "roleplayLive"
    | "roleplayCoach"
    | "content"
    | "fast"
    | "roleplayScenario"
    | "roleplayPromptCompiler"
    | "roleplayReviewer"
    | "readingPlanner"
    | "readingWriter"
    | "readingReviewer"
    | "readingStructurer";

export const getOpenAIApiKey = (): string => {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is missing. Add it to the active env file.");
    return apiKey;
};

function modelSupportsTemperature(model: string) {
    return !/^(gpt-5|o[134])(?:[.-]|$)/i.test(model);
}

function chatModelOptions(
    kind: TextModelKind,
    temperature?: number,
    maxTokens?: number,
    reasoningEffort?: "low" | "medium" | "high",
) {
    const model = AI_MODELS[kind];
    return {
        apiKey: getOpenAIApiKey(),
        model,
        ...(modelSupportsTemperature(model) && temperature !== undefined ? { temperature } : {}),
        ...(maxTokens !== undefined ? { maxTokens } : {}),
        ...(reasoningEffort ? { reasoning: { effort: reasoningEffort } } : {}),
    };
}

export function createChatModel(kind: TextModelKind, temperature = 0.7) {
    return new ChatOpenAI(chatModelOptions(kind, temperature));
}

type LangChainResponse = {
    content: unknown;
    id?: string;
    usage_metadata?: {
        input_tokens?: number;
        output_tokens?: number;
        input_token_details?: { cache_read?: number; cache_creation?: number };
        output_token_details?: { reasoning?: number };
    };
    response_metadata?: Record<string, unknown>;
    tool_calls?: unknown[];
};

type ObservedLangChainCall<T> = {
    response: LangChainResponse;
    value: T;
    output?: unknown;
};

function numericMetadata(metadata: Record<string, unknown> | undefined, ...keys: string[]) {
    for (const key of keys) {
        if (typeof metadata?.[key] === "number") return metadata[key];
    }
    return undefined;
}

function stringMetadata(metadata: Record<string, unknown> | undefined, ...keys: string[]) {
    for (const key of keys) {
        if (typeof metadata?.[key] === "string") return metadata[key];
    }
    return undefined;
}

function langChainUsage(response: LangChainResponse): AiUsage | undefined {
    const usage = response.usage_metadata;
    if (!usage) return undefined;
    return {
        inputTokens: usage.input_tokens,
        outputTokens: usage.output_tokens,
        reasoningTokens: usage.output_token_details?.reasoning,
        cacheReadInputTokens: usage.input_token_details?.cache_read,
        cacheCreationInputTokens: usage.input_token_details?.cache_creation,
    };
}

export async function observeLangChainCall<T>(
    input: unknown,
    options: {
        operation: string;
        provider: "openai" | "openrouter";
        model: string;
        modelParameters?: Record<string, unknown>;
        tools?: unknown[];
        baseUrl?: string;
    },
    invoke: () => Promise<ObservedLangChainCall<T>>,
): Promise<T> {
    return await observeGeneration(
        {
            operation: options.operation,
            provider: options.provider,
            model: options.model,
            input,
            modelParameters: options.modelParameters,
            tools: options.tools,
            baseUrl: options.baseUrl,
        },
        async () => {
            const result = await invoke();
            const metadata = result.response.response_metadata;
            return {
                value: result.value,
                output: result.output ?? {
                    role: "assistant",
                    content: result.response.content,
                    ...(result.response.tool_calls?.length ? { tool_calls: result.response.tool_calls } : {}),
                },
                model: stringMetadata(metadata, "model_name", "model"),
                usage: langChainUsage(result.response),
                finishReason: stringMetadata(metadata, "finish_reason", "stop_reason"),
                completionId: result.response.id ?? stringMetadata(metadata, "id", "request_id"),
                providerMetadata: metadata,
                httpStatus: numericMetadata(metadata, "http_status", "status"),
            };
        },
    );
}

export async function structuredOutput<T extends z.ZodType>(
    schema: T,
    prompt: string,
    options: {
        model?: TextModelKind;
        temperature?: number;
        reasoningEffort?: "low" | "medium" | "high";
        name: string;
    },
): Promise<z.infer<T>> {
    const kind = options.model ?? "fast";
    const temperature = options.temperature ?? 0.4;
    const model = new ChatOpenAI(chatModelOptions(kind, temperature, undefined, options.reasoningEffort));
    const structured = model.withStructuredOutput(schema, {
        name: options.name,
        strict: true,
        includeRaw: true,
    });
    return await observeLangChainCall(
        prompt,
        {
            operation: options.name,
            provider: "openai",
            model: AI_MODELS[kind],
            modelParameters: {
                temperature,
                ...(options.reasoningEffort ? { reasoning_effort: options.reasoningEffort } : {}),
            },
        },
        async () => {
            const result = await structured.invoke(prompt);
            if (result.parsed === null) {
                throw new Error(`AI returned invalid structured output for ${options.name}`);
            }
            return {
                response: result.raw as LangChainResponse,
                value: result.parsed as z.infer<T>,
                output: result.parsed,
            };
        },
    );
}

export async function textOutput(
    messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
    options: { name: string; model?: TextModelKind; temperature?: number; maxTokens?: number },
): Promise<string> {
    const kind = options.model ?? "fast";
    const temperature = options.temperature ?? 0.7;
    const model = new ChatOpenAI(chatModelOptions(kind, temperature, options.maxTokens));
    return await observeLangChainCall(
        messages,
        {
            operation: options.name,
            provider: "openai",
            model: AI_MODELS[kind],
            modelParameters: { temperature, ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}) },
        },
        async () => {
            const response = await model.invoke(messages);
            const content = response.content;
            const value = typeof content === "string"
                ? content.trim()
                : content.map(part => typeof part === "string" ? part : part.type === "text" ? part.text : "").join("").trim();
            return { response, value };
        },
    );
}

export async function webSearchTextOutput(
    prompt: string,
    options: { name: string; model?: TextModelKind; temperature?: number; maxTokens?: number },
): Promise<string> {
    const kind = options.model ?? "fast";
    const temperature = options.temperature ?? 0.4;
    const model = new ChatOpenAI(chatModelOptions(kind, temperature, options.maxTokens));
    const searchTool = tools.webSearch({
        search_context_size: "medium",
        userLocation: {
            type: "approximate",
            country: "IT",
            timezone: "Europe/Rome",
        },
    });
    return await observeLangChainCall(
        prompt,
        {
            operation: options.name,
            provider: "openai",
            model: AI_MODELS[kind],
            modelParameters: { temperature, ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}) },
            tools: [searchTool],
        },
        async () => {
            const response = await model.invoke(prompt, { tools: [searchTool] });
            const content = response.content;
            const value = typeof content === "string"
                ? content.trim()
                : content.map(part => typeof part === "string" ? part : part.type === "text" ? part.text : "").join("").trim();
            return { response, value };
        },
    );
}

const translationSchema = z.object({
    termTranslation: z.string(),
    contextTranslation: z.string().nullable(),
});

export const translateText = async (
    term: string,
    contextPhrase?: string
): Promise<TranslationResult> => {
    const result = await structuredOutput(
        translationSchema,
        `
Translate the following term into English: "${term}".
${contextPhrase ? `Also translate this context phrase into English: "${contextPhrase}".` : ""}
Return only the requested structured fields.
`.trim(),
        { model: "fast", temperature: 0.2, name: "translate_term" },
    );

    return {
        termTranslation: result.termTranslation,
        contextTranslation: result.contextTranslation || "",
    };
};

const contextAwareMeaningSchema = z.object({
    term: z.string().trim().min(1),
    translation: z.string(),
    grammaticalContext: z.string(),
    contextTranslation: z.string(),
});

function resolveSaveableTerm(proposedTerm: string, contextSentence: string): string {
    const cleanTerm = proposedTerm.trim().replace(/^["“”']+|["“”']+$/g, "");
    const contextLower = contextSentence.toLocaleLowerCase();
    const directIndex = contextLower.indexOf(cleanTerm.toLocaleLowerCase());

    if (directIndex >= 0) {
        return contextSentence.slice(directIndex, directIndex + cleanTerm.length).trim();
    }

    // A model can occasionally join fragments from adjacent sentences. Keep the
    // first complete fragment that actually exists in the supplied context.
    const matchingFragment = cleanTerm
        .split(/[.!?;]+/)
        .map((fragment) => fragment.trim())
        .filter(Boolean)
        .map((fragment) => ({
            fragment,
            index: contextLower.indexOf(fragment.toLocaleLowerCase()),
        }))
        .find(({ index }) => index >= 0);

    if (matchingFragment) {
        return contextSentence
            .slice(matchingFragment.index, matchingFragment.index + matchingFragment.fragment.length)
            .trim();
    }

    return cleanTerm;
}

export const getContextAwareMeaning = async (
    term: string,
    contextSentence: string,
    language: string
): Promise<ContextAwareMeaning> => {
    const wideEvent = createWideEvent('translation_request')
        .set('translation.term', term)
        .set('translation.language', language)
        .set('translation.context_length', contextSentence.length)
        .set('translation.model', AI_MODELS.fast)
        .startTiming('llm_call');

    try {
        const result = await structuredOutput(
            contextAwareMeaningSchema,
            `
You are a language learning assistant. A user is learning ${language} and selected these characters from a sentence:

"${term}"

Sentence context:

"${contextSentence}"

Return a term field containing the canonical, saveable ${language} word or short phrase to add to the learner's term library.

The selected characters may begin or end mid-word, include a typo-like fragment, or cross two unrelated words. Resolve them from the sentence context:
- Return one coherent word or a single natural phrase, not arbitrary selected characters.
- Complete an obvious partial word or phrase using the exact text in the context.
- Never merge fragments across a sentence boundary or save a mash-up of unrelated words.
- When a selection crosses a boundary, choose the most useful complete word or phrase it overlaps.
- Keep the term in ${language}; do not return English, ellipses, quotation marks, or an explanation in the term field.

Then provide the meaning, grammatical context, and context translation for the resolved term as used in this specific context. Do not describe the user selection as OCR or malformed text.
`.trim(),
            { model: "fast", temperature: 0.2, name: "context_aware_meaning" },
        );

        wideEvent
            .endTiming('llm_call')
            .set('translation.result_length', result.translation.length)
            .success()
            .emit();

        return {
            ...result,
            term: resolveSaveableTerm(result.term, contextSentence),
        };
    } catch (error) {
        wideEvent
            .endTiming('llm_call')
            .failure(error instanceof Error ? error : 'Unknown error')
            .emit();
        throw error;
    }
};

const meaningSuggestionSchema = z.object({
    meanings: z.array(z.object({
        grammaticalContext: z.string(),
        translation: z.string(),
        contextPhrase: z.string(),
        contextTranslation: z.string(),
    })).min(3).max(5),
});

export const generateMeaningSuggestions = async (
    term: string,
    language: string
): Promise<MeaningSuggestion[]> => {
    const result = await structuredOutput(
        meaningSuggestionSchema,
        `
For the ${language} word "${term}", provide 3-5 of the most common meanings/usages in English.
Focus on the 80/20 rule: the most frequently used meanings that cover most real-world usage.

For each meaning, include:
- grammaticalContext: grammatical role and form
- translation: English translation for this specific meaning
- contextPhrase: an example sentence in ${language}
- contextTranslation: English translation of the example sentence
`.trim(),
        { model: "fast", temperature: 0.4, name: "meaning_suggestions" },
    );
    return result.meanings;
};

const distractorSchema = z.object({
    distractors: z.array(z.string()).length(3),
});

export async function generateDistractors(
    correctTerm: string,
    contextPhrase: string,
    language: string,
): Promise<string[]> {
    try {
        const result = await structuredOutput(
            distractorSchema,
            `
You are helping create a language learning quiz. Given a sentence with a missing word, generate 3 plausible but INCORRECT alternative words.

Language: ${language}
Sentence: "${contextPhrase}"
Correct word: "${correctTerm}"

The distractors must be real ${language} words, grammatically plausible, clearly different in meaning, and appropriate for learners.
`.trim(),
            { model: "fast", temperature: 0.5, name: "practice_distractors" },
        );
        return shuffle([correctTerm, ...result.distractors]);
    } catch (error) {
        console.error("Failed to generate distractors:", error);
        return shuffle([correctTerm, "-", "-", "-"]);
    }
}

export async function generateContextIfNeeded(term: string, language: string): Promise<Meaning> {
    return await structuredOutput(
        z.object({
            grammaticalContext: z.string(),
            translation: z.string(),
            contextPhrase: z.string(),
            contextTranslation: z.string(),
        }),
        `
Generate a simple, natural context sentence for the ${language} word "${term}".
Return a learner-friendly meaning, grammatical context, context sentence, and English translation.
`.trim(),
        { model: "fast", temperature: 0.4, name: "term_context" },
    );
}

export const transcribeAudio = async (
    base64Audio: string,
    mimeType: string,
    language: string
): Promise<string> => {
    const openai = new OpenAI({ apiKey: getOpenAIApiKey() });
    const audio = Buffer.from(base64Audio, "base64");
    const extension = mimeType.includes("wav") ? "wav" : mimeType.includes("ogg") ? "ogg" : "webm";
    const file = await toFile(audio, `recording.${extension}`, { type: mimeType || "audio/webm" });
    const response = await openai.audio.transcriptions.create({
        file,
        model: AI_MODELS.transcription,
        language: language.length === 2 ? language : undefined,
        prompt: `Transcribe raw speech for a language learner. Learning language: ${language}. Preserve fillers, hesitations, and stutters. Do not translate.`,
    });
    return response.text.trim();
};

export const generateSpeechAudio = async (
    text: string,
    speed: Speed,
    voiceId: string,
): Promise<string> => {
    const bytes = await generateSpeechFile(text, {
        voiceId,
        speed,
        responseFormat: TTS_AUDIO_FORMAT,
    });
    return Buffer.from(bytes).toString("base64");
};

export const generateSpeechFile = async (
    text: string,
    options: {
        voiceId: string;
        speed?: Speed;
        instructions?: string;
        responseFormat: "mp3" | "pcm";
    },
): Promise<Uint8Array> => {
    const openai = new OpenAI({ apiKey: getOpenAIApiKey() });
    const voice = OPENAI_TTS_VOICE_MAP[options.voiceId] || OPENAI_TTS_VOICE_MAP["female-1"];
    const response = await openai.audio.speech.create({
        model: AI_MODELS.tts,
        voice,
        input: text,
        instructions: options.instructions,
        speed: options.speed === Speed.Slow ? 0.75 : options.speed === Speed.Fast ? 1.25 : 1,
        response_format: options.responseFormat,
    });
    return new Uint8Array(await response.arrayBuffer());
};

function shuffle<T>(array: T[]): T[] {
    return [...array].sort(() => Math.random() - 0.5);
}
