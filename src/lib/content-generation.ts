import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { FEED_CONFIG } from "@/constants/feed";
import { LANGUAGES } from "@/components/language-context";
import { PROFICIENCY_LEVELS } from "@/constants/onboarding";
import { ADJACENT_TOPICS } from "@/constants/adjacent-topics";
import { STORY_PIPELINE_CONFIG, STORY_LENGTH_CONFIG, StoryLength, pickStoryLength } from "@/constants/story-pipeline";
import { getLanguagePolishInstructions } from "@/constants/story-language-instructions";
import { UserProfile } from "@/types/user";
import { GeneratedContentResponse, ContentParagraph, ContentSentence } from "@/types/content";

// =============================================================================
// Zod Schemas
// =============================================================================

const ideaSchema = z.object({
    topic: z.string(),
    domainId: z.string(),
    isExploration: z.boolean(),
    storyPremise: z.string(),
    coreConflict: z.string(),
    endingStyle: z.string(),
});

const ideaListSchema = z.object({
    ideas: z.array(ideaSchema),
});

const storyDraftSchema = z.object({
    title: z.string(),
    topic: z.string(),
    paragraphs: z.array(z.object({ text: z.string() })).min(1),
});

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

const finalStorySchema = z.object({
    title: z.string(),
    topic: z.string(),
    hook: z.string(),
    medium: z.string(),
    stealables: z.array(stealableSchema),
    paragraphs: z.array(contentParagraphSchema).min(1),
});

export type TopicIdea = z.infer<typeof ideaSchema>;
type StoryDraft = z.infer<typeof storyDraftSchema>;
type FinalStory = z.infer<typeof finalStorySchema>;

export interface TopicOverride {
    topic: string;
    domainId?: string;
    isExploration?: boolean;
    storyPremise?: string;
    coreConflict?: string;
    endingStyle?: string;
}

// =============================================================================
// Helpers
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
        hash &= hash;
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

const makeEntropyNonce = (): string => {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const normalizeTopic = (topic: string): string => {
    return topic.trim().replace(/\s+/g, " ");
};

const getLanguageLabel = (targetLanguage: string): string => {
    return LANGUAGES[targetLanguage as keyof typeof LANGUAGES]?.label || "Italian";
};

const getDomainPool = (user: UserProfile): string[] => {
    return user.domains && user.domains.length > 0 ? user.domains : ["general"];
};

const toIdea = (specificTopic: TopicOverride | string | undefined, fallbackDomain: string): TopicIdea | null => {
    if (!specificTopic) return null;
    if (typeof specificTopic === "string") {
        return {
            topic: specificTopic,
            domainId: fallbackDomain,
            isExploration: false,
            storyPremise: `A daily-life situation around ${specificTopic}`,
            coreConflict: "A small misunderstanding creates tension",
            endingStyle: "quiet_resolution",
        };
    }

    return {
        topic: specificTopic.topic,
        domainId: specificTopic.domainId || fallbackDomain,
        isExploration: specificTopic.isExploration ?? false,
        storyPremise: specificTopic.storyPremise || `A personal moment centered on ${specificTopic.topic}`,
        coreConflict: specificTopic.coreConflict || "The protagonist must choose how to respond",
        endingStyle: specificTopic.endingStyle || "small_reveal",
    };
};

// =============================================================================
// Prompt builders
// =============================================================================

const buildIdeaPrompt = (
    user: UserProfile,
    ideaCount: number,
    entropyNonce: string,
    recentTopics: string[] = []
): string => {
    const domains = getDomainPool(user);
    const explorationTarget = Math.max(1, Math.round(ideaCount * STORY_PIPELINE_CONFIG.topicIdeaExplorationRatio));
    const inDomainTarget = Math.max(1, ideaCount - explorationTarget);
    const adjacentByDomain = domains
        .map(domainId => {
            const adjacent = ADJACENT_TOPICS[domainId] || [];
            return `- ${domainId}: ${adjacent.slice(0, 12).join("; ")}`;
        })
        .join("\n");

    return `${STORY_PIPELINE_CONFIG.agents.idea}

TASK:
Generate ${ideaCount} fresh story ideas for language-learning content.

NON-DETERMINISM NONCE:
${entropyNonce}

USER CONTEXT:
- Domains: ${domains.join(", ")}
- Target language: ${getLanguageLabel(user.targetLanguage)}

DISTRIBUTION:
- In-domain ideas: about ${inDomainTarget}
- Exploration ideas: about ${explorationTarget}

CONSTRAINTS:
- Ideas must be concrete and scene-based.
- Avoid abstract topics and generic themes.
- Avoid duplicates and near-duplicates.
- Keep topics short (4-10 words).
- Domain must be one of: ${domains.join(", ")}.
- If exploration, domainId should still map to one of the user's domains.

${recentTopics.length > 0 ? `AVOID REPEATING THESE RECENT TOPICS:\n${recentTopics.map(t => `- ${t}`).join("\n")}` : ""}

ADJACENT POOLS:
${adjacentByDomain}

Return JSON:
{
  "ideas": [
    {
      "topic": "...",
      "domainId": "...",
      "isExploration": true,
      "storyPremise": "...",
      "coreConflict": "...",
      "endingStyle": "..."
    }
  ]
}`;
};

const buildStoryDraftPrompt = (
    user: UserProfile,
    idea: TopicIdea,
    storyLength: StoryLength,
    entropyNonce: string
): string => {
    const lang = getLanguageLabel(user.targetLanguage);
    const personaStyle = FEED_CONFIG.personaStyles[user.persona] || "clear and natural";
    const lengthConfig = STORY_LENGTH_CONFIG[storyLength];

    return `${STORY_PIPELINE_CONFIG.agents.storyteller}

TASK:
Write a beautiful, high-impact story draft in ${lang} based on the provided idea.

NON-DETERMINISM NONCE:
${entropyNonce}

IDEA PACKAGE:
- Topic: ${idea.topic}
- Domain: ${idea.domainId}
- Exploration: ${idea.isExploration ? "yes" : "no"}
- Premise: ${idea.storyPremise}
- Core conflict: ${idea.coreConflict}
- Ending style: ${idea.endingStyle}

WRITING CONFIG:
- Story length class: ${storyLength}
- Paragraph cap range: ${lengthConfig.paragraphRange[0]}-${lengthConfig.paragraphRange[1]}
- Word cap range: ${lengthConfig.wordCountRange[0]}-${lengthConfig.wordCountRange[1]}
- You control internal story architecture and pacing.
- Persona lens (must be visible in worldview and voice): ${personaStyle}

STORYTELLING OPERATING PRINCIPLES:
1. Reception over expression:
- Engineer a felt experience in the reader.
- Optimize for what the reader will see, feel, and remember.
2. World fit and worldbuilding:
- Ground the story in a world the reader can enter quickly.
- Use concrete social cues, believable constraints, and specific details.
- If introducing a fresh angle, bridge from familiar assumptions first.
3. The context-conflict dance:
- Alternate context and conflict pressure.
- Use a "but/therefore" flow, not an "and then" summary flow.
- Every beat should create or resolve tension.
4. Zoom into moments (PAST):
- Place: specify where we are.
- Actions: show what is physically happening.
- Speech: include at least one exact line of dialogue.
- Thoughts: include at least one raw internal thought.
5. Stakes:
- Make clear what can be lost (risk) or gained (opportunity).
- Stakes can be social, emotional, practical, or identity-based.
6. Cognitive hospitality:
- Prefer ordinary words and clean sentence flow.
- Keep it easy to process without becoming flat.
- Keep the voice conversational, like speaking to one close friend.

QUALITY BAR:
- Avoid generic AI phrasing and motivational fluff.
- Avoid empty abstractions; root ideas in concrete moments.
- Avoid long context dumps before story movement begins.
- Avoid "not just X, but Y" constructions unless absolutely necessary.
- Do NOT write in a theatrical storytelling voice.
- Preserve consistency of character behavior and world logic.

STRUCTURE CHECKLIST:
- Open with an immediate scene anchor in the first 1-2 sentences.
- Include at least 2 meaningful turns in the narrative.
- Include one memorable concrete detail that could only exist in this story.
- End on a resonant turn, decision, realization, or consequence.

CONSTRAINTS:
- Focus on story quality and coherence.
- Keep language natural and native for ${lang}.
- Do NOT add translations.
- Do NOT optimize for learner simplification yet.
- Return only the requested JSON.

Return JSON:
{
  "title": "...",
  "topic": "${idea.topic}",
  "paragraphs": [
    { "text": "..." }
  ]
}`;
};

const buildTutorPrompt = (
    user: UserProfile,
    idea: TopicIdea,
    draft: StoryDraft,
    storyLength: StoryLength,
    vocabularySeeds: string[],
    medium: string
): string => {
    const lang = getLanguageLabel(user.targetLanguage);
    const proficiency = PROFICIENCY_LEVELS.find(p => p.id === user.proficiency);
    const complexity = FEED_CONFIG.complexity[user.proficiency] || FEED_CONFIG.complexity[3];
    const lengthConfig = STORY_LENGTH_CONFIG[storyLength];
    const languageInstructions = getLanguagePolishInstructions(user.targetLanguage);
    const vocabSection = vocabularySeeds.length > 0
        ? `\nVOCABULARY SEEDS (use naturally, don't force):\n${vocabularySeeds.map(v => `- ${v}`).join("\n")}`
        : "";

    return `${STORY_PIPELINE_CONFIG.agents.tutor}

TASK:
Polish the draft into learner-ready content for a ${lang} learner.
Preserve the same events, emotional beats, and story intent.

LEARNER PROFILE:
- Level: ${user.proficiency}/6 (${proficiency?.title || "learner"})
- Vocabulary guidance: ${proficiency?.vocabulary || "Use level-appropriate vocabulary."}
- Sentence guidance: ${proficiency?.sentenceLength || "Use natural sentence lengths for this level."}
- Feature guidance: ${proficiency?.features || "Balance comprehensibility and native flow."}

QUALITY TARGETS:
- Keep it natively natural.
- Remove robotic/AI phrasing.
- Adapt complexity to learner level.
- Keep narrative arc intact.
- Keep paragraph count within ${lengthConfig.paragraphRange[0]}-${lengthConfig.paragraphRange[1]}.
- Aim for sentence length around ${complexity.sentenceLength[0]}-${complexity.sentenceLength[1]} words.

LANGUAGE-SPECIFIC INSTRUCTION SET (${lang}):
${languageInstructions}

IDEA:
- Topic: ${idea.topic}
- Core conflict: ${idea.coreConflict}

${vocabSection}

INPUT DRAFT JSON:
${JSON.stringify(draft, null, 2)}

OUTPUT REQUIREMENTS:
- topic must stay exactly "${idea.topic}"
- medium must be exactly "${medium}"
- hook must be a one-line English primer describing the learning value
- provide 2-3 stealables from the final text
- paragraphs must include:
  - text (${lang})
  - translation (English)
  - sentences: array of sentence-level text + translation

Return full JSON with keys:
- title
- topic
- hook
- medium
- stealables
- paragraphs`;
};

// =============================================================================
// Response schemas for Gemini
// =============================================================================

const ideaListResponseSchema = {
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
                    storyPremise: { type: Type.STRING },
                    coreConflict: { type: Type.STRING },
                    endingStyle: { type: Type.STRING },
                },
                required: ["topic", "domainId", "isExploration", "storyPremise", "coreConflict", "endingStyle"],
            },
        },
    },
    required: ["ideas"],
};

const storyDraftResponseSchema = {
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
                },
                required: ["text"],
            },
        },
    },
    required: ["title", "topic", "paragraphs"],
};

const finalStoryResponseSchema = {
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
};

const callModel = async <T>(
    ai: GoogleGenAI,
    prompt: string,
    responseSchema: object,
    temperature: number,
    parser: (obj: unknown) => T,
    thinkingLevel?: string
): Promise<T> => {
    const thinkingConfig = getThinkingConfig(thinkingLevel);
    const response = await ai.models.generateContent({
        model: FEED_CONFIG.model,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            temperature,
            responseSchema,
            ...(thinkingConfig ? { thinkingConfig } : {}),
        },
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    return parser(JSON.parse(resultText));
};

// =============================================================================
// Public content generation API
// =============================================================================

export interface GenerationResult {
    content: GeneratedContentResponse;
    meta: {
        pipelineVersion: "story_v1";
        writerAgent: "storyteller";
        storyLength: StoryLength;
        ideaDomainId: string;
        isExploration: boolean;
        vocabularySeeds: string[];
        entropyNonce: string;
    };
}

export const generateTopicIdeas = async (
    user: UserProfile,
    ideaCount: number,
    seedSalt: string,
    recentTopics: string[] = []
): Promise<TopicIdea[]> => {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const entropyNonce = makeEntropyNonce();
    const prompt = buildIdeaPrompt(user, ideaCount, entropyNonce, recentTopics);

    const parsed = await callModel(
        ai,
        prompt,
        ideaListResponseSchema,
        FEED_CONFIG.topicIdeaTemperature,
        (obj) => ideaListSchema.parse(obj)
    );

    const allowedDomains = new Set(getDomainPool(user));
    const dedup = new Set<string>();

    const normalized = parsed.ideas
        .map(idea => ({
            topic: normalizeTopic(idea.topic),
            domainId: allowedDomains.has(idea.domainId) ? idea.domainId : (user.domains[0] || "general"),
            isExploration: Boolean(idea.isExploration),
            storyPremise: idea.storyPremise.trim(),
            coreConflict: idea.coreConflict.trim(),
            endingStyle: idea.endingStyle.trim(),
        }))
        .filter(idea => idea.topic.length > 0)
        .filter(idea => {
            const key = idea.topic.toLowerCase();
            if (dedup.has(key)) return false;
            dedup.add(key);
            return true;
        });

    return shuffleWithSeed(normalized, `${seedSalt}-${entropyNonce}`);
};

const generateStoryDraft = async (
    ai: GoogleGenAI,
    user: UserProfile,
    idea: TopicIdea,
    storyLength: StoryLength,
    entropyNonce: string
): Promise<StoryDraft> => {
    const prompt = buildStoryDraftPrompt(user, idea, storyLength, entropyNonce);
    return callModel(
        ai,
        prompt,
        storyDraftResponseSchema,
        STORY_PIPELINE_CONFIG.draftTemperature,
        (obj) => storyDraftSchema.parse(obj),
        FEED_CONFIG.thinkingLevel
    );
};

const polishStory = async (
    ai: GoogleGenAI,
    user: UserProfile,
    idea: TopicIdea,
    draft: StoryDraft,
    storyLength: StoryLength,
    vocabularySeeds: string[],
    medium: string
): Promise<FinalStory> => {
    const prompt = buildTutorPrompt(user, idea, draft, storyLength, vocabularySeeds, medium);
    return callModel(
        ai,
        prompt,
        finalStoryResponseSchema,
        STORY_PIPELINE_CONFIG.tutorTemperature,
        (obj) => finalStorySchema.parse(obj)
    );
};

export const generateSingleContent = async (
    user: UserProfile,
    itemIndex: number = 0,
    vocabularySeeds: string[] = [],
    specificTopic?: TopicOverride | string,
    seedSalt: string = "default"
): Promise<GenerationResult> => {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const entropyNonce = makeEntropyNonce();
    const storyLength = pickStoryLength(user.proficiency, itemIndex, `${seedSalt}-${itemIndex}`);
    const medium = `story_${storyLength}`;

    const fallbackDomain = user.domains[0] || "general";
    const overrideIdea = toIdea(specificTopic, fallbackDomain);
    const idea = overrideIdea || (await generateTopicIdeas(user, 1, `${seedSalt}-${itemIndex}-${entropyNonce}`))[0];

    if (!idea) {
        throw new Error("Failed to generate a story idea");
    }

    let draft = await generateStoryDraft(ai, user, idea, storyLength, entropyNonce);

    for (let attempt = 0; attempt < STORY_PIPELINE_CONFIG.ideaRetryMax; attempt++) {
        if (normalizeTopic(draft.topic).toLowerCase() === normalizeTopic(idea.topic).toLowerCase()) {
            break;
        }
        draft = await generateStoryDraft(ai, user, idea, storyLength, `${entropyNonce}-retry-${attempt}`);
    }

    let polished: FinalStory;
    try {
        polished = await polishStory(ai, user, idea, draft, storyLength, vocabularySeeds, medium);
    } catch (error) {
        console.warn("Tutor polish pass failed, retrying with fallback prompt", error);
        polished = await polishStory(ai, user, idea, draft, storyLength, [], medium);
    }

    return {
        content: {
            title: polished.title,
            topic: idea.topic,
            hook: polished.hook,
            medium,
            stealables: polished.stealables,
            paragraphs: polished.paragraphs,
        },
        meta: {
            pipelineVersion: "story_v1",
            writerAgent: "storyteller",
            storyLength,
            ideaDomainId: idea.domainId,
            isExploration: idea.isExploration,
            vocabularySeeds,
            entropyNonce,
        },
    };
};

export const generateDailyContent = async (
    user: UserProfile,
    count: number = FEED_CONFIG.batchSize,
    seedSalt: string = "default"
): Promise<GenerationResult[]> => {
    const results: GenerationResult[] = [];

    for (let i = 0; i < count; i++) {
        try {
            const result = await generateSingleContent(user, i, [], undefined, seedSalt);
            results.push(result);
        } catch (error) {
            console.error(`Failed to generate content item ${i + 1}:`, error);
        }
    }

    return results;
};

// =============================================================================
// Content Processing Utilities
// =============================================================================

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

    const estimatedReadTime = Math.ceil((totalWordCount / 100) * 60 * 1.5);

    return {
        paragraphs,
        wordCount: totalWordCount,
        estimatedReadTime,
    };
};
