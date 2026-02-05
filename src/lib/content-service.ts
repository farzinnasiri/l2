import {
    collection,
    doc,
    getDocs,
    getDoc,
    setDoc,
    updateDoc,
    query,
    where,
    orderBy,
    Timestamp,
    limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { FEED_CONFIG } from "@/constants/feed";
import { VOCAB_SEEDS_PER_MEDIUM } from "@/constants/content-pipeline";
import { ContentItem, ContentItemInput, ContentGenerationLog } from "@/types/content";
import { UserProfile } from "@/types/user";
import { generateSingleContent, generateTopicIdeas, processGeneratedContent, GenerationResult, TopicIdea } from "@/lib/content-generation";
import { selectScenario } from "@/lib/content-director";
import { getVocabularySeedsWithFallback } from "@/lib/vocabulary-seeder";
import { createWideEvent } from "@/lib/wide-events";

// =============================================================================
// Collection References
// =============================================================================

const getDigestCollection = (uid: string) =>
    collection(db, "users", uid, FEED_CONFIG.collections.digest);

const getGenerationLogCollection = (uid: string) =>
    collection(db, "users", uid, "digestLogs");

const getGenerationLogRef = (uid: string, date: string) =>
    doc(db, "users", uid, "digestLogs", date);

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
// Date Helpers - UTC storage with local comparison
// =============================================================================

/**
 * Get today's date in local timezone as YYYY-MM-DD string
 */
const getLocalDateString = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Get UTC timestamp range for today's local date
 * Returns start (00:00:00 local) and end (23:59:59 local) as Firestore Timestamps
 */
const getTodayTimestampRange = (): { start: Timestamp; end: Timestamp } => {
    const now = new Date();
    // Start of today in local time
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    // End of today in local time
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    return {
        start: Timestamp.fromDate(startOfDay),
        end: Timestamp.fromDate(endOfDay),
    };
};

/**
 * Convert a date string (YYYY-MM-DD) from content to local date for comparison
 * The stored date is considered to be in UTC and converted to local
 */
const isDateBeforeToday = (dateString: string): boolean => {
    const today = getLocalDateString();
    return dateString < today;
};

// =============================================================================
// Read Operations
// =============================================================================

/**
 * Get all digest items for a user with optional filters
 */
export const getDigestItems = async (
    uid: string,
    filter: 'all' | 'unread' | 'bookmarked' | 'archived' = 'all'
): Promise<ContentItem[]> => {
    const digestRef = getDigestCollection(uid);
    let q;

    switch (filter) {
        case 'unread':
            q = query(
                digestRef,
                where("isDeleted", "==", false),
                where("status", "in", ["unread", "in_progress"]),
                orderBy("createdAt", "desc")
            );
            break;
        case 'bookmarked':
            q = query(
                digestRef,
                where("isDeleted", "==", false),
                where("isBookmarked", "==", true),
                orderBy("createdAt", "desc")
            );
            break;
        case 'archived':
            q = query(
                digestRef,
                where("isDeleted", "==", false),
                where("status", "==", "complete"),
                orderBy("completedAt", "desc")
            );
            break;
        default:
            q = query(
                digestRef,
                where("isDeleted", "==", false),
                orderBy("createdAt", "desc")
            );
    }

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ContentItem));
};

/**
 * Get single content item by ID
 */
export const getContentItem = async (uid: string, contentId: string): Promise<ContentItem | null> => {
    const docRef = doc(getDigestCollection(uid), contentId);
    const snapshot = await getDoc(docRef);

    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as ContentItem;
};

/**
 * Get count of unread items
 */
export const getUnreadCount = async (uid: string): Promise<number> => {
    const digestRef = getDigestCollection(uid);
    const q = query(
        digestRef,
        where("isDeleted", "==", false),
        where("status", "in", ["unread", "in_progress"])
    );

    const snapshot = await getDocs(q);
    return snapshot.size;
};

/**
 * Check if content was generated today (using UTC timestamp with local date comparison)
 * Queries for logs where triggeredAt falls within today's local date
 */
export const getTodayGenerationLog = async (uid: string): Promise<ContentGenerationLog | null> => {
    const { start, end } = getTodayTimestampRange();
    const logsRef = getGenerationLogCollection(uid);

    const q = query(
        logsRef,
        where("triggeredAt", ">=", start),
        where("triggeredAt", "<=", end),
        orderBy("triggeredAt", "desc"),
        limit(1)
    );

    const snapshot = await getDocs(q);

    if (snapshot.empty) return null;

    // Aggregate all generation counts for today
    let totalCount = 0;
    snapshot.forEach(doc => {
        const data = doc.data() as ContentGenerationLog;
        totalCount += data.generatedCount || 0;
    });

    // Return the most recent log with aggregated count
    const latestLog = snapshot.docs[0].data() as ContentGenerationLog;
    return { ...latestLog, generatedCount: totalCount };
};

/**
 * Check if there's stale content (from previous days, still unread)
 */
export const hasStaleContent = async (uid: string): Promise<boolean> => {
    const today = getLocalDateString();
    const digestRef = getDigestCollection(uid);

    const q = query(
        digestRef,
        where("isDeleted", "==", false),
        where("status", "in", ["unread", "in_progress"]),
        where("generatedForDate", "<", today),
        limit(1)
    );

    const snapshot = await getDocs(q);
    return !snapshot.empty;
};

// =============================================================================
// Write Operations
// =============================================================================

/**
 * Save a single content item to Firestore
 */
export const saveContentItem = async (
    uid: string,
    input: ContentItemInput
): Promise<string> => {
    const digestRef = getDigestCollection(uid);
    const newDocRef = doc(digestRef);

    const now = Timestamp.now();

    // Calculate word count and read time from paragraphs
    let wordCount = 0;
    input.paragraphs.forEach(p => {
        p.sentences.forEach(s => {
            wordCount += s.text.split(/\s+/).length;
        });
    });
    const estimatedReadTime = Math.ceil((wordCount / 100) * 60 * 1.5);

    const contentItem: Omit<ContentItem, 'id'> = {
        ...input,
        uid,
        wordCount,
        estimatedReadTime,
        status: 'unread',
        readProgress: 0,
        currentSentenceIndex: 0,
        isBookmarked: false,
        isDeleted: false,
        lastReadAt: null,
        completedAt: null,
        createdAt: now,
    };

    await setDoc(newDocRef, contentItem);
    return newDocRef.id;
};

/**
 * Update content reading progress
 */
export const updateReadProgress = async (
    uid: string,
    contentId: string,
    progress: number,
    currentSentenceIndex: number
): Promise<void> => {
    const docRef = doc(getDigestCollection(uid), contentId);
    const now = Timestamp.now();

    const updates: Partial<ContentItem> = {
        readProgress: progress,
        currentSentenceIndex,
        lastReadAt: now,
        status: progress >= 100 ? 'complete' : 'in_progress',
    };

    if (progress >= 100) {
        updates.completedAt = now;
    }

    await updateDoc(docRef, updates);
};

/**
 * Toggle bookmark status
 */
export const toggleBookmark = async (uid: string, contentId: string): Promise<boolean> => {
    const item = await getContentItem(uid, contentId);
    if (!item) throw new Error("Content not found");

    const newValue = !item.isBookmarked;
    await updateDoc(doc(getDigestCollection(uid), contentId), {
        isBookmarked: newValue,
    });

    return newValue;
};

/**
 * Soft delete content
 */
export const softDeleteContent = async (uid: string, contentId: string): Promise<void> => {
    await updateDoc(doc(getDigestCollection(uid), contentId), {
        isDeleted: true,
    });
};

// =============================================================================
// Generation Logic
// =============================================================================

/**
 * Check if we should generate new content for the user
 */
export const checkShouldGenerate = async (uid: string): Promise<{
    shouldGenerate: boolean;
    reason: string;
    hasStale: boolean;
}> => {
    // Check for stale content first
    const hasStale = await hasStaleContent(uid);

    // Check unread count
    const unreadCount = await getUnreadCount(uid);

    if (unreadCount >= FEED_CONFIG.maxUnreadBeforeBlock) {
        return {
            shouldGenerate: false,
            reason: `You have ${unreadCount} unread items. Read some first!`,
            hasStale,
        };
    }

    // Check if already generated today
    const todayLog = await getTodayGenerationLog(uid);
    if (todayLog && todayLog.generatedCount >= FEED_CONFIG.maxDailyItems) {
        return {
            shouldGenerate: false,
            reason: "Daily content already generated.",
            hasStale,
        };
    }

    // If there's stale content, let user decide
    if (hasStale && unreadCount > 0) {
        return {
            shouldGenerate: false,
            reason: "You have unread content from previous days.",
            hasStale: true,
        };
    }

    return {
        shouldGenerate: true,
        reason: "Ready to generate fresh content!",
        hasStale: false,
    };
};

/**
 * Generate and save daily content for a user.
 * Note: This function is kept for backwards compatibility but generateContentStreaming is preferred.
 */
export const generateAndSaveDailyContent = async (
    uid: string,
    userProfile: UserProfile,
    collectionName: string = 'terms', // For vocabulary seeding
    forceGenerate: boolean = false
): Promise<{ success: boolean; itemIds: string[]; error?: string }> => {
    const today = getLocalDateString();

    // ALWAYS check daily limit, even with forceGenerate
    const existingLog = await getTodayGenerationLog(uid);
    const previousCount = existingLog?.generatedCount ?? 0;

    if (previousCount >= FEED_CONFIG.maxDailyItems) {
        return {
            success: false,
            itemIds: [],
            error: `Daily limit reached (${FEED_CONFIG.maxDailyItems} items). Try again tomorrow!`
        };
    }

    // ALWAYS check unread limit - even with forceGenerate
    const unreadCount = await getUnreadCount(uid);
    if (unreadCount >= FEED_CONFIG.maxUnreadBeforeBlock) {
        return {
            success: false,
            itemIds: [],
            error: `You have ${unreadCount} unread items. Read some first!`
        };
    }

    // forceGenerate skips stale content checks, but not unread limit above
    if (!forceGenerate) {
        const check = await checkShouldGenerate(uid);
        if (!check.shouldGenerate) {
            return { success: false, itemIds: [], error: check.reason };
        }
    }

    try {
        const itemIds: string[] = [];
        const remainingSlots = FEED_CONFIG.maxDailyItems - previousCount;
        const countToGenerate = Math.min(FEED_CONFIG.batchSize, remainingSlots);
        const generationSeedSalt = uid;
        const generationOffset = previousCount;
        let selectedTopics: TopicIdea[] = [];

        try {
            const ideaPool = await generateTopicIdeas(
                userProfile,
                FEED_CONFIG.topicIdeaPoolSize,
                `${generationSeedSalt}-${today}-${generationOffset}-ideas`
            );
            selectedTopics = shuffleWithSeed(
                ideaPool,
                `${generationSeedSalt}-${today}-${generationOffset}-pick`
            ).slice(0, countToGenerate);
        } catch (error) {
            console.warn("Topic idea generation failed, falling back to default topics:", error);
        }

        // Generate items sequentially
        for (let i = 0; i < countToGenerate; i++) {
            try {
                const scenarioIndex = generationOffset + i;
                const topicOverride = selectedTopics[i];
                // Get scenario to determine vocab seed count
                const scenario = selectScenario(userProfile, scenarioIndex, topicOverride, generationSeedSalt);
                const vocabSeedCount = VOCAB_SEEDS_PER_MEDIUM[scenario.medium] || 2;

                // Fetch vocabulary seeds
                const vocabSeeds = await getVocabularySeedsWithFallback(
                    uid,
                    collectionName,
                    vocabSeedCount,
                    `${today}-${scenarioIndex}`
                );

                // Generate content with vocabulary seeds
                const result = await generateSingleContent(userProfile, scenarioIndex, vocabSeeds, topicOverride, generationSeedSalt);
                const processed = processGeneratedContent(result.content);

                const input: ContentItemInput = {
                    title: result.content.title,
                    topic: result.content.topic,
                    hook: result.content.hook,
                    medium: result.content.medium,
                    stealables: result.content.stealables,
                    paragraphs: processed.paragraphs,
                    generatedForDate: today,
                    meta: result.meta,
                };

                const id = await saveContentItem(uid, input);
                itemIds.push(id);
            } catch (itemError) {
                console.error(`Failed to generate item ${i + 1}:`, itemError);
                // Continue with remaining items
            }
        }

        if (itemIds.length === 0) {
            return { success: false, itemIds: [], error: "Failed to generate any content" };
        }

        // Log generation - ACCUMULATE count, don't overwrite
        await setDoc(getGenerationLogRef(uid, today), {
            uid,
            date: today,
            generatedCount: previousCount + itemIds.length,
            triggeredAt: Timestamp.now(),
        });

        return { success: true, itemIds };
    } catch (error) {
        console.error("Failed to generate daily content:", error);
        return {
            success: false,
            itemIds: [],
            error: error instanceof Error ? error.message : "Unknown error"
        };
    }
};

/**
 * Generate content items with streaming - each item is saved and reported
 * via callback as soon as it completes. Items are generated in parallel.
 */
export const generateContentStreaming = async (
    uid: string,
    userProfile: UserProfile,
    onItemGenerated: (item: ContentItem) => void,
    collectionName: string = 'terms', // For vocabulary seeding
    forceGenerate: boolean = false
): Promise<{ success: boolean; totalGenerated: number; error?: string }> => {
    const today = getLocalDateString();

    // Create wide event for this content generation flow
    const wideEvent = createWideEvent('content_generation')
        .setUser(uid, {
            proficiency: userProfile.proficiency,
            persona: userProfile.persona,
            domains: userProfile.domains,
            targetLanguage: userProfile.targetLanguage,
        })
        .set('content.date', today)
        .set('content.force_generate', forceGenerate)
        .startTiming('checks');

    // Check daily limit
    const existingLog = await getTodayGenerationLog(uid);
    const previousCount = existingLog?.generatedCount ?? 0;

    wideEvent.set('content.previous_count', previousCount);

    if (previousCount >= FEED_CONFIG.maxDailyItems) {
        wideEvent
            .endTiming('checks')
            .set('content.blocked_reason', 'daily_limit_reached')
            .failure('Daily limit reached')
            .emit();

        return {
            success: false,
            totalGenerated: 0,
            error: `Daily limit reached (${FEED_CONFIG.maxDailyItems} items). Try again tomorrow!`
        };
    }

    // Calculate how many items we can still generate today
    const remainingSlots = FEED_CONFIG.maxDailyItems - previousCount;
    const countToGenerate = Math.min(FEED_CONFIG.batchSize, remainingSlots);

    wideEvent.set('content.items_requested', countToGenerate);

    // ALWAYS check unread limit - even with forceGenerate
    // forceGenerate only skips the stale content prompt, not the unread limit
    const unreadCount = await getUnreadCount(uid);
    wideEvent.set('content.unread_count', unreadCount);

    if (unreadCount >= FEED_CONFIG.maxUnreadBeforeBlock) {
        wideEvent
            .endTiming('checks')
            .set('content.blocked_reason', 'unread_limit')
            .failure('Too many unread items')
            .emit();

        return {
            success: false,
            totalGenerated: 0,
            error: `You have ${unreadCount} unread items. Read some first!`
        };
    }

    // forceGenerate skips other checks (stale content), but not the unread limit above
    if (!forceGenerate) {
        const check = await checkShouldGenerate(uid);
        if (!check.shouldGenerate) {
            wideEvent
                .endTiming('checks')
                .set('content.blocked_reason', 'should_generate_check')
                .set('content.has_stale', check.hasStale)
                .failure(check.reason)
                .emit();

            return { success: false, totalGenerated: 0, error: check.reason };
        }
    }

    wideEvent.endTiming('checks').startTiming('generation');

    // Track entropy dimensions used across all items
    const mediumsUsed: string[] = [];
    const speechActsUsed: string[] = [];
    const allVocabSeeds: string[] = [];
    let explorationCount = 0;

    // Generate all items in parallel (using index for variety)
    let currentGeneratedCount = previousCount;
    const generationSeedSalt = uid;
    const generationOffset = previousCount;
    let selectedTopics: TopicIdea[] = [];

    try {
        const ideaPool = await generateTopicIdeas(
            userProfile,
            FEED_CONFIG.topicIdeaPoolSize,
            `${generationSeedSalt}-${today}-${generationOffset}-ideas`
        );
        selectedTopics = shuffleWithSeed(
            ideaPool,
            `${generationSeedSalt}-${today}-${generationOffset}-pick`
        ).slice(0, countToGenerate);
    } catch (error) {
        console.warn("Topic idea generation failed, falling back to default topics:", error);
    }
    const generatePromises = Array.from({ length: countToGenerate }, (_, index) => index).map(async (index) => {
        try {
            const scenarioIndex = generationOffset + index;
            const topicOverride = selectedTopics[index];
            // Get scenario to determine vocab seed count
            const scenario = selectScenario(userProfile, scenarioIndex, topicOverride, generationSeedSalt);
            const vocabSeedCount = VOCAB_SEEDS_PER_MEDIUM[scenario.medium] || 2;

            // Track entropy dimensions
            mediumsUsed.push(scenario.medium);
            speechActsUsed.push(scenario.speechAct.id);
            if (scenario.isExploration) explorationCount++;

            // Fetch vocabulary seeds
            const vocabSeeds = await getVocabularySeedsWithFallback(
                uid,
                collectionName,
                vocabSeedCount,
                `${today}-${scenarioIndex}`
            );
            allVocabSeeds.push(...vocabSeeds);

            // Generate content with vocabulary seeds
            const result = await generateSingleContent(userProfile, scenarioIndex, vocabSeeds, topicOverride, generationSeedSalt);
            const processed = processGeneratedContent(result.content);

            const input: ContentItemInput = {
                title: result.content.title,
                topic: result.content.topic,
                hook: result.content.hook,
                medium: result.content.medium,
                stealables: result.content.stealables,
                paragraphs: processed.paragraphs,
                generatedForDate: today,
                meta: result.meta,
            };

            // Save immediately
            const id = await saveContentItem(uid, input);

            // Get the full item to return
            const savedItem = await getContentItem(uid, id);

            // Update generation log (increment count)
            currentGeneratedCount++;
            await setDoc(getGenerationLogRef(uid, today), {
                uid,
                date: today,
                generatedCount: currentGeneratedCount,
                triggeredAt: Timestamp.now(),
            });

            // Notify via callback
            if (savedItem) {
                onItemGenerated(savedItem);
            }

            return { success: true, id };
        } catch (error) {
            console.error(`Failed to generate content item ${index + 1}:`, error);
            return { success: false, error };
        }
    });

    // Wait for all to complete
    const results = await Promise.allSettled(generatePromises);
    const successCount = results.filter(
        r => r.status === 'fulfilled' && r.value.success
    ).length;

    // Finalize wide event with results
    wideEvent
        .endTiming('generation')
        .set('content.items_generated', successCount)
        .set('entropy.mediums', mediumsUsed)
        .set('entropy.speech_acts', speechActsUsed)
        .set('entropy.exploration_count', explorationCount)
        .set('content.vocabulary_seeds', allVocabSeeds);

    if (successCount > 0) {
        wideEvent.success();
    } else {
        wideEvent.failure('Failed to generate any content');
    }

    wideEvent.emit();

    return {
        success: successCount > 0,
        totalGenerated: successCount,
        error: successCount === 0 ? "Failed to generate any content" : undefined
    };
};
