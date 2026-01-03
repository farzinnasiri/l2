// =============================================================================
// VOCABULARY SEEDER - Smart term selection for content injection
// =============================================================================
// Fetches terms from user's library using a Hot/Cold pool strategy:
// - Hot (Exploit): Recently reviewed terms for reinforcement
// - Cold (Retrieve): Stale terms to prevent forgetting

import {
    collection,
    query,
    where,
    orderBy,
    limit,
    getDocs,
    Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

// =============================================================================
// Configuration
// =============================================================================

const HOT_POOL_DAYS = 3;    // Terms reviewed within this many days
const COLD_POOL_DAYS = 7;   // Terms not reviewed for this many days
const HOT_COLD_RATIO = 0.6; // 60% hot, 40% cold

// =============================================================================
// Types
// =============================================================================

interface TermForSeeding {
    term: string;
    lastReviewedAt: Timestamp | null;
    reviewCount: number;
}

// =============================================================================
// Seeded Random Helpers (for reproducibility)
// =============================================================================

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
// Main Export
// =============================================================================

/**
 * Get vocabulary seeds for content generation.
 * Uses a Hot/Cold pool strategy:
 * - Hot (60%): Recently reviewed terms (last 3 days)
 * - Cold (40%): Stale terms (not reviewed in 7+ days OR low review count)
 * 
 * @param uid - User ID
 * @param collectionName - Term collection name (language-specific)
 * @param count - Number of terms to return
 * @param seed - Seed for reproducible randomness
 */
export const getVocabularySeeds = async (
    uid: string,
    collectionName: string,
    count: number,
    seed: string
): Promise<string[]> => {
    if (count === 0) return [];

    const termsRef = collection(db, "users", uid, collectionName);

    // Calculate date thresholds
    const now = new Date();
    const hotThreshold = new Date(now);
    hotThreshold.setDate(hotThreshold.getDate() - HOT_POOL_DAYS);

    const coldThreshold = new Date(now);
    coldThreshold.setDate(coldThreshold.getDate() - COLD_POOL_DAYS);

    try {
        // Hot pool: Recently reviewed (last 3 days)
        const hotQuery = query(
            termsRef,
            where("lastReviewedAt", ">=", Timestamp.fromDate(hotThreshold)),
            orderBy("lastReviewedAt", "desc"),
            limit(15)
        );

        // Cold pool: Stale terms (not reviewed in 7+ days)
        // Note: We can't do OR queries easily, so we query for old lastReviewedAt
        const coldQuery = query(
            termsRef,
            where("lastReviewedAt", "<", Timestamp.fromDate(coldThreshold)),
            orderBy("lastReviewedAt", "asc"),
            limit(15)
        );

        const [hotSnap, coldSnap] = await Promise.all([
            getDocs(hotQuery),
            getDocs(coldQuery),
        ]);

        const hotTerms = hotSnap.docs.map(d => (d.data() as TermForSeeding).term);
        const coldTerms = coldSnap.docs.map(d => (d.data() as TermForSeeding).term);

        // Shuffle both pools
        const shuffledHot = shuffleWithSeed(hotTerms, seed + "-hot");
        const shuffledCold = shuffleWithSeed(coldTerms, seed + "-cold");

        // Mix: 60% hot, 40% cold
        const hotCount = Math.ceil(count * HOT_COLD_RATIO);
        const coldCount = count - hotCount;

        const hotPicks = shuffledHot.slice(0, hotCount);
        const coldPicks = shuffledCold.slice(0, coldCount);

        // Combine and ensure we don't exceed requested count
        const combined = [...hotPicks, ...coldPicks].slice(0, count);

        // Final shuffle to mix hot and cold
        return shuffleWithSeed(combined, seed + "-final");

    } catch (error) {
        console.error("Failed to fetch vocabulary seeds:", error);
        return [];
    }
};

/**
 * Get vocabulary seeds with fallback for users with few/no reviewed terms.
 * Falls back to any terms if Hot/Cold pools are empty.
 */
export const getVocabularySeedsWithFallback = async (
    uid: string,
    collectionName: string,
    count: number,
    seed: string
): Promise<string[]> => {
    // First try the smart Hot/Cold approach
    const smartSeeds = await getVocabularySeeds(uid, collectionName, count, seed);

    if (smartSeeds.length >= count) {
        return smartSeeds;
    }

    // Fallback: Just get any terms
    const remaining = count - smartSeeds.length;
    const termsRef = collection(db, "users", uid, collectionName);

    try {
        const fallbackQuery = query(
            termsRef,
            limit(remaining + smartSeeds.length) // Get extra to filter out duplicates
        );

        const snapshot = await getDocs(fallbackQuery);
        const allTerms = snapshot.docs
            .map(d => (d.data() as TermForSeeding).term)
            .filter(t => !smartSeeds.includes(t));

        const shuffled = shuffleWithSeed(allTerms, seed + "-fallback");
        const fallbackPicks = shuffled.slice(0, remaining);

        return [...smartSeeds, ...fallbackPicks];

    } catch (error) {
        console.error("Fallback vocabulary seed fetch failed:", error);
        return smartSeeds;
    }
};
