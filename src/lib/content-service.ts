import { FEED_CONFIG } from "@/constants/feed";
import { getVocabSeedCountForLength, pickStoryLength } from "@/constants/story-pipeline";
import { ContentItem, ContentItemInput } from "@/types/content";
import { UserProfile } from "@/types/user";
import {
    generateWebGroundedContent,
    generateSingleContent,
    generateTopicIdeas,
    processGeneratedContent,
    TopicIdea,
} from "@/lib/content-generation";
import { getVocabularySeedsWithFallback } from "@/lib/vocabulary-seeder";
import { createWideEvent } from "@/lib/wide-events";

type SaveGeneratedContent = (input: ContentItemInput) => Promise<ContentItem | null>;
type IncrementGenerationLog = (date: string, generatedBy: number) => Promise<void>;

const getLocalDateString = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const seededRandom = (seed: string): number => {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = ((hash << 5) - hash) + seed.charCodeAt(i);
        hash |= 0;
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

export const generateContentStreaming = async (
    uid: string,
    userProfile: UserProfile,
    onItemGenerated: (item: ContentItem) => void,
    forceGenerate: boolean = false,
    saveGeneratedItem?: SaveGeneratedContent,
    incrementGenerationLog?: IncrementGenerationLog,
): Promise<{ success: boolean; totalGenerated: number; error?: string }> => {
    if (!saveGeneratedItem) {
        return {
            success: false,
            totalGenerated: 0,
            error: "Content storage is not configured.",
        };
    }

    const today = getLocalDateString();
    const countToGenerate = FEED_CONFIG.batchSize;
    const wideEvent = createWideEvent("content_generation")
        .setUser(uid, {
            proficiency: userProfile.proficiency,
            persona: userProfile.persona,
            domains: userProfile.domains,
            targetLanguage: userProfile.targetLanguage,
        })
        .set("content.date", today)
        .set("content.force_generate", forceGenerate)
        .set("content.items_requested", countToGenerate)
        .startTiming("generation");

    const storyLengthsUsed: string[] = [];
    const storyDomainsUsed: string[] = [];
    const allVocabSeeds: string[] = [];
    let explorationCount = 0;
    const generationSeedSalt = uid;
    let selectedTopics: TopicIdea[] = [];

    try {
        const ideaPool = await generateTopicIdeas(
            userProfile,
            FEED_CONFIG.topicIdeaPoolSize,
            `${generationSeedSalt}-${today}-ideas`,
        );
        selectedTopics = shuffleWithSeed(
            ideaPool,
            `${generationSeedSalt}-${today}-pick`,
        ).slice(0, countToGenerate);
    } catch (error) {
        console.warn("Topic idea generation failed, falling back to default topics:", error);
    }

    const results = await Promise.allSettled(
        Array.from({ length: countToGenerate }, (_, index) => index).map(async (index) => {
            const topicOverride = selectedTopics[index];
            const storyLength = pickStoryLength(
                userProfile.proficiency,
                index,
                `${generationSeedSalt}-${today}`,
            );
            const vocabSeedCount = getVocabSeedCountForLength(storyLength);
            const vocabSeeds = await getVocabularySeedsWithFallback(
                uid,
                vocabSeedCount,
                `${today}-${index}`,
            );
            allVocabSeeds.push(...vocabSeeds);

            const shouldUseWebSource = index === 0;
            let result;
            try {
                result = shouldUseWebSource
                    ? await generateWebGroundedContent(
                        userProfile,
                        index,
                        vocabSeeds,
                        topicOverride,
                        generationSeedSalt,
                    )
                    : await generateSingleContent(
                        userProfile,
                        index,
                        vocabSeeds,
                        topicOverride,
                        generationSeedSalt,
                    );
            } catch (error) {
                if (!shouldUseWebSource) throw error;
                console.warn("Web-grounded content generation failed, falling back to story pipeline:", error);
                result = await generateSingleContent(
                    userProfile,
                    index,
                    vocabSeeds,
                    topicOverride,
                    generationSeedSalt,
                );
            }
            const processed = processGeneratedContent(result.content);

            storyLengthsUsed.push(result.meta.storyLength);
            storyDomainsUsed.push(result.meta.ideaDomainId);
            if (result.meta.isExploration) explorationCount++;

            const savedItem = await saveGeneratedItem({
                title: result.content.title,
                topic: result.content.topic,
                hook: result.content.hook,
                medium: result.content.medium,
                stealables: result.content.stealables,
                sources: result.content.sources,
                paragraphs: processed.paragraphs,
                generatedForDate: today,
                meta: result.meta,
            });

            if (savedItem) {
                onItemGenerated(savedItem);
            }
            return savedItem;
        }),
    );

    const successCount = results.filter(
        (result) => result.status === "fulfilled" && result.value,
    ).length;

    if (successCount > 0 && incrementGenerationLog) {
        await incrementGenerationLog(today, successCount);
    }

    wideEvent
        .endTiming("generation")
        .set("content.items_generated", successCount)
        .set("story.lengths", storyLengthsUsed)
        .set("story.domains", storyDomainsUsed)
        .set("entropy.exploration_count", explorationCount)
        .set("content.vocabulary_seeds", allVocabSeeds);

    if (successCount > 0) {
        wideEvent.success();
    } else {
        wideEvent.failure("Failed to generate any content");
    }
    wideEvent.emit();

    return {
        success: successCount > 0,
        totalGenerated: successCount,
        error: successCount === 0 ? "Failed to generate any content" : undefined,
    };
};
