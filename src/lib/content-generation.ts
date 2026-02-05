import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { FEED_CONFIG } from "@/constants/feed";
import { LANGUAGES } from "@/components/language-context";
import { PROFICIENCY_LEVELS } from "@/constants/onboarding";
import { CONTENT_SYSTEM_PROMPT } from "@/constants/content-pipeline";
import { ADJACENT_TOPICS } from "@/constants/adjacent-topics";
import { UserProfile } from "@/types/user";
import { GeneratedContentResponse, ContentParagraph, ContentSentence } from "@/types/content";
import { ContentScenario, TopicOverride, selectScenario } from "@/lib/content-director";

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

const topicIdeaSchema = z.object({
    topic: z.string(),
    domainId: z.string(),
    isExploration: z.boolean(),
});

const topicIdeasSchema = z.object({
    ideas: z.array(topicIdeaSchema),
});

export type TopicIdea = z.infer<typeof topicIdeaSchema>;

// =============================================================================
// API Key Helper
// =============================================================================

const getApiKey = (): string => {
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing. Check env configuration.");
    return apiKey;
};

const getThinkingConfig = (level?: string) => {
    if (!level) return undefined;
    const mapped = (ThinkingLevel as Record<string, ThinkingLevel>)[level];
    if (!mapped) return undefined;
    return { thinkingLevel: mapped };
};

const seededRandom = (seed: string): number => {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        const char = seed.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return Math.abs(hash % 1000) / 1000;
};

const shuffleWithSeed = <T>(arr: T[], seed: string): T[] => {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(seededRandom(`${seed}-${i}`) * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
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
    const proficiencyConfig = PROFICIENCY_LEVELS.find(p => p.id === user.proficiency);
    const proficiencyTitle = proficiencyConfig?.title || "learner";
    const personaStyle = FEED_CONFIG.personaStyles[user.persona] || "neutral and clear";
    const complexity = FEED_CONFIG.complexity[user.proficiency] || FEED_CONFIG.complexity[3];
    const {
        medium,
        mediumConfig,
        speechAct,
        grimeConstraints,
        topic,
        angleDirective,
        take,
        tone,
        targetWordCount: scenarioTargetWordCount,
        lengthTier,
        lengthConfig,
        paragraphTarget,
        narratorMode,
        contentForm,
        isExploration,
        numberContext,
    } = scenario;
    const scaledMin = Math.round(complexity.wordCount[0] * lengthConfig.wordCountMultiplier);
    const scaledMax = Math.round(complexity.wordCount[1] * lengthConfig.wordCountMultiplier);
    const wordCountMin = Math.min(scaledMin, mediumConfig.maxWords);
    const wordCountMax = Math.min(scaledMax, mediumConfig.maxWords);
    const targetWordCount = Math.min(scenarioTargetWordCount, wordCountMax);
    const paragraphGuidance = mediumConfig.format === "chat"
        ? "1-2 short paragraphs (like chat bubbles)"
        : `${paragraphTarget} flowing paragraphs`;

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
- Vocabulary: ${proficiencyConfig?.vocabulary || "Use appropriate vocabulary for the learner's level."}
- Sentence length: ${proficiencyConfig?.sentenceLength || "Match the learner's level."}
- Features: ${proficiencyConfig?.features || "Keep it comprehensible and realistic."}

**SCENARIO CONSTRAINTS**:
- Medium: ${mediumConfig.label} (${mediumConfig.format} format)
- Topic: ${topic}
- Content Form: ${contentForm.label} — ${contentForm.instruction}
- Narrator Mode: ${narratorMode.label} — ${narratorMode.instruction}
- Speech Act: ${speechAct.label} — ${speechAct.description}

**VOICE DIRECTIVES** (combine these for unique flavor):
- Angle: ${angleDirective.label} — ${angleDirective.instruction}
- Take: ${take.label} — ${take.description}
- Tone: ${tone.label} — ${tone.description}
- Persona Style: ${personaStyle}
- Target Length: ~${targetWordCount} words (range ${wordCountMin}-${wordCountMax})
- Sentence length target: ~${complexity.sentenceLength[0]}-${complexity.sentenceLength[1]} words per sentence
- Paragraphs: ${paragraphGuidance}
 - Length Tier: ${lengthTier} (${lengthConfig.label})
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
6. **paragraphs**: The actual content. Use ${paragraphGuidance}.
   - Each paragraph has: text (${lang}), translation (English), sentences (array of {text, translation}).

**CRITICAL REMINDERS**:
- Start IN MEDIA RES (middle of action). No "Hello, how are you?"
- Match the ${mediumConfig.format} format exactly (${mediumConfig.format === "chat" ? "short, punchy, fragmented" : "flowing, structured"}).
- Combine the ANGLE + TAKE + TONE to create a unique voice.
- Respect the Content Form structure: ${contentForm.structureHint}
- Respect the Narrator Mode. If dialogue, use speaker labels (e.g., "A:" / "B:") within the text.
- Hook the reader fast. The first line should feel intriguing and easy to follow.
- INJECT grime naturally. Don't force every allowed filler.
- Avoid starting consecutive paragraphs with the same filler.
- The hook is in ENGLISH. Everything else is in ${lang} with translations.`;
};

const buildRefinementPrompt = (
    user: UserProfile,
    scenario: ContentScenario,
    vocabularySeeds: string[],
    original: GeneratedContent
): string => {
    const proficiencyConfig = PROFICIENCY_LEVELS.find(p => p.id === user.proficiency);
    const personaStyle = FEED_CONFIG.personaStyles[user.persona] || "neutral and clear";
    const complexity = FEED_CONFIG.complexity[user.proficiency] || FEED_CONFIG.complexity[3];
    const {
        medium,
        mediumConfig,
        topic,
        targetWordCount: scenarioTargetWordCount,
        lengthConfig,
        paragraphTarget,
        narratorMode,
        contentForm,
        numberContext,
    } = scenario;
    const scaledMin = Math.round(complexity.wordCount[0] * lengthConfig.wordCountMultiplier);
    const scaledMax = Math.round(complexity.wordCount[1] * lengthConfig.wordCountMultiplier);
    const wordCountMin = Math.min(scaledMin, mediumConfig.maxWords);
    const wordCountMax = Math.min(scaledMax, mediumConfig.maxWords);
    const targetWordCount = Math.min(scenarioTargetWordCount, wordCountMax);
    const paragraphGuidance = mediumConfig.format === "chat"
        ? "1-2 short paragraphs (like chat bubbles)"
        : `${paragraphTarget} flowing paragraphs`;
    const vocabSeedsSection = vocabularySeeds.length > 0
        ? `
**VOCABULARY SEEDS** (keep at least one if they already appear):
${vocabularySeeds.map(t => `- "${t}"`).join('\n')}
Use only if they fit the context.`
        : '';
    const numberDirectiveSection = numberContext
        ? `
**NUMBER DIRECTIVE**:
- If a number appears, keep the DIGIT (spelled-out-word) format.
- Context: ${numberContext.label} — ${numberContext.formatHint}`
        : '';

    return `${CONTENT_SYSTEM_PROMPT}

**REVISION TASK**: Lightly refine for naturalness and flow while preserving the original idea and structure.

**KEEP FIXED**:
- medium must be "${medium}" exactly
- topic must be "${topic}" exactly
- hook must remain in ENGLISH

**STRUCTURE ANCHORS**:
- Content Form: ${contentForm.label} — ${contentForm.structureHint}
- Narrator Mode: ${narratorMode.label} — ${narratorMode.instruction}

**DIRECTION**:
- Preserve meaning; do NOT add new facts or plot points.
- Keep length roughly the same (±15%).
- Keep the Content Form and Narrator Mode intact.
- Add subtle spoken rhythm where it fits (short fragments, interjections, expressive punctuation).
- Maintain learner comfort: prefer common, everyday words; avoid rare or literary vocabulary.
- Keep the persona vibe: ${personaStyle}

**STRUCTURE GUARDRAILS**:
- Word count target: ~${targetWordCount} words (range ${wordCountMin}-${wordCountMax})
- Sentence length target: ~${complexity.sentenceLength[0]}-${complexity.sentenceLength[1]} words per sentence
- Paragraphs: ${paragraphGuidance}
${numberDirectiveSection}
${vocabSeedsSection}

**ORIGINAL JSON**:
${JSON.stringify(original, null, 2)}

**OUTPUT REQUIREMENTS**:
Return a full JSON object with: title, topic, hook, medium, stealables, paragraphs.
- Stealables must be exact phrases from the revised content.
- Preserve the same schema and fields.`;
};

const buildTopicIdeasPrompt = (
    user: UserProfile,
    ideaCount: number
): string => {
    const domainList = user.domains.length > 0 ? user.domains : ["general"];
    const adjacentByDomain = domainList.map(domainId => {
        const adjacent = ADJACENT_TOPICS[domainId] || [];
        return `- ${domainId} adjacent ideas: ${adjacent.slice(0, 12).join("; ")}`;
    }).join("\n");
    const explorationTarget = Math.round(ideaCount * FEED_CONFIG.topicIdeaExplorationRatio);
    const inDomainTarget = ideaCount - explorationTarget;

    return `${CONTENT_SYSTEM_PROMPT}

**TASK**: Generate a diverse list of short, concrete topic ideas for language-learning content.

**OUTPUT FORMAT**:
Return JSON: { "ideas": [ { "topic": string, "domainId": string, "isExploration": boolean } ] }

**CONSTRAINTS**:
- Produce ${ideaCount} ideas total.
- About ${inDomainTarget} should be everyday, practical situations in the user's domains.
- About ${explorationTarget} should be adjacent/exploration ideas.
- Each topic must be specific and concrete (a real situation, not an abstract theme).
- Avoid repeating the same object or noun across many items.
- Keep topics short (5-12 words).
- domainId must be one of: ${domainList.join(", ")}
- isExploration: true for adjacent ideas, false for in-domain ideas.

**USER DOMAINS**:
${domainList.join(", ")}

**ADJACENT IDEA POOLS (use for exploration)**:
${adjacentByDomain}

**EXAMPLES OF GOOD TOPICS**:
- "Missed standup because the train app crashed"
- "Overpriced street-food and a tiny portion"
- "Confusing boss email tone in a foreign office"
`;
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

const getTopicIdeasResponseSchema = () => ({
    type: Type.OBJECT,
    properties: {
        ideas: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    topic: { type: Type.STRING },
                    domainId: { type: Type.STRING },
                    isExploration: { type: Type.BOOLEAN },
                },
                required: ["topic", "domainId", "isExploration"],
            },
        },
    },
    required: ["ideas"],
});

const generateContentWithSchema = async (
    ai: GoogleGenAI,
    prompt: string,
    temperature: number,
    thinkingLevel?: string
): Promise<GeneratedContent> => {
    const thinkingConfig = getThinkingConfig(thinkingLevel);
    const response = await ai.models.generateContent({
        model: FEED_CONFIG.model,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            temperature,
            responseSchema: getResponseSchema(),
            ...(thinkingConfig ? { thinkingConfig } : {}),
        },
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    return generatedContentSchema.parse(JSON.parse(resultText));
};

const generateTopicIdeasWithSchema = async (
    ai: GoogleGenAI,
    prompt: string,
    temperature: number
): Promise<TopicIdea[]> => {
    const response = await ai.models.generateContent({
        model: FEED_CONFIG.model,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            temperature,
            responseSchema: getTopicIdeasResponseSchema(),
        },
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    const parsed = topicIdeasSchema.parse(JSON.parse(resultText));
    return parsed.ideas;
};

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
        lengthTier: string;
        contentForm: string;
        narratorMode: string;
        paragraphTarget: number;
        vocabularySeeds: string[];
    };
}

export const generateTopicIdeas = async (
    user: UserProfile,
    ideaCount: number,
    seedSalt: string
): Promise<TopicIdea[]> => {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const prompt = buildTopicIdeasPrompt(user, ideaCount);
    const ideas = await generateTopicIdeasWithSchema(ai, prompt, FEED_CONFIG.topicIdeaTemperature);

    const allowedDomains = new Set(user.domains.length > 0 ? user.domains : ["general"]);
    const normalized = ideas.map(idea => ({
        topic: idea.topic.trim(),
        domainId: allowedDomains.has(idea.domainId) ? idea.domainId : (user.domains[0] || "general"),
        isExploration: !!idea.isExploration,
    })).filter(idea => idea.topic.length > 0);

    return shuffleWithSeed(normalized, seedSalt);
};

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
    specificTopic?: TopicOverride | string,
    seedSalt: string = "default"
): Promise<GenerationResult> => {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });

    // Phase 1: Director selects scenario
    const scenario = selectScenario(user, itemIndex, specificTopic, seedSalt);

    // Phase 2: Build prompt with scenario constraints and vocab seeds
    const prompt = buildContentPrompt(user, scenario, vocabularySeeds);

    // Phase 3: Generate content (pass 1)
    let parsed = await generateContentWithSchema(ai, prompt, 1.0, FEED_CONFIG.thinkingLevel);

    // Phase 4: Optional quality pass
    if (FEED_CONFIG.qualityPassEnabled) {
        const refinementPrompt = buildRefinementPrompt(user, scenario, vocabularySeeds, parsed);
        try {
            parsed = await generateContentWithSchema(
                ai,
                refinementPrompt,
                FEED_CONFIG.qualityPassTemperature
            );
        } catch (error) {
            console.warn("Quality pass failed, falling back to first pass:", error);
        }
    }

    // Return content + metadata
    return {
        content: parsed,
        meta: {
            isExploration: scenario.isExploration,
            angleDirective: scenario.angleDirective.id,
            take: scenario.take.id,
            tone: scenario.tone.id,
            targetWordCount: scenario.targetWordCount,
            lengthTier: scenario.lengthTier,
            contentForm: scenario.contentForm.id,
            narratorMode: scenario.narratorMode.id,
            paragraphTarget: scenario.paragraphTarget,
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
    count: number = FEED_CONFIG.batchSize,
    seedSalt: string = "default"
): Promise<GenerationResult[]> => {
    const results: GenerationResult[] = [];

    // Generate content items sequentially to avoid rate limits
    for (let i = 0; i < count; i++) {
        try {
            const result = await generateSingleContent(user, i, [], undefined, seedSalt);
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
