import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { FEED_CONFIG } from "@/constants/feed";
import { LANGUAGES } from "@/components/language-context";
import { PROFICIENCY_LEVELS } from "@/constants/onboarding";
import { CONTENT_SYSTEM_PROMPT } from "@/constants/content-pipeline";
import { UserProfile } from "@/types/user";
import { GeneratedContentResponse, ContentParagraph, ContentSentence } from "@/types/content";
import { ContentScenario, selectScenario } from "@/lib/content-director";

// =============================================================================
// Zod Schemas for Validation (after response)
// =============================================================================

const stealableSchema = z.object({
    phrase: z.string(),
    explanation: z.string(),
});

const contentSentenceSchema = z.object({
    text: z.string(),
    translation: z.string(),
});

const contentParagraphSchema = z.object({
    text: z.string(),
    translation: z.string(),
    sentences: z.array(contentSentenceSchema),
});

const generatedContentSchema = z.object({
    title: z.string(),
    topic: z.string(),
    hook: z.string(),
    medium: z.string(),
    stealables: z.array(stealableSchema),
    paragraphs: z.array(contentParagraphSchema),
});

export type GeneratedContent = z.infer<typeof generatedContentSchema>;

// =============================================================================
// API Key Helper
// =============================================================================

const getApiKey = (): string => {
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing. Check env configuration.");
    return apiKey;
};

// =============================================================================
// Prompt Builder - Graded Realism with Entropy System
// =============================================================================

/**
 * Build a Chain-of-Thought prompt for "Graded Realism" content generation.
 * Uses the scenario from the Director to constrain the LLM output.
 * Now includes all entropy dimensions: angle, take, tone, word count, vocab seeds.
 */
export const buildContentPrompt = (
    user: UserProfile,
    scenario: ContentScenario,
    vocabularySeeds: string[] = []
): string => {
    const lang = LANGUAGES[user.targetLanguage as keyof typeof LANGUAGES]?.label || "Italian";
    const age = new Date().getFullYear() - (user.birthYear || 1990);
    const proficiencyTitle = PROFICIENCY_LEVELS.find(p => p.id === user.proficiency)?.title || "learner";
    const {
        medium,
        mediumConfig,
        speechAct,
        grimeConstraints,
        topic,
        angleDirective,
        take,
        tone,
        targetWordCount,
        isExploration,
        numberContext,
    } = scenario;

    // Build vocabulary seeds section if we have any
    const vocabSeedsSection = vocabularySeeds.length > 0
        ? `
**VOCABULARY SEEDS** (use naturally if they fit the context):
${vocabularySeeds.map(t => `- "${t}"`).join('\n')}
Do NOT force them awkwardly. Only use if they fit the topic and medium.`
        : '';

    // Note if this is an exploration topic
    const explorationNote = isExploration
        ? `\n> NOTE: This is an EXPLORATION topic - something adjacent to the user's main interests. Make it intriguing!`
        : '';

    // Build number directive section if we have a number context
    const numberDirectiveSection = numberContext
        ? `
**NUMBER DIRECTIVE** (include a realistic number in this context):
- Context: ${numberContext.label} — ${numberContext.formatHint}
- Examples: ${numberContext.examples.join(', ')}
- Format: Write numbers as: DIGIT (spelled-out-word). E.g., "${numberContext.examples[0]}"
- Keep it natural—don't force a number if it doesn't fit the flow.`
        : '';

    // Special scenario instruction for linguistic traps
    const trapDirectiveSection = angleDirective.id === "linguistic_trap"
        ? `
**SPECIAL SCENARIO INSTRUCTION: THE TRAP**
1. IDENTIFY a specific, common error for a ${lang} learner at Level ${user.proficiency}.
   - Could be a **False Friend** (e.g., 'caldo' vs 'cold', 'preservativo' vs 'preservative').
   - Could be a **Pragmatic Failure** (e.g., using 'tu' with a boss).
   - Could be a **Literal Translation** of an idiom that doesn't work.
2. CONSTRUCT the plot entirely around this error.
   - Protagonist makes the mistake.
   - Misunderstanding ensues (funny or awkward).
   - Resolution involves the correct term being revealed.
3. EXPLICITLY mention the error/correction in the 'stealables' section with a ⚠️ label.`
        : '';

    return `${CONTENT_SYSTEM_PROMPT}

---

**TASK**: Generate a [${mediumConfig.label}] in ${lang}.${explorationNote}

**LEARNER PROFILE**:
- Age: ${age} years old
- Proficiency: Level ${user.proficiency}/6 (${proficiencyTitle})

**SCENARIO CONSTRAINTS**:
- Medium: ${mediumConfig.label} (${mediumConfig.format} format)
- Topic: ${topic}
- Speech Act: ${speechAct.label} — ${speechAct.description}

**VOICE DIRECTIVES** (combine these for unique flavor):
- Angle: ${angleDirective.label} — ${angleDirective.instruction}
- Take: ${take.label} — ${take.description}
- Tone: ${tone.label} — ${tone.description}
- Target Length: ~${targetWordCount} words (±10% is fine)
${numberDirectiveSection}
${trapDirectiveSection}

**GRIME RULES FOR LEVEL ${user.proficiency}**:
- Allowed fillers: ${grimeConstraints.fillersAllowed.join(", ")} (use max ${grimeConstraints.maxFillers})
- Grammar: ${grimeConstraints.grammarNotes}
- Sentence structure: ${grimeConstraints.sentenceStructure}
- Typos allowed: ${grimeConstraints.typosAllowed ? "Yes (sparingly, for authenticity)" : "No"}

**FEW-SHOT EXAMPLES** for Level ${user.proficiency}:
- ❌ BAD (too textbook): "${grimeConstraints.exampleBad}"
- ✅ GOOD (realistic): "${grimeConstraints.exampleGood}"
${vocabSeedsSection}

**OUTPUT REQUIREMENTS**:
1. **hook** (English): A 1-sentence teaser. Consider the Take for framing. E.g., "${take.hookTemplate.replace('{topic}', topic)}"
2. **medium**: Return "${medium}" exactly.
3. **title** (${lang}): A short, catchy title for this content piece.
4. **topic**: Return "${topic}" exactly.
5. **stealables**: Identify 2-3 phrases that make this sound native. For each, provide:
   - "phrase": The exact phrase from the content
   - "explanation": Why it sounds native (e.g., "Uses the filler 'Beh' to soften disagreement")
6. **paragraphs**: The actual content. For ${mediumConfig.format === "chat" ? "chat formats, use 1-2 short paragraphs (like chat bubbles)" : "article formats, use 2-3 flowing paragraphs"}.
   - Each paragraph has: text (${lang}), translation (English), sentences (array of {text, translation}).

**CRITICAL REMINDERS**:
- Start IN MEDIA RES (middle of action). No "Hello, how are you?"
- Match the ${mediumConfig.format} format exactly (${mediumConfig.format === "chat" ? "short, punchy, fragmented" : "flowing, structured"}).
- Combine the ANGLE + TAKE + TONE to create a unique voice.
- INJECT grime naturally. Don't force every allowed filler.
- The hook is in ENGLISH. Everything else is in ${lang} with translations.`;
};

// =============================================================================
// Response Schema for Gemini
// =============================================================================

const getResponseSchema = () => ({
    type: Type.OBJECT,
    properties: {
        title: { type: Type.STRING },
        topic: { type: Type.STRING },
        hook: { type: Type.STRING },
        medium: { type: Type.STRING },
        stealables: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    phrase: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                },
                required: ["phrase", "explanation"],
            },
        },
        paragraphs: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    text: { type: Type.STRING },
                    translation: { type: Type.STRING },
                    sentences: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                text: { type: Type.STRING },
                                translation: { type: Type.STRING },
                            },
                            required: ["text", "translation"],
                        },
                    },
                },
                required: ["text", "translation", "sentences"],
            },
        },
    },
    required: ["title", "topic", "hook", "medium", "stealables", "paragraphs"],
});

// =============================================================================
// Content Generation
// =============================================================================

/**
 * Extended response including scenario metadata for persistence.
 */
export interface GenerationResult {
    content: GeneratedContentResponse;
    meta: {
        isExploration: boolean;
        angleDirective: string;
        take: string;
        tone: string;
        targetWordCount: number;
        vocabularySeeds: string[];
    };
}

/**
 * Generate a single content item using the Graded Realism pipeline.
 * @param user - The user profile
 * @param itemIndex - Index for scenario variety (0, 1, 2 for daily items)
 * @param vocabularySeeds - Optional vocabulary terms to inject
 * @param specificTopic - Optional specific topic override
 */
export const generateSingleContent = async (
    user: UserProfile,
    itemIndex: number = 0,
    vocabularySeeds: string[] = [],
    specificTopic?: string
): Promise<GenerationResult> => {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });

    // Phase 1: Director selects scenario
    const scenario = selectScenario(user, itemIndex, specificTopic);

    // Phase 2: Build prompt with scenario constraints and vocab seeds
    const prompt = buildContentPrompt(user, scenario, vocabularySeeds);

    // Phase 3: Generate content
    const response = await ai.models.generateContent({
        model: FEED_CONFIG.model,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            temperature: 1.0,
            responseSchema: getResponseSchema(),
        },
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    // Phase 4: Parse and validate
    const parsed = generatedContentSchema.parse(JSON.parse(resultText));

    // Return content + metadata
    return {
        content: parsed,
        meta: {
            isExploration: scenario.isExploration,
            angleDirective: scenario.angleDirective.id,
            take: scenario.take.id,
            tone: scenario.tone.id,
            targetWordCount: scenario.targetWordCount,
            vocabularySeeds,
        },
    };
};

/**
 * Generate multiple content items for daily digest.
 * Uses sequential generation to avoid rate limits.
 */
export const generateDailyContent = async (
    user: UserProfile,
    count: number = FEED_CONFIG.maxDailyItems
): Promise<GenerationResult[]> => {
    const results: GenerationResult[] = [];

    // Generate content items sequentially to avoid rate limits
    for (let i = 0; i < count; i++) {
        try {
            const result = await generateSingleContent(user, i);
            results.push(result);
        } catch (error) {
            console.error(`Failed to generate content item ${i + 1}:`, error);
            // Continue with remaining items if one fails
        }
    }

    return results;
};

// =============================================================================
// Content Processing Utilities
// =============================================================================

/**
 * Process raw generated content into structured ContentParagraph format
 */
export const processGeneratedContent = (
    raw: GeneratedContentResponse
): { paragraphs: ContentParagraph[]; wordCount: number; estimatedReadTime: number } => {
    let totalWordCount = 0;

    const paragraphs: ContentParagraph[] = raw.paragraphs.map((p, pIndex) => {
        const sentences: ContentSentence[] = p.sentences.map((s, sIndex) => {
            totalWordCount += s.text.split(/\s+/).length;
            return {
                text: s.text,
                translation: s.translation,
                index: sIndex,
            };
        });

        return {
            text: p.text,
            translation: p.translation,
            sentences,
            index: pIndex,
        };
    });

    // Estimate reading time: ~100 words per minute for language learners
    // Plus extra time for translations
    const estimatedReadTime = Math.ceil((totalWordCount / 100) * 60 * 1.5);

    return {
        paragraphs,
        wordCount: totalWordCount,
        estimatedReadTime,
    };
};
