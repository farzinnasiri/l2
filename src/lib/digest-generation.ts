import { z } from "zod";
import { DOMAIN_LABELS, LEARNING_GOALS, PERSONAS, PROFICIENCY_LEVELS } from "@/constants/onboarding";
import { STORY_LENGTH_CONFIG, type StoryLength } from "@/constants/story-pipeline";
import { getLanguagePolishInstructions } from "@/constants/story-language-instructions";
import { LANGUAGES } from "@/constants/languages";
import { webSearchTextOutput } from "@/lib/ai-service";
import { FEED_CONFIG } from "@/constants/feed";

const sourceSchema = z.object({
    title: z.string().min(1),
    url: z.string().url(),
    publisher: z.string().optional(),
});

const generatedDigestSchema = z.object({
    title: z.string().min(1),
    topic: z.string().min(1),
    hook: z.string().min(1),
    medium: z.enum(["news", "blog", "essay", "guide", "culture"]),
    sources: z.array(sourceSchema).min(1).max(3),
    paragraphs: z.array(z.object({
        text: z.string().min(1),
        translation: z.string().min(1),
        sentences: z.array(z.object({
            text: z.string().min(1),
            translation: z.string().min(1),
        })).min(1),
    })).min(1).max(5),
});

export type DigestGenerationProfile = {
    targetLanguage: "it" | "de" | "es";
    proficiency: 1 | 2 | 3 | 4 | 5 | 6;
    domains: string[];
    persona: 1 | 2 | 3 | 4 | 5;
    learningGoals: Array<1 | 2 | 3 | 4 | 5>;
};

export type GeneratedDigestInput = {
    title: string;
    topic: string;
    hook: string;
    medium: string;
    sources: Array<{ title: string; url: string; publisher?: string }>;
    paragraphs: Array<{
        text: string;
        translation: string;
        sentences: Array<{ text: string; translation: string; index: number }>;
        index: number;
    }>;
    generatedForDate: string;
    meta: {
        pipelineVersion: "daily_digest_v2";
        writerAgent: "source_editor";
        storyLength: StoryLength;
        ideaDomainId: string;
        isExploration: boolean;
        vocabularySeeds: string[];
        entropyNonce: string;
    };
};

function extractJson(text: string): unknown {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced?.[1] ?? text;
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("Digest generator returned invalid JSON");
    return JSON.parse(candidate.slice(start, end + 1));
}

function labelList(ids: string[], labels: Record<string, string | { label: string }>) {
    return ids.map((id) => {
        const value = labels[id];
        return typeof value === "string" ? value : value?.label ?? id;
    }).join(", ");
}

export async function generateWebDigest(input: {
    profile: DigestGenerationProfile;
    itemIndex: number;
    length: StoryLength;
    date: string;
    recentTopics: string[];
    entropyNonce: string;
}): Promise<GeneratedDigestInput> {
    const { profile, itemIndex, length, date, recentTopics, entropyNonce } = input;
    const language = LANGUAGES[profile.targetLanguage].label;
    const level = PROFICIENCY_LEVELS.find((entry) => entry.id === profile.proficiency);
    const persona = PERSONAS.find((entry) => entry.id === profile.persona);
    const learningGoalLabels = profile.learningGoals
        .map((id) => LEARNING_GOALS.find((goal) => goal.id === id)?.title)
        .filter(Boolean)
        .join(", ");
    const desiredMedium = FEED_CONFIG.digestMediumRotation[itemIndex % FEED_CONFIG.digestMediumRotation.length];
    const lengthConfig = STORY_LENGTH_CONFIG[length];
    const domainLabels = labelList(profile.domains, DOMAIN_LABELS);
    const focusDomain = profile.domains[itemIndex % Math.max(1, profile.domains.length)] ?? "general";
    const focusDomainLabel = labelList([focusDomain], DOMAIN_LABELS);

    const prompt = `
You are the source editor for a daily ${language} reading digest for one language learner.

CURRENT DATE: ${date}
NONCE: ${entropyNonce}

LEARNER:
- Proficiency: ${profile.proficiency}/6 (${level?.level ?? "intermediate"})
- Vocabulary: ${level?.vocabulary ?? "level appropriate"}
- Sentence guidance: ${level?.sentenceLength ?? "natural"}
- Interests: ${domainLabels || "general culture and daily life"}
- Primary interest for this piece: ${focusDomainLabel}
- Learning goals: ${learningGoalLabels || "general fluency"}
- Preferred voice: ${persona?.tone ?? "clear and engaging"}

ASSIGNMENT:
1. Use web search to compare several reputable ${language}-language sources.
2. Select one worthwhile source-led piece matching the learner's interests.
3. Prefer an official or primary source when one is available; otherwise use a reputable publication or established specialist blog.
4. Desired source format for this slot: ${desiredMedium}.
5. Produce a ${length} learner edition of about ${lengthConfig.wordCountRange[0]}-${lengthConfig.wordCountRange[1]} ${language} words in ${lengthConfig.paragraphRange[0]}-${lengthConfig.paragraphRange[1]} paragraphs.

EDITORIAL RULES:
- Stay source-faithful: preserve the source's facts, sequence, terminology, and recognizable framing where level permits.
- You may use only brief attributed quotations. Do not reproduce long copyrighted passages. Adapt the remaining wording closely but genuinely in your own words.
- Never invent a quotation, statistic, person, date, or event.
- Keep the body entirely in ${language}; provide accurate English translations separately.
- Make the difficulty fit the learner without flattening native phrasing.
- The sentence arrays must divide each paragraph exactly and in order.
- Include 1-3 direct source URLs that support the piece.
- Avoid these recent topics: ${recentTopics.length ? recentTopics.join("; ") : "none"}.

LANGUAGE EDITING:
${getLanguagePolishInstructions(profile.targetLanguage)}

Return only JSON with this exact shape:
{
  "title": "learner-facing title in ${language}",
  "topic": "short topic label",
  "hook": "one English sentence explaining why this source is worth reading",
  "medium": "news" | "blog" | "essay" | "guide" | "culture",
  "sources": [{ "title": "...", "url": "https://...", "publisher": "..." }],
  "paragraphs": [{
    "text": "${language} paragraph",
    "translation": "English paragraph translation",
    "sentences": [{ "text": "${language} sentence", "translation": "English sentence translation" }]
  }]
}`.trim();

    const response = await webSearchTextOutput(prompt, {
        model: "content",
        temperature: 0.35,
        maxTokens: 4000,
    });
    const generated = generatedDigestSchema.parse(extractJson(response));
    const primaryDomain = focusDomain;

    return {
        ...generated,
        paragraphs: generated.paragraphs.map((paragraph, paragraphIndex) => {
            const sentences = paragraph.sentences.map((sentence, sentenceIndex) => ({
                ...sentence,
                index: sentenceIndex,
            }));
            return {
                text: sentences.map((sentence) => sentence.text).join(" "),
                translation: sentences.map((sentence) => sentence.translation).join(" "),
                sentences,
                index: paragraphIndex,
            };
        }),
        generatedForDate: date,
        meta: {
            pipelineVersion: "daily_digest_v2",
            writerAgent: "source_editor",
            storyLength: length,
            ideaDomainId: primaryDomain,
            isExploration: !profile.domains.includes(primaryDomain),
            vocabularySeeds: [],
            entropyNonce,
        },
    };
}
