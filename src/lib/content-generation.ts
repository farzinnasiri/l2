import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { FEED_CONFIG } from "@/constants/feed";
import { LANGUAGES } from "@/components/language-context";
import { PROFICIENCY_LEVELS, DOMAINS, MISSIONS } from "@/constants/onboarding";
import { UserProfile } from "@/types/user";
import { GeneratedContentResponse, ContentParagraph, ContentSentence } from "@/types/content";

// =============================================================================
// Zod Schemas for Validation (after response)
// =============================================================================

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
// Prompt Builder
// =============================================================================

export const buildContentPrompt = (user: UserProfile, specificTopic?: string): string => {
    const complexity = FEED_CONFIG.complexity[user.proficiency] || FEED_CONFIG.complexity[3];
    const style = FEED_CONFIG.personaStyles[user.persona] || FEED_CONFIG.personaStyles[1];
    const lang = LANGUAGES[user.targetLanguage as keyof typeof LANGUAGES]?.label || "Italian";

    // Get domain labels
    const domainLabels = user.domains
        .map(id => DOMAINS.find(d => d.id === id)?.label)
        .filter(Boolean)
        .join(", ") || "general topics";

    // Get mission labels
    const missionLabels = user.missions
        .map(id => MISSIONS.find(m => m.id === id)?.title)
        .filter(Boolean)
        .join(", ") || "general learning";

    // Calculate age
    const age = new Date().getFullYear() - (user.birthYear || 1990);

    // Get proficiency title
    const proficiencyTitle = PROFICIENCY_LEVELS.find(p => p.id === user.proficiency)?.title || "learner";

    // Use specific topic if provided, otherwise use all domains
    const topicToUse = specificTopic || domainLabels;

    return `You are a ${lang} language content creator specializing in educational content for language learners.

**Learner Profile:**
- Age: ${age} years old
- Proficiency: Level ${user.proficiency}/6 (${proficiencyTitle})
- Learning goals: ${missionLabels}
- General interests: ${domainLabels}

**Your Writing Style:** Be ${style}. Match the learner's level exactly.

**Content Requirements:**
- Write in ${lang} (with English translations)
- Total word count: ${complexity.wordCount[0]}-${complexity.wordCount[1]} words
- Average sentence length: ${complexity.sentenceLength[0]}-${complexity.sentenceLength[1]} words
- Number of paragraphs: ${complexity.paragraphs}
- Vocabulary must be appropriate for level ${user.proficiency}
- **IMPORTANT: The topic MUST be about: ${topicToUse}**

**Important:**
- Make it engaging and interesting to read
- Use natural, authentic ${lang}
- Each paragraph should flow logically to the next
- Avoid overly complex grammar for lower proficiency levels
- Include common phrases and expressions the learner can use in real life

Create ONE piece of content about "${topicToUse}" that a ${proficiencyTitle} would enjoy reading and learn from.`;
};

// =============================================================================
// Content Generation
// =============================================================================

export const generateSingleContent = async (user: UserProfile, specificTopic?: string): Promise<GeneratedContentResponse> => {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const prompt = buildContentPrompt(user, specificTopic);

    const response = await ai.models.generateContent({
        model: FEED_CONFIG.model,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING },
                    topic: { type: Type.STRING },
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
                required: ["title", "topic", "paragraphs"],
            },
        },
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    // Parse and validate with Zod
    const parsed = generatedContentSchema.parse(JSON.parse(resultText));
    return parsed;
};

/**
 * Generate multiple content items for daily digest
 */
export const generateDailyContent = async (
    user: UserProfile,
    count: number = FEED_CONFIG.maxDailyItems
): Promise<GeneratedContentResponse[]> => {
    const results: GeneratedContentResponse[] = [];

    // Get user's domains
    const userDomainLabels = user.domains
        .map(id => DOMAINS.find(d => d.id === id)?.label)
        .filter(Boolean) as string[];

    if (userDomainLabels.length === 0) {
        // No domains selected, generate without specific topics
        for (let i = 0; i < count; i++) {
            try {
                const content = await generateSingleContent(user);
                results.push(content);
            } catch (error) {
                console.error(`Failed to generate content item ${i + 1}:`, error);
            }
        }
        return results;
    }

    // Random sampling without replacement for this batch
    // Shuffle domains using Fisher-Yates algorithm
    const shuffledDomains = [...userDomainLabels];
    for (let i = shuffledDomains.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledDomains[i], shuffledDomains[j]] = [shuffledDomains[j], shuffledDomains[i]];
    }

    // Generate content items sequentially to avoid rate limits
    for (let i = 0; i < count; i++) {
        try {
            // Use modulo to cycle through shuffled domains if count > domains
            const topic = shuffledDomains[i % shuffledDomains.length];
            const content = await generateSingleContent(user, topic);
            results.push(content);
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
