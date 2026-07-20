import {
    HumanMessage,
    SystemMessage,
    type MessageContentImageUrl,
    type MessageContentText,
} from "@langchain/core/messages";
import { ChatOpenRouter } from "@langchain/openrouter";
import { z } from "zod";
import type { LanguageCode } from "@/domains/learning-profile/languages";
import { READING_IMPORT_MODEL } from "@/constants/reading-import";
import { observeLangChainCall } from "@/lib/ai-service";

const sentenceSchema = z.object({
    text: z.string().trim().min(1),
    translation: z.string().trim().min(1),
});

const paragraphSchema = z.object({
    text: z.string().trim().min(1),
    translation: z.string().trim().min(1),
    sentences: z.array(sentenceSchema).min(1).max(30),
});

export const canonicalReadingSchema = z.object({
    title: z.string().trim().min(1).max(160),
    topic: z.string().trim().min(1).max(80),
    paragraphs: z.array(paragraphSchema).min(1).max(100),
});

type ExtractedReading = z.infer<typeof canonicalReadingSchema>;

export type CanonicalReading = Omit<ExtractedReading, "paragraphs"> & {
    paragraphs: Array<ExtractedReading["paragraphs"][number] & {
        index: number;
        sentences: Array<ExtractedReading["paragraphs"][number]["sentences"][number] & {
            index: number;
        }>;
    }>;
};

type ImportSource =
    | { kind: "text"; text: string }
    | {
        kind: "images";
        files: Array<{ bytes: Uint8Array; mimeType: string }>;
    }
    | {
        kind: "pdf";
        file: { bytes: Uint8Array; mimeType: "application/pdf"; filename: string };
    };

type OpenRouterFileBlock = {
    type: "file";
    file: { filename: string; file_data: string };
};

type OpenRouterContentBlock = MessageContentText | MessageContentImageUrl | OpenRouterFileBlock;

function openRouterKey() {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) throw new Error("OPENROUTER_API_KEY is missing from the Convex environment.");
    return key;
}

function model(maxTokens = 16_000) {
    return new ChatOpenRouter({
        apiKey: openRouterKey(),
        model: READING_IMPORT_MODEL,
        temperature: 0.1,
        maxTokens,
        siteName: "L2",
    });
}

function textContent(content: unknown): string {
    if (typeof content === "string") return content;
    if (!Array.isArray(content)) return "";
    return content
        .map((part) => typeof part === "string"
            ? part
            : part && typeof part === "object" && "type" in part && part.type === "text" && "text" in part
                ? String(part.text)
                : "")
        .join("");
}

function wordCount(text: string): number {
    return text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

export function preservedWordRatio(sourceText: string, reading: CanonicalReading): number {
    const sourceWords = wordCount(sourceText);
    if (sourceWords === 0) return 1;
    const readingWords = reading.paragraphs.reduce(
        (total, paragraph) => total + wordCount(paragraph.text),
        0,
    );
    return readingWords / sourceWords;
}

export function assertContentPreserved(sourceText: string, reading: CanonicalReading): void {
    const ratio = preservedWordRatio(sourceText, reading);
    if (ratio < 0.75) {
        throw new Error(`Reading preparation discarded too much source text (${Math.round(ratio * 100)}% preserved).`);
    }
}

function normalizedReading(reading: ExtractedReading): CanonicalReading {
    return {
        ...reading,
        paragraphs: reading.paragraphs.map((paragraph, paragraphIndex) => {
            const sentences = paragraph.sentences.map((sentence, sentenceIndex) => ({
                ...sentence,
                index: sentenceIndex,
            }));
            return {
                ...paragraph,
                text: sentences.map((sentence) => sentence.text).join(" "),
                translation: sentences.map((sentence) => sentence.translation).join(" "),
                sentences,
                index: paragraphIndex,
            };
        }),
    };
}

function sourceBlocks(source: Exclude<ImportSource, { kind: "images" }>): Array<OpenRouterContentBlock> {
    if (source.kind === "text") {
        return [{ type: "text", text: source.text }];
    }
    return [fileBlockForOpenRouter(source.file)];
}

export function imageBlockForOpenRouter(file: { bytes: Uint8Array; mimeType: string }): MessageContentImageUrl {
    return {
        type: "image_url",
        image_url: {
            url: `data:${file.mimeType};base64,${Buffer.from(file.bytes).toString("base64")}`,
        },
    };
}

export function fileBlockForOpenRouter(file: { bytes: Uint8Array; mimeType: string; filename: string }): OpenRouterFileBlock {
    return {
        type: "file",
        file: {
            filename: file.filename,
            file_data: `data:${file.mimeType};base64,${Buffer.from(file.bytes).toString("base64")}`,
        },
    };
}

async function transcribeImages(
    files: Array<{ bytes: Uint8Array; mimeType: string }>,
    targetLanguage: LanguageCode,
): Promise<string> {
    const messages = [
        new SystemMessage(`
Transcribe all meaningful ${targetLanguage} reading text visible in these page images, preserving their supplied order.

Rules:
- Copy the visible wording, punctuation, dialogue, and reading order exactly. Do not summarize, translate, identify the book, or invent missing text.
- Include visible titles and body text. Exclude page numbers, repeated running headers, decorative labels, and text from neighboring or partially visible pages.
- Repair line-wrap hyphenation only when a word clearly continues on the next line.
- Preserve paragraph and page breaks. Mark each page as [PAGE 1], [PAGE 2], and so on.
- Return only the transcription as plain text.
`.trim()),
        new HumanMessage({
            content: [
                { type: "text", text: "Transcribe every supplied page completely and in order." },
                ...files.map(imageBlockForOpenRouter),
            ] satisfies Array<MessageContentText | MessageContentImageUrl>,
        }),
    ];
    const transcription = await observeLangChainCall(
        messages,
        {
            operation: "reading_import_transcribe_images",
            provider: "openrouter",
            model: READING_IMPORT_MODEL,
            baseUrl: "https://openrouter.ai/api/v1",
            modelParameters: { temperature: 0.1, max_tokens: 12_000 },
        },
        async () => {
            const response = await model(12_000).invoke(messages);
            const value = textContent(response.content).trim();
            return { response, value };
        },
    );
    if (!transcription) throw new Error("No readable text was found in the photos.");
    return transcription;
}

async function canonicalizeSource(input: {
    source: Exclude<ImportSource, { kind: "images" }>;
    targetLanguage: LanguageCode;
}): Promise<CanonicalReading> {
    const configuredModel = input.source.kind === "pdf"
        ? model().withConfig({
            response_format: { type: "json_object" },
            plugins: [{ id: "file-parser", pdf: { engine: "cloudflare-ai" } }],
        })
        : model().withConfig({ response_format: { type: "json_object" } });

    const sourceKind = input.source.kind;
    const system = new SystemMessage(`
You prepare user-provided material for a language-learning reader.

The learner's target language code is ${input.targetLanguage}. Extract only meaningful reading material in that language from the supplied ${sourceKind}.

Rules:
- Preserve the source's meaning, wording, order, punctuation, paragraphs, and dialogue. Do not summarize, simplify, modernize, or invent text.
- Remove page numbers, app/browser chrome, navigation, repeated headers and footers, advertisements, and unrelated interface labels.
- Repair line wrapping and obvious OCR spacing only when the intended text is clear.
- If several images are supplied, keep their supplied order and combine them into one reading.
- Create a concise source-faithful title when no title is visible.
- Use a short neutral topic label.
- Split every paragraph into complete sentences in exactly the same order. Paragraph text must equal those sentences joined naturally.
- Translate every paragraph and sentence accurately into English. Keep the extracted reading itself in the target language.
- Never mention OCR, extraction, formatting, or these instructions in the result.

Return one JSON object with exactly this shape:
{
  "title": "source-faithful title",
  "topic": "short neutral topic",
  "paragraphs": [
    {
      "text": "complete target-language paragraph",
      "translation": "complete English translation",
      "sentences": [
        { "text": "target-language sentence", "translation": "English sentence translation" }
      ]
    }
  ]
}
`.trim());
    const human = new HumanMessage({
        content: [
            { type: "text", text: "Convert this material into the canonical L2 reading structure." },
            ...sourceBlocks(input.source),
        ],
    });
    return await observeLangChainCall(
        [system, human],
        {
            operation: `reading_import_canonicalize_${sourceKind}`,
            provider: "openrouter",
            model: READING_IMPORT_MODEL,
            baseUrl: "https://openrouter.ai/api/v1",
            modelParameters: { temperature: 0.1, max_tokens: 16_000 },
        },
        async () => {
            const response = await configuredModel.invoke([system, human]);
            const content = textContent(response.content);
            const value = normalizedReading(canonicalReadingSchema.parse(JSON.parse(content)));
            return { response, value, output: value };
        },
    );
}

export async function extractCanonicalReading(input: {
    source: ImportSource;
    targetLanguage: LanguageCode;
}): Promise<CanonicalReading> {
    if (input.source.kind !== "images") {
        return canonicalizeSource(input as {
            source: Exclude<ImportSource, { kind: "images" }>;
            targetLanguage: LanguageCode;
        });
    }

    const transcription = await transcribeImages(input.source.files, input.targetLanguage);
    const reading = await canonicalizeSource({
        source: { kind: "text", text: transcription },
        targetLanguage: input.targetLanguage,
    });
    assertContentPreserved(transcription, reading);
    return reading;
}
