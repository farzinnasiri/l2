import type { Term } from "@/types";
import { PRACTICE_CONFIG, PRACTICE_MODES, PracticeMode } from "@/constants/practice-config";

// Export constants for backward compatibility
export const SESSION_SIZE = PRACTICE_CONFIG.SESSION_MODES.STANDARD;
export const TASKS_PER_TERM = PRACTICE_CONFIG.TASKS_PER_TERM;
export const SRS_INTERVALS = PRACTICE_CONFIG.SRS_INTERVALS;

export type TaskType = 'context-inference' | 'sentence-scramble';

export interface PracticeTask {
    id: string;
    term: Term;
    meaningIndex: number; // Which meaning we are testing
    type: TaskType;
    options?: string[];  // 4 options for context-inference (index 0 = correct answer)
}

export interface SessionStats {
    totalTasks: number;
    completedTasks: number;
    correctCount: number;
    peekCount: number;
    promotedTerms: string[]; // IDs of terms that went up a level
    toughTerms: string[]; // IDs of terms where user peeked or failed
}

function dateFromTimestamp(timestamp: number | null): Date | null {
    return timestamp === null ? null : new Date(timestamp);
}

function applyCooldownFilter(terms: Term[]): Term[] {
    const now = new Date();
    return terms.filter(t => {
        const lastReview = dateFromTimestamp(t.lastReviewedAt);
        if (!lastReview) return true;

        const hoursSince = (now.getTime() - lastReview.getTime()) / (1000 * 3600);
        return hoursSince >= PRACTICE_CONFIG.COOLDOWN_HOURS;
    });
}

function isFreshlyAdded(term: Term): boolean {
    const now = new Date();
    const created = dateFromTimestamp(term.createdAt);
    if (!created) return false;

    const hoursSince = (now.getTime() - created.getTime()) / (1000 * 3600);
    return hoursSince <= PRACTICE_CONFIG.FRESH_WINDOW_HOURS;
}

/**
 * Selection Logic (Updated with Mode Support):
 * - Cooldown Filter: Excludes terms reviewed in last 12 hours (applied to all modes)
 * - Modes:
 *   - SMART (Default): Convergent SRS algorithm with pool distribution
 *   - NEWEST: Prioritize recently added terms (sorted by createdAt desc)
 *   - HARDEST: Prioritize struggling terms (high reviewCount, low status)
 *   - RANDOM: Pure shuffle of all eligible terms
 */
export function selectSessionTerms(
    allTerms: Term[],
    sessionSize: number = SESSION_SIZE,
    mode: PracticeMode = PRACTICE_MODES.SMART
): Term[] {
    if (allTerms.length === 0) return [];

    // 1. Apply cooldown filter to prevent immediate reappearance
    const eligible = applyCooldownFilter(allTerms);

    // 2. Dispatch to mode-specific selection
    switch (mode) {
        case PRACTICE_MODES.NEWEST:
            return selectNewestTerms(eligible, sessionSize);
        case PRACTICE_MODES.HARDEST:
            return selectHardestTerms(eligible, sessionSize);
        case PRACTICE_MODES.RANDOM:
            return selectRandomTerms(eligible, sessionSize);
        case PRACTICE_MODES.SMART:
        default:
            return selectSmartTerms(eligible, sessionSize);
    }
}

/**
 * NEWEST Mode: Prioritize recently added terms
 * Sorted by createdAt descending, backfill with random if not enough.
 */
function selectNewestTerms(eligible: Term[], sessionSize: number): Term[] {
    const sorted = [...eligible].sort((a, b) => {
        const aDate = dateFromTimestamp(a.createdAt);
        const bDate = dateFromTimestamp(b.createdAt);
        if (!aDate || !bDate) return 0;

        return bDate.getTime() - aDate.getTime(); // Descending (newest first)
    });
    return sorted.slice(0, sessionSize);
}

/**
 * HARDEST Mode: Prioritize struggling terms
 * High reviewCount but low status = user is struggling with these.
 */
function selectHardestTerms(eligible: Term[], sessionSize: number): Term[] {
    // Calculate "struggle score": reviewCount / (status + 1)
    // Higher score = more reviews needed per level = struggling
    const withScore = eligible.map(t => ({
        term: t,
        score: t.reviewCount / (t.status + 1)
    }));
    const sorted = withScore.sort((a, b) => b.score - a.score); // Descending
    return sorted.slice(0, sessionSize).map(x => x.term);
}

/**
 * RANDOM Mode: Pure shuffle, respecting cooldowns
 */
function selectRandomTerms(eligible: Term[], sessionSize: number): Term[] {
    return shuffle(eligible).slice(0, sessionSize);
}

/**
 * SMART Mode: Original convergent SRS algorithm
 * Pool Distribution (converges over 10-20 sessions):
 *   - 40% Overdue: Terms due for review based on SRS intervals
 *   - 20% Fresh Adds: Level 0 terms added in last 48 hours
 *   - 20% Bridge: Terms appearing in context of selected terms
 *   - 10% Stale New: Older level 0 terms
 *   - 10% Backfill: Priority-based fill from remaining terms
 */
function selectSmartTerms(eligible: Term[], sessionSize: number): Term[] {
    const now = new Date();

    // Helper: Check if term is overdue based on SRS interval
    const isOverdue = (t: Term) => {
        const lastDate = dateFromTimestamp(t.lastReviewedAt);
        if (!lastDate) return true;

        const diffDays = (now.getTime() - lastDate.getTime()) / (1000 * 3600 * 24);
        const interval = t.status >= 4 ? 30 : (PRACTICE_CONFIG.SRS_INTERVALS[t.status] || 0);
        return diffDays >= interval;
    };

    // Categorize eligible terms into pools
    const pools = {
        overdue: eligible.filter(t => t.status > 0 && isOverdue(t)),
        freshAdds: eligible.filter(t => t.status === 0 && isFreshlyAdded(t)),
        staleNew: eligible.filter(t => t.status === 0 && !isFreshlyAdded(t)),
    };

    // Calculate initial allocations using Math.floor()
    const allocations = {
        overdue: Math.floor(sessionSize * PRACTICE_CONFIG.POOL_WEIGHTS.OVERDUE),
        freshAdds: Math.floor(sessionSize * PRACTICE_CONFIG.POOL_WEIGHTS.FRESH_ADDS),
        bridge: Math.floor(sessionSize * PRACTICE_CONFIG.POOL_WEIGHTS.BRIDGE),
        staleNew: Math.floor(sessionSize * PRACTICE_CONFIG.POOL_WEIGHTS.STALE_NEW),
    };

    // Select from each pool (shuffle + slice)
    const selectedOverdue = shuffle(pools.overdue).slice(0, allocations.overdue);
    const selectedFreshAdds = shuffle(pools.freshAdds).slice(0, allocations.freshAdds);
    const selectedStaleNew = shuffle(pools.staleNew).slice(0, allocations.staleNew);

    // Build bridge pool from context phrases of already selected terms
    const currentSelectedIds = new Set([
        ...selectedOverdue,
        ...selectedFreshAdds,
        ...selectedStaleNew
    ].map(t => t.id));

    const bridgeCandidates: Term[] = [];
    const alreadySelected = [...selectedOverdue, ...selectedFreshAdds, ...selectedStaleNew];
    const candidatePool = eligible.filter(t => !currentSelectedIds.has(t.id));

    alreadySelected.forEach(selected => {
        selected.meanings.forEach(m => {
            const context = m.contextPhrase?.toLowerCase() || "";
            candidatePool.forEach(candidate => {
                if (context.includes(candidate.term.toLowerCase())) {
                    bridgeCandidates.push(candidate);
                }
            });
        });
    });

    const selectedBridge = shuffle([...new Set(bridgeCandidates)]).slice(0, allocations.bridge);

    // Combine all selected terms
    let finalSelection = [
        ...selectedOverdue,
        ...selectedFreshAdds,
        ...selectedBridge,
        ...selectedStaleNew
    ];

    // Calculate remaining slots and backfill
    const remainingSlots = sessionSize - finalSelection.length;

    if (remainingSlots > 0) {
        const alreadySelectedIds = new Set(finalSelection.map(t => t.id));
        const unused = eligible.filter(t => !alreadySelectedIds.has(t.id));

        // Backfill with remaining terms (priority: overdue > fresh > stale > random)
        const backfill = shuffle(unused).slice(0, remainingSlots);
        finalSelection = [...finalSelection, ...backfill];
    }

    // Final shuffle and return exact session size
    return shuffle(finalSelection).slice(0, sessionSize);
}


export function generateTasks(terms: Term[]): PracticeTask[] {
    const tasks: PracticeTask[] = [];

    terms.forEach(term => {
        // Filter meanings that have context phrases
        const contextualMeanings = term.meanings
            .map((m, i) => ({ ...m, originalIndex: i }))
            .filter(m => !!m.contextPhrase);

        // If we have context, pick two (potentially different) meanings.
        // If not, fallback to the first meaning.
        let m1: number, m2: number;

        if (contextualMeanings.length > 0) {
            const shuffled = shuffle(contextualMeanings);
            m1 = shuffled[0].originalIndex;
            // Use second meaning if exists, otherwise same as first
            m2 = (shuffled[1] || shuffled[0]).originalIndex;
        } else {
            m1 = 0;
            m2 = 0;
        }

        // Add two tasks for this term using the chosen meanings
        tasks.push({
            id: `${term.id}-1`,
            term,
            meaningIndex: m1,
            type: 'context-inference'
        });
        tasks.push({
            id: `${term.id}-2`,
            term,
            meaningIndex: m2,
            type: 'sentence-scramble'
        });
    });

    return shuffle(tasks);
}

function shuffle<T>(array: T[]): T[] {
    return [...array].sort(() => Math.random() - 0.5);
}
