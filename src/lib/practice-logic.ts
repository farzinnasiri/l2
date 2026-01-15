import { Term, TermMeaning } from "@/types";
import { GoogleGenAI, Type } from "@google/genai";
import { createWideEvent } from "@/lib/wide-events";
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

/**
 * Helper: Apply session cooldown filter
 * Excludes terms reviewed within COOLDOWN_HOURS to prevent repetition
 */
function applyCooldownFilter(terms: Term[]): Term[] {
    const now = new Date();
    return terms.filter(t => {
        if (!t.lastReviewedAt) return true; // Never reviewed = eligible
        const lastReview = (t.lastReviewedAt as any).toDate
            ? (t.lastReviewedAt as any).toDate()
            : new Date(t.lastReviewedAt as any);
        const hoursSince = (now.getTime() - lastReview.getTime()) / (1000 * 3600);
        return hoursSince >= PRACTICE_CONFIG.COOLDOWN_HOURS;
    });
}

/**
 * Helper: Check if a term was freshly added
 */
function isFreshlyAdded(term: Term): boolean {
    const now = new Date();
    const created = (term.createdAt as any).toDate
        ? (term.createdAt as any).toDate()
        : new Date(term.createdAt as any);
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
        const aDate = (a.createdAt as any).toDate ? (a.createdAt as any).toDate() : new Date(a.createdAt as any);
        const bDate = (b.createdAt as any).toDate ? (b.createdAt as any).toDate() : new Date(b.createdAt as any);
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
        if (!t.lastReviewedAt) return true;
        const lastDate = (t.lastReviewedAt as any).toDate
            ? (t.lastReviewedAt as any).toDate()
            : new Date(t.lastReviewedAt as any);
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

/**
 * Generate 3 distractor options for a context-inference task.
 * Returns shuffled array of 4 options (correct answer + 3 distractors).
 */
async function generateDistractors(
    correctTerm: string,
    contextPhrase: string,
    language: string = "Italian"
): Promise<string[]> {
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    const ai = new GoogleGenAI({ apiKey: apiKey! });

    const prompt = `You are helping create a language learning quiz. Given a sentence with a missing word, generate 3 plausible but INCORRECT alternative words.

Language: ${language}
Sentence: "${contextPhrase}"
Correct word: "${correctTerm}"

Generate 3 distractor words that:
- Are real ${language} words
- Could grammatically fit in the sentence (same part of speech)
- Are clearly different in meaning from the correct word
- Are appropriate for language learners

Return ONLY a JSON array of exactly 3 strings, nothing else:
["word1", "word2", "word3"]`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.0-flash-lite",
            contents: prompt,
            config: {
                responseMimeType: "application/json"
            }
        });

        const resultText = response.text;
        if (!resultText) throw new Error("No response from AI");

        const distractors = JSON.parse(resultText) as string[];

        // Combine correct answer with distractors and shuffle
        const allOptions = [correctTerm, ...distractors.slice(0, 3)];
        return shuffle(allOptions);
    } catch (error) {
        console.error("Failed to generate distractors:", error);
        // Fallback: return just the correct answer with placeholder distractors
        return shuffle([correctTerm, "—", "—", "—"]);
    }
}

/**
 * Generate tasks with pre-generated multiple choice options for context-inference tasks.
 * This is async because it calls Gemini to generate distractors.
 */
export async function generateTasksWithOptions(terms: Term[], language: string = "Italian"): Promise<PracticeTask[]> {
    // Create wide event for practice session initialization
    const wideEvent = createWideEvent('practice_session_start')
        .set('practice.terms_count', terms.length)
        .set('practice.language', language)
        .startTiming('task_generation');

    // Analyze term selection strategy with new pools
    const freshAddsCount = terms.filter(t => t.status === 0 && isFreshlyAdded(t)).length;
    const staleNewCount = terms.filter(t => t.status === 0 && !isFreshlyAdded(t)).length;
    const level0Count = freshAddsCount + staleNewCount;
    const levelMidCount = terms.filter(t => t.status > 0 && t.status < 4).length;
    const masteredCount = terms.filter(t => t.status >= 4).length;

    wideEvent
        .set('practice.selection.fresh_adds', freshAddsCount)
        .set('practice.selection.stale_new', staleNewCount)
        .set('practice.selection.level_0_total', level0Count)
        .set('practice.selection.mid_level', levelMidCount)
        .set('practice.selection.mastered', masteredCount)
        .set('practice.config.cooldown_hours', PRACTICE_CONFIG.COOLDOWN_HOURS)
        .set('practice.config.fresh_window_hours', PRACTICE_CONFIG.FRESH_WINDOW_HOURS);

    const tasks = generateTasks(terms);
    wideEvent.endTiming('task_generation');

    const contextInferenceTasks = tasks.filter(t => t.type === 'context-inference').length;
    wideEvent.set('practice.tasks.total', tasks.length);
    wideEvent.set('practice.tasks.context_inference', contextInferenceTasks);

    wideEvent.startTiming('distractor_generation');

    // Generate options for all context-inference tasks in parallel
    const optionsPromises = tasks.map(async (task) => {
        if (task.type === 'context-inference') {
            const meaning = task.term.meanings[task.meaningIndex];
            const contextPhrase = meaning.contextPhrase || "";

            if (contextPhrase) {
                const options = await generateDistractors(
                    task.term.term,
                    contextPhrase,
                    language
                );
                return { ...task, options };
            }
        }
        return task;
    });

    const result = await Promise.all(optionsPromises);

    wideEvent
        .endTiming('distractor_generation')
        .success()
        .emit();

    return result;
}

function shuffle<T>(array: T[]): T[] {
    return [...array].sort(() => Math.random() - 0.5);
}

/**
 * AI Generation fallback for missing context
 */
export async function generateContextIfNeeded(term: string, language: string): Promise<TermMeaning> {
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    const ai = new GoogleGenAI({ apiKey: apiKey! });

    const prompt = `
    Generate a simple, natural context sentence for the ${language} word "${term}".
    Return as JSON:
    {
        "grammaticalContext": "...",
        "translation": "...",
        "contextPhrase": "...",
        "contextTranslation": "..."
    }
    `;

    const response = await ai.models.generateContent({
        model: "gemini-2.0-flash-lite",
        contents: prompt,
        config: {
            responseMimeType: "application/json"
        }
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    return JSON.parse(resultText) as TermMeaning;
}

