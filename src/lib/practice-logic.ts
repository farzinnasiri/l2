import { Term, TermMeaning } from "@/types";
import { GoogleGenAI, Type } from "@google/genai";

// Configurable constants
export const SESSION_SIZE = 10;
export const TASKS_PER_TERM = 2;
export const SRS_INTERVALS = [0, 1, 3, 7, 30]; // Days for levels 0, 1, 2, 3, 4

export type TaskType = 'context-inference' | 'sentence-scramble';

export interface PracticeTask {
    id: string;
    term: Term;
    meaningIndex: number; // Which meaning we are testing
    type: TaskType;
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
 * Selection Logic:
 * Overdue (40%): Terms at Level 1-4 that are due for review.
 * The i+1 Bridge (30%): Terms that appear in the context sentences of other selected terms.
 * New Blood (30%): New terms (Level 0).
 */
export function selectSessionTerms(allTerms: Term[], sessionSize: number = SESSION_SIZE): Term[] {
    if (allTerms.length === 0) return [];

    const now = new Date();

    // 1. Categorize terms
    const level0 = allTerms.filter(t => t.status === 0);
    const regular = allTerms.filter(t => t.status > 0 && t.status < 4);
    const mastered = allTerms.filter(t => t.status >= 4);

    const isOverdue = (t: Term) => {
        if (!t.lastReviewedAt) return true;
        const lastDate = (t.lastReviewedAt as any).toDate ? (t.lastReviewedAt as any).toDate() : new Date(t.lastReviewedAt as any);
        const diffDays = (now.getTime() - lastDate.getTime()) / (1000 * 3600 * 24);

        // Level 4 (Mastered) appears only once every 30 days
        const interval = t.status >= 4 ? 30 : (SRS_INTERVALS[t.status] || 0);
        return diffDays >= interval;
    };

    const overdue = regular.filter(isOverdue);

    // 2. Selection targets
    let targetNew = Math.floor(sessionSize * 0.3);
    let targetOverdue = Math.floor(sessionSize * 0.4);
    let targetBridge = sessionSize - targetNew - targetOverdue;

    // 3. Pick New Blood
    const selectedNew = shuffle(level0).slice(0, targetNew);

    // 4. Pick Overdue
    const selectedOverdue = shuffle(overdue).slice(0, targetOverdue);

    // 5. Pick Bridge (Thematic Clusters)
    // We look for terms Y that appear in the context sentences of already selected terms X
    const currentSelectedIds = new Set([...selectedNew, ...selectedOverdue].map(t => t.id));
    const bridgeCandidates: Term[] = [];

    const alreadySelected = [...selectedNew, ...selectedOverdue];
    const candidatePool = allTerms.filter(t => !currentSelectedIds.has(t.id));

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

    const selectedBridge = shuffle([...new Set(bridgeCandidates)]).slice(0, targetBridge);

    // 6. Combine and Fill
    let finalSelection = [...selectedNew, ...selectedOverdue, ...selectedBridge];

    // If we don't have enough, fill with random terms (prioritizing overdue > level0 > mastered)
    if (finalSelection.length < sessionSize) {
        const remainingPool = allTerms.filter(t => !finalSelection.find(fs => fs.id === t.id));
        const filler = shuffle(remainingPool).slice(0, sessionSize - finalSelection.length);
        finalSelection = [...finalSelection, ...filler];
    }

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
        model: "gemini-flash-lite-latest",
        contents: prompt,
        config: {
            responseMimeType: "application/json"
        }
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    return JSON.parse(resultText) as TermMeaning;
}
