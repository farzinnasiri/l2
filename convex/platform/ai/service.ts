import { ToolMessage, type BaseMessageLike } from "@langchain/core/messages";
import { ChatOpenAI, tools } from "@langchain/openai";
import { ChatOpenRouter } from "@langchain/openrouter";
import OpenAI, { toFile } from "openai";
import { z } from "zod";
import {
  aiModelRoute,
  OPENAI_TTS_VOICE_MAP,
  SPECIALIZED_AI_MODELS,
  type AiModelRoute,
  type AiReasoningEffort,
  type AiTextWorkload,
} from "./models";
import { Speed } from "../../../src/platform/audio/model";
import type { Meaning } from "../../../src/domains/vocabulary/model";
import { exampleContainsPhrase } from "../../../src/domains/vocabulary/phrase-pack";
import { createWideEvent } from "../../../src/platform/observability/wide-events";
import {
  observeGeneration,
  type AiUsage,
} from "../observability/ai_telemetry_core";
import { TTS_AUDIO_FORMAT } from "../../../src/platform/audio/encoding";
import { conversationalPcmToMp3 } from "./speech_encoding";
import {
  contextAwareMeaningPrompt,
  contextAwareMeaningSchema,
} from "../../domains/vocabulary/prompts/context-aware-meaning.prompt";
import { recallDistractorsPrompt } from "../../domains/practice/prompts/distractors.prompt";

export type TranslationResult = {
  termTranslation: string;
  contextTranslation?: string;
};

export type MeaningSuggestion = {
  grammaticalContext: string;
  translation: string;
  examples: Array<{ text: string; translation: string }>;
};

export type ContextAwareMeaning = {
  term: string;
  translation: string;
  grammaticalContext: string;
  examples: Array<{ text: string; translation: string }>;
};

export const getOpenAIApiKey = (): string => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey)
    throw new Error(
      "OPENAI_API_KEY is missing. Add it to the active env file.",
    );
  return apiKey;
};

function getOpenRouterApiKey(): string {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey)
    throw new Error(
      "OPENROUTER_API_KEY is missing from the Convex environment.",
    );
  return apiKey;
}

function isGpt6Family(model: string) {
  return /^gpt-6(?:[.-]|$)/i.test(model);
}

function modelSupportsTemperature(model: string) {
  return model !== "chat-latest" && !/^(gpt-[56]|o[134])(?:[.-]|$)/i.test(model);
}

function temperatureTelemetry(route: AiModelRoute, temperature: number) {
  return route.provider === "openrouter" ||
    modelSupportsTemperature(route.model)
    ? { temperature }
    : {};
}

function usesMaxCompletionTokens(model: string) {
  return model === "chat-latest" || /^(gpt-[56]|o[134])(?:[.-]|$)/i.test(model);
}

function tokenLimitOptions(route: AiModelRoute, maxTokens?: number) {
  if (maxTokens === undefined) return {};
  if (usesMaxCompletionTokens(route.model)) {
    return { modelKwargs: { max_completion_tokens: maxTokens } };
  }
  return { maxTokens };
}

function tokenLimitTelemetry(route: AiModelRoute, maxTokens?: number) {
  if (maxTokens === undefined) return {};
  return usesMaxCompletionTokens(route.model)
    ? { max_completion_tokens: maxTokens }
    : { max_tokens: maxTokens };
}

function openAiModelOptions(
  route: AiModelRoute,
  temperature?: number,
  maxTokens?: number,
  reasoningEffort?: AiReasoningEffort,
) {
  const effort = reasoningEffort ?? route.reasoningEffort;
  const tokenOptions = tokenLimitOptions(route, maxTokens);
  return {
    apiKey: getOpenAIApiKey(),
    model: route.model,
    ...(modelSupportsTemperature(route.model) && temperature !== undefined
      ? { temperature }
      : {}),
    ...tokenOptions,
    // LangChain may not recognize newly released GPT-6 variants yet.
    ...(isGpt6Family(route.model) && effort
      ? { modelKwargs: { ...tokenOptions.modelKwargs, reasoning_effort: effort } }
      : {}),
    ...(effort ? { reasoning: { effort } } : {}),
  };
}

function createModel(
  route: AiModelRoute,
  options: {
    temperature?: number;
    maxTokens?: number;
    reasoningEffort?: AiReasoningEffort;
    useResponsesApi?: boolean;
    timeoutMs?: number;
    maxRetries?: number;
  },
) {
  if (route.provider === "openrouter") {
    return new ChatOpenRouter(route.model, {
      apiKey: getOpenRouterApiKey(),
      ...(options.temperature !== undefined
        ? { temperature: options.temperature }
        : {}),
      ...(options.maxTokens !== undefined
        ? { maxTokens: options.maxTokens }
        : {}),
      siteName: "L2",
    });
  }
  if (options.useResponsesApi) {
    const effort = options.reasoningEffort ?? route.reasoningEffort;
    return new ChatOpenAI({
      apiKey: getOpenAIApiKey(), model: route.model, useResponsesApi: true,
      reasoning: { effort },
      ...(isGpt6Family(route.model) && effort
        ? { modelKwargs: { reasoning: { effort } } }
        : {}),
      maxTokens: options.maxTokens,
      timeout: options.timeoutMs,
      maxRetries: options.maxRetries,
    });
  }
  return new ChatOpenAI({
    ...openAiModelOptions(route, options.temperature, options.maxTokens, options.reasoningEffort),
    timeout: options.timeoutMs,
    maxRetries: options.maxRetries,
  });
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

function numericMetadata(
  metadata: Record<string, unknown> | undefined,
  ...keys: string[]
) {
  for (const key of keys) {
    if (typeof metadata?.[key] === "number") return metadata[key];
  }
  return undefined;
}

function stringMetadata(
  metadata: Record<string, unknown> | undefined,
  ...keys: string[]
) {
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
    properties?: Record<string, string | number | boolean>;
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
      properties: options.properties,
    },
    async () => {
      const result = await invoke();
      const metadata = result.response.response_metadata;
      return {
        value: result.value,
        output: result.output ?? {
          role: "assistant",
          content: result.response.content,
          ...(result.response.tool_calls?.length
            ? { tool_calls: result.response.tool_calls }
            : {}),
        },
        model: stringMetadata(metadata, "model_name", "model"),
        usage: langChainUsage(result.response),
        finishReason: stringMetadata(metadata, "finish_reason", "stop_reason"),
        completionId:
          result.response.id ?? stringMetadata(metadata, "id", "request_id"),
        providerMetadata: metadata,
        httpStatus: numericMetadata(metadata, "http_status", "status"),
      };
    },
  );
}

export async function structuredOutput<T extends z.ZodType>(
  schema: T,
  prompt:
    string | BaseMessageLike[],
  options: {
    model: AiTextWorkload;
    temperature?: number;
    reasoningEffort?: AiReasoningEffort;
    accessPlanKey?: string;
    maxTokens?: number;
    name: string;
    timeoutMs?: number;
    maxRetries?: number;
    telemetryProperties?: Record<string, string | number | boolean>;
    onUsage?: (usage: AiUsage | undefined) => void;
  },
): Promise<z.infer<T>> {
  const kind = options.model;
  const temperature = options.temperature ?? 0.4;
  const route = aiModelRoute(kind, options.accessPlanKey);
  const invoke = async (modelRoute: AiModelRoute, fallback: boolean) => {
    const model = createModel(modelRoute, {
      temperature,
      maxTokens: options.maxTokens,
      reasoningEffort: options.reasoningEffort,
      useResponsesApi: modelRoute.provider === "openai" && isGpt6Family(modelRoute.model),
      timeoutMs: options.timeoutMs,
      maxRetries: options.maxRetries,
    });
    const structured = model.withStructuredOutput(schema, {
      name: options.name,
      strict: true,
      includeRaw: true,
    });
    return await observeLangChainCall(
      prompt,
      {
        operation: fallback ? `${options.name}_fallback` : options.name,
        provider: modelRoute.provider,
        model: modelRoute.model,
        modelParameters: {
          ...temperatureTelemetry(modelRoute, temperature),
          ...tokenLimitTelemetry(modelRoute, options.maxTokens),
          reasoning_effort:
            options.reasoningEffort ?? modelRoute.reasoningEffort,
          fallback,
        },
        ...(modelRoute.provider === "openrouter"
          ? { baseUrl: "https://openrouter.ai/api/v1" }
          : {}),
        properties: options.telemetryProperties,
      },
      async () => {
        const result = await structured.invoke(prompt);
        if (result.parsed === null) {
          throw new Error(
            `AI returned invalid structured output for ${options.name}`,
          );
        }
        options.onUsage?.(langChainUsage(result.raw as LangChainResponse));
        return {
          response: result.raw as LangChainResponse,
          value: result.parsed as z.infer<T>,
          output: result.parsed,
        };
      },
    );
  };
  try {
    return await invoke(route.primary, false);
  } catch (error) {
    if (
      route.primary.provider === route.fallback.provider &&
      route.primary.model === route.fallback.model
    )
      throw error;
    return await invoke(route.fallback, true);
  }
}

export type ConversationTool = {
  name: string;
  description: string;
  schema: z.ZodType;
  execute: (input: unknown) => Promise<unknown>;
};

// A bounded tool exchange; writes must be idempotent because callers can retry a turn.
export async function conversationToolOutput<T extends z.ZodType>(
  schema: T,
  prompt: BaseMessageLike[],
  availableTools: ConversationTool[],
  options: { model: AiTextWorkload; accessPlanKey?: string; telemetryProperties?: Record<string, string | number | boolean> },
): Promise<z.infer<T>> {
  const route = aiModelRoute(options.model, options.accessPlanKey);
  const definitions = [
    ...availableTools.map(({ name, description, schema: parameters }) => ({ name, description, schema: parameters })),
    { name: "respond", description: "Finish the turn with the learner-facing response after required tools have succeeded.", schema },
  ];
  const messages: BaseMessageLike[] = [...prompt];
  const invoke = async (modelRoute: AiModelRoute, step: number, fallback: boolean) => {
    const model = createModel(modelRoute, { temperature: 0.78, maxTokens: 4096, useResponsesApi: true }).bindTools(definitions);
    return await observeLangChainCall(messages, {
      operation: fallback ? "chat_general_tools_fallback" : "chat_general_tools",
      provider: modelRoute.provider,
      model: modelRoute.model,
      tools: definitions,
      modelParameters: { reasoning_effort: modelRoute.reasoningEffort, fallback },
      properties: { ...options.telemetryProperties, "tools.step": step },
    }, async () => {
      const response = await model.invoke(messages);
      return { response, value: response };
    });
  };
  for (let step = 0; step < 6; step += 1) {
    const response = await invoke(route.primary, step, false).catch(async (error: unknown) => {
      if (route.primary.provider === route.fallback.provider && route.primary.model === route.fallback.model) throw error;
      return await invoke(route.fallback, step, true);
    });
    const calls = response.tool_calls ?? [];
    if (!calls.length) {
      messages.push(response);
      messages.push({ role: "system", content: "Finish by calling respond with your reply. Do not claim a save or lookup unless its tool succeeded." });
      continue;
    }
    messages.push(response);
    for (const call of calls) {
      if (call.name === "respond" && calls.length === 1) {
        const parsed = schema.safeParse(call.args);
        if (parsed.success) return parsed.data;
        messages.push(new ToolMessage({ tool_call_id: call.id!, content: JSON.stringify({ error: parsed.error.message }) }));
        continue;
      }
      const tool = availableTools.find((item) => item.name === call.name);
      const parsed = tool?.schema.safeParse(call.args);
      const result = tool && parsed?.success
        ? await tool.execute(parsed.data)
        : { error: parsed && !parsed.success ? parsed.error.message : "Call respond alone after the other tools." };
      messages.push(new ToolMessage({ tool_call_id: call.id!, content: JSON.stringify(result) }));
    }
  }
  throw new Error("Conversation exceeded its tool-call limit");
}

export async function textOutput(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  options: {
    name: string;
    model: AiTextWorkload;
    temperature?: number;
    maxTokens?: number;
    accessPlanKey?: string;
  },
): Promise<string> {
  const kind = options.model;
  const temperature = options.temperature ?? 0.7;
  const route = aiModelRoute(kind, options.accessPlanKey);
  const invoke = async (modelRoute: AiModelRoute, fallback: boolean) => {
    const model = createModel(modelRoute, {
      temperature,
      maxTokens: options.maxTokens,
    });
    return await observeLangChainCall(
      messages,
      {
        operation: fallback ? `${options.name}_fallback` : options.name,
        provider: modelRoute.provider,
        model: modelRoute.model,
        modelParameters: {
          ...temperatureTelemetry(modelRoute, temperature),
          ...tokenLimitTelemetry(modelRoute, options.maxTokens),
          reasoning_effort: modelRoute.reasoningEffort,
          fallback,
        },
        ...(modelRoute.provider === "openrouter"
          ? { baseUrl: "https://openrouter.ai/api/v1" }
          : {}),
      },
      async () => {
        const response = await model.invoke(messages);
        const content = response.content;
        const value =
          typeof content === "string"
            ? content.trim()
            : content
                .map((part) =>
                  typeof part === "string"
                    ? part
                    : part.type === "text"
                      ? part.text
                      : "",
                )
                .join("")
                .trim();
        return { response, value };
      },
    );
  };
  try {
    return await invoke(route.primary, false);
  } catch (error) {
    if (
      route.primary.provider === route.fallback.provider &&
      route.primary.model === route.fallback.model
    )
      throw error;
    return await invoke(route.fallback, true);
  }
}

export async function webSearchTextOutput(
  prompt: string,
  options: {
    name: string;
    model: AiTextWorkload;
    temperature?: number;
    maxTokens?: number;
    accessPlanKey?: string;
    country?: string;
    timezone?: string;
  },
): Promise<string> {
  const kind = options.model;
  const temperature = options.temperature ?? 0.4;
  const route = aiModelRoute(kind, options.accessPlanKey);
  const searchTool = tools.webSearch({
    search_context_size: "medium",
    userLocation: {
      type: "approximate",
      country: options.country ?? "IT",
      timezone: options.timezone ?? "Europe/Rome",
    },
  });
  const invoke = async (modelRoute: AiModelRoute, fallback: boolean) => {
    if (modelRoute.provider !== "openai") {
      throw new Error(
        `Web search workload ${kind} must use an OpenAI model route.`,
      );
    }
    const model = createModel(modelRoute, {
      temperature,
      maxTokens: options.maxTokens,
      reasoningEffort: modelRoute.reasoningEffort,
      useResponsesApi: true,
    });
    return await observeLangChainCall(
      prompt,
      {
        operation: fallback ? `${options.name}_fallback` : options.name,
        provider: modelRoute.provider,
        model: modelRoute.model,
        modelParameters: {
          ...temperatureTelemetry(modelRoute, temperature),
          ...tokenLimitTelemetry(modelRoute, options.maxTokens),
          reasoning_effort: modelRoute.reasoningEffort,
          fallback,
        },
        tools: [searchTool],
      },
      async () => {
        const response = await model.invoke(prompt, { tools: [searchTool] });
        const content = response.content;
        const value =
          typeof content === "string"
            ? content.trim()
            : content
                .map((part) =>
                  typeof part === "string"
                    ? part
                    : part.type === "text"
                      ? part.text
                      : "",
                )
                .join("")
                .trim();
        return { response, value };
      },
    );
  };
  try {
    return await invoke(route.primary, false);
  } catch (error) {
    if (
      route.primary.provider === route.fallback.provider &&
      route.primary.model === route.fallback.model
    )
      throw error;
    return await invoke(route.fallback, true);
  }
}

const translationSchema = z.object({
  termTranslation: z.string(),
  contextTranslation: z.string().nullable(),
});

export const translateText = async (
  term: string,
  contextPhrase?: string,
  accessPlanKey?: string,
): Promise<TranslationResult> => {
  const result = await structuredOutput(
    translationSchema,
    `
Translate the following term into English: "${term}".
${contextPhrase ? `Also translate this context phrase into English: "${contextPhrase}".` : ""}
Return only the requested structured fields.
`.trim(),
    {
      model: "translation",
      temperature: 0.2,
      name: "translate_term",
      accessPlanKey,
    },
  );

  return {
    termTranslation: result.termTranslation,
    contextTranslation: result.contextTranslation || "",
  };
};

function resolveSaveableTerm(
  proposedTerm: string,
  contextSentence: string,
): string {
  const cleanTerm = proposedTerm.trim().replace(/^["“”']+|["“”']+$/g, "");
  const contextLower = contextSentence.toLocaleLowerCase();
  const directIndex = contextLower.indexOf(cleanTerm.toLocaleLowerCase());

  if (directIndex >= 0) {
    return contextSentence
      .slice(directIndex, directIndex + cleanTerm.length)
      .trim();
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
      .slice(
        matchingFragment.index,
        matchingFragment.index + matchingFragment.fragment.length,
      )
      .trim();
  }

  return cleanTerm;
}

export const getContextAwareMeaning = async (
  term: string,
  contextSentence: string,
  language: string,
  accessPlanKey?: string,
  options?: { preserveTerm?: boolean },
): Promise<ContextAwareMeaning> => {
  const wideEvent = createWideEvent("translation_request")
    .set("translation.term", term)
    .set("translation.language", language)
    .set("translation.context_length", contextSentence.length)
    .set(
      "translation.model",
      aiModelRoute("meaningGeneration", accessPlanKey).primary.model,
    )
    .startTiming("llm_call");

  try {
    const result = await structuredOutput(
      options?.preserveTerm
        ? contextAwareMeaningSchema.extend({ term: z.literal(term.trim()) })
        : contextAwareMeaningSchema,
      contextAwareMeaningPrompt({ term, contextSentence, language, preserveTerm: options?.preserveTerm }),
      {
        model: "meaningGeneration",
        temperature: 0.2,
        name: "context_aware_meaning",
        accessPlanKey,
        ...(options?.preserveTerm ? { maxTokens: 2048, timeoutMs: 40_000, maxRetries: 0 } : {}),
      },
    );
    const resolvedTerm = options?.preserveTerm ? term.trim() : resolveSaveableTerm(result.term, contextSentence);
    if (
      result.examples.some((example) => !exampleContainsPhrase(example.text, resolvedTerm))
    ) {
      throw new Error("Generated examples do not contain the resolved term");
    }
    if (result.examples[0].text.toLocaleLowerCase() === result.examples[1].text.toLocaleLowerCase()) {
      throw new Error("Generated examples must describe different situations");
    }

    wideEvent
      .endTiming("llm_call")
      .set("translation.result_length", result.translation.length)
      .set("translation.example_count", result.examples.length)
      .success()
      .emit();

    return {
      ...result,
      term: resolvedTerm,
    };
  } catch (error) {
    wideEvent
      .endTiming("llm_call")
      .failure(error instanceof Error ? error : "Unknown error")
      .emit();
    throw error;
  }
};

const meaningSuggestionSchema = z.object({
  meanings: z
    .array(
      z.object({
        grammaticalContext: z.string(),
        translation: z.string(),
        examples: z
          .array(
            z.object({
              text: z.string(),
              translation: z.string(),
            }),
          )
          .length(1),
      }),
    )
    .min(3)
    .max(5),
});

export const generateMeaningSuggestions = async (
  term: string,
  language: string,
  accessPlanKey?: string,
): Promise<MeaningSuggestion[]> => {
  const result = await structuredOutput(
    meaningSuggestionSchema,
    `
For the ${language} word "${term}", provide 3-5 of the most common meanings/usages in English.
Focus on the 80/20 rule: the most frequently used meanings that cover most real-world usage.

For each meaning, include:
- grammaticalContext: grammatical role and form
- translation: English translation for this specific meaning
- examples: exactly one natural example sentence in ${language} and its English translation
`.trim(),
    {
      model: "meaningGeneration",
      temperature: 0.4,
      name: "meaning_suggestions",
      accessPlanKey,
    },
  );
  return result.meanings;
};

const distractorSchema = z.object({
  distractors: z.array(z.string()).max(3),
});

export async function generateDistractors(
  correctTerm: string,
  context: { text?: string; translation: string },
  language: string,
  accessPlanKey?: string,
): Promise<string[]> {
  try {
    const result = await structuredOutput(
      distractorSchema,
      recallDistractorsPrompt({ term: correctTerm, language, context: context.text, translation: context.translation }),
      {
        model: "practiceDistractors",
        temperature: 0.5,
        name: "practice_distractors",
        accessPlanKey,
      },
    );
    return result.distractors;
  } catch (error) {
    console.error("Failed to generate distractors:", error);
    return [];
  }
}

export async function generateContextIfNeeded(
  term: string,
  language: string,
  accessPlanKey?: string,
): Promise<Meaning> {
  return await structuredOutput(
    z.object({
      grammaticalContext: z.string(),
      translation: z.string(),
      examples: z
        .array(
          z.object({
            text: z.string(),
            translation: z.string(),
          }),
        )
        .length(1),
    }),
    `
Generate one simple, natural example for the ${language} word "${term}".
Return a learner-friendly meaning, grammatical context, and exactly one example with its English translation.
`.trim(),
    {
      model: "meaningGeneration",
      temperature: 0.4,
      name: "term_context",
      accessPlanKey,
    },
  );
}

export const transcribeAudio = async (
  base64Audio: string,
  mimeType: string,
  language: string,
): Promise<string> => {
  const openai = new OpenAI({ apiKey: getOpenAIApiKey() });
  const audio = Buffer.from(base64Audio, "base64");
  const extension = mimeType.includes("wav")
    ? "wav"
    : mimeType.includes("ogg")
      ? "ogg"
      : "webm";
  const file = await toFile(audio, `recording.${extension}`, {
    type: mimeType || "audio/webm",
  });
  const response = await openai.audio.transcriptions.create({
    file,
    model: SPECIALIZED_AI_MODELS.transcription,
    language: language.length === 2 ? language : undefined,
    prompt: `Transcribe raw speech for a language learner. Learning language: ${language}. Preserve fillers, hesitations, and stutters. Do not translate.`,
  });
  return response.text.trim();
};

export const generateSpeechAudio = async (
  text: string,
  speed: Speed,
  voiceId: string,
  language: string,
): Promise<string> => {
  const bytes = await generateSpeechFile(text, {
    voiceId,
    speed,
    instructions: `Speak in natural, native ${language}. Pronounce the text as ${language}, not as another language. Do not name punctuation marks aloud.`,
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
  const voice =
    OPENAI_TTS_VOICE_MAP[options.voiceId] || OPENAI_TTS_VOICE_MAP["female-1"];
  const response = await openai.audio.speech.create({
    model: SPECIALIZED_AI_MODELS.speech,
    voice,
    input: text,
    instructions: options.instructions,
    speed:
      options.speed === Speed.Slow
        ? 0.75
        : options.speed === Speed.Fast
          ? 1.25
          : 1,
    response_format: options.responseFormat,
  });
  return new Uint8Array(await response.arrayBuffer());
};

/** Conversational MP3 for Life. Keep provider credentials and execution here. */
export async function generateConversationalSpeechFile(
  text: string,
  options: { voice: string; language: string },
): Promise<Uint8Array> {
  return await observeGeneration({
    operation: "life_speech", provider: "openrouter",
    model: SPECIALIZED_AI_MODELS.conversationalSpeech,
    input: text,
    modelParameters: { voice: options.voice, response_format: "pcm" },
    properties: { "life.language": options.language },
    baseUrl: "https://openrouter.ai/api/v1",
  }, async () => {
    // A client timeout falls back to browser speech while this request can still warm its cache.
    const signal = AbortSignal.timeout(15_000);
    const request = () => fetch("https://openrouter.ai/api/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${getOpenRouterApiKey()}`, "Content-Type": "application/json" },
      // The live Gemini adapter rejects MP3 even though the model page advertises it.
      body: JSON.stringify({ model: SPECIALIZED_AI_MODELS.conversationalSpeech, input: text, voice: options.voice, response_format: "pcm" }),
      signal,
    });
    let response = await request();
    if (response.status === 429) {
      await response.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, 300));
      response = await request();
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null) as { error?: { message?: unknown } } | null;
      const detail = typeof body?.error?.message === "string" ? body.error.message.slice(0,400) : "Provider unavailable";
      throw Object.assign(new Error(`Conversational speech failed (${response.status}): ${detail}`), { status: response.status });
    }
    if (!response.headers.get("content-type")?.startsWith("audio/")) throw new Error("Speech provider returned non-audio data");
    const bytes = conversationalPcmToMp3(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 700_000) throw new Error("Speech audio has an invalid size");
    return {
      value: bytes, output: { format: "mp3", bytes: bytes.length },
      completionId: response.headers.get("x-generation-id") ?? undefined,
      httpStatus: response.status,
    };
  });
}
