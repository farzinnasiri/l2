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
import { ContentItem, ContentItemInput, ContentGenerationLog, GeneratedContentResponse } from "@/types/content";
import { UserProfile } from "@/types/user";
import { generateDailyContent, processGeneratedContent } from "@/lib/content-generation";

// =============================================================================
// Collection References
// =============================================================================

const getDigestCollection = (uid: string) =>
    collection(db, "users", uid, FEED_CONFIG.collections.digest);

const getGenerationLogCollection = (uid: string) =>
    collection(db, "users", uid, "digestLogs");

const getGenerationLogRef = (uid: string, date: string) =>
    doc(db, "users", uid, "digestLogs", date);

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
 * Check if content was generated today
 */
export const getTodayGenerationLog = async (uid: string): Promise<ContentGenerationLog | null> => {
    const today = new Date().toISOString().split('T')[0]; // "2025-12-31"
    const logRef = getGenerationLogRef(uid, today);
    const snapshot = await getDoc(logRef);

    if (!snapshot.exists()) return null;
    return snapshot.data() as ContentGenerationLog;
};

/**
 * Check if there's stale content (from previous days, still unread)
 */
export const hasStaleContent = async (uid: string): Promise<boolean> => {
    const today = new Date().toISOString().split('T')[0];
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
 * Generate and save daily content for a user
 */
export const generateAndSaveDailyContent = async (
    uid: string,
    userProfile: UserProfile,
    forceGenerate: boolean = false
): Promise<{ success: boolean; itemIds: string[]; error?: string }> => {
    const today = new Date().toISOString().split('T')[0];

    // Check if we should generate
    if (!forceGenerate) {
        const check = await checkShouldGenerate(uid);
        if (!check.shouldGenerate) {
            return { success: false, itemIds: [], error: check.reason };
        }
    }

    try {
        // Generate content
        const generatedItems = await generateDailyContent(userProfile);

        if (generatedItems.length === 0) {
            return { success: false, itemIds: [], error: "Failed to generate content" };
        }

        // Save each item
        const itemIds: string[] = [];
        for (const raw of generatedItems) {
            const processed = processGeneratedContent(raw);

            const input: ContentItemInput = {
                title: raw.title,
                topic: raw.topic,
                paragraphs: processed.paragraphs,
                generatedForDate: today,
            };

            const id = await saveContentItem(uid, input);
            itemIds.push(id);
        }

        // Log generation
        await setDoc(getGenerationLogRef(uid, today), {
            uid,
            date: today,
            generatedCount: itemIds.length,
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
