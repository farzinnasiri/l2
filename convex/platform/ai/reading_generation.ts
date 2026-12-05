import { z } from "zod";
import { COACH_STYLES } from "../../domains/learning_profile/profile_options";
import { readingLevelPolicy } from "../../domains/reading/reading_level_policy";
import {
    DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID,
    DESIRED_LANGUAGE_SELF_QUALITY_BY_ID,
    type DesiredLanguageSelf,
} from "../../domains/learning_profile/desired_language_self_catalog";
import { STORY_LENGTH_CONFIG, type StoryLength } from "../../domains/reading/story_pipeline";
import { getLanguagePolishInstructions } from "../../domains/reading/story_language_instructions";
import { LANGUAGES, type LanguageCode } from "../../../shared/learning-profile/languages";
import { webSearchTextOutput } from "./service";
import { READING_CONFIG } from "../../domains/reading/config";
import type { DeliveryInterest } from "../../domains/reading/delivery_interests";

const sourceSchema = z.object({
    title: z.string().min(1),
    url: z.string().url(),
    publisher: z.string().optional(),
});

const generatedReadingSchema = z.object({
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

export type ReadingGenerationProfile = {
    learningLanguage: LanguageCode;
    proficiencyLevel: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    coachStyle: 1 | 2 | 3 | 4 | 5;
    desiredLanguageSelf: DesiredLanguageSelf;
    accessPlanKey: string;
};

export type GeneratedReadingInput = {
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
        contentFocusId: string;
        contentFocusSource: DeliveryInterest["source"];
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
    if (start < 0 || end <= start) throw new Error("Daily reading generator returned invalid JSON");
    return JSON.parse(candidate.slice(start, end + 1));
}

export async function generateDailyReading(input: {
    profile: ReadingGenerationProfile;
    interest: DeliveryInterest;
    allInterests: DeliveryInterest[];
    itemIndex: number;
    length: StoryLength;
    date: string;
    recentTopics: string[];
    vocabularySeeds: string[];
    entropyNonce: string;
}): Promise<GeneratedReadingInput> {
    const {
        profile,
        interest,
        allInterests,
        itemIndex,
        length,
        date,
        recentTopics,
        vocabularySeeds,
        entropyNonce,
    } = input;
    const language = LANGUAGES[profile.learningLanguage].label;
    const level = readingLevelPolicy(profile.proficiencyLevel);
    const coachStyle = COACH_STYLES.find((entry) => entry.id === profile.coachStyle);
    const desiredContexts = profile.desiredLanguageSelf.contexts
        .map((id) => DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID[id].label)
        .join(", ");
    const desiredQualities = profile.desiredLanguageSelf.qualities
        .map((id) => DESIRED_LANGUAGE_SELF_QUALITY_BY_ID[id].label)
        .join(", ");
    const desiredMedium = READING_CONFIG.deliveryMediumRotation[itemIndex % READING_CONFIG.deliveryMediumRotation.length];
    const lengthConfig = STORY_LENGTH_CONFIG[length];
    const interestLabels = allInterests.map((item) => item.label).join(", ");

    const prompt = `
You are the source editor for a daily ${language} reading delivery for one language learner.

CURRENT DATE: ${date}
NONCE: ${entropyNonce}

LEARNER:
- Proficiency: ${level.label}
- Vocabulary: ${level.vocabulary}
- Sentence guidance: ${level.sentenceTarget}
- Grammar: ${level.grammar}
- Comprehension support: ${level.features}
- Content scope: ${level.contentStrategy}
- Daily reading interests: ${interestLabels}
- Primary interest for this piece: ${interest.label}
- Where the learner wants the language to matter: ${desiredContexts}
- How the learner wants to sound: ${desiredQualities}
- Preferred voice: ${coachStyle?.tone ?? "clear and engaging"}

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
- When they fit naturally, use several of these saved Terms: ${vocabularySeeds.length ? vocabularySeeds.join(", ") : "none supplied"}. Never force a Term when it would make the reading awkward or distort the source.

LANGUAGE EDITING:
The learner policy above takes precedence over general language-editing examples below.
${getLanguagePolishInstructions(profile.learningLanguage)}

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
        name: "daily_digest_content",
        model: "dailyReading",
        temperature: 0.35,
        maxTokens: 4000,
        accessPlanKey: profile.accessPlanKey,
    });
    const generated = generatedReadingSchema.parse(extractJson(response));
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
            ideaDomainId: interest.id,
            contentFocusId: interest.id,
            contentFocusSource: interest.source,
            isExploration: interest.source === "fallback",
            vocabularySeeds,
            entropyNonce,
        },
    };
}
