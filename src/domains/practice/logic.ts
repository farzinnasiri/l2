import type { Term } from "@/domains/vocabulary/model";
import { shuffleDeterministically } from "@/domains/practice/deterministic-shuffle";
import { canMaskTermInContext } from "@/domains/practice/recall";

export type TaskType = 'context-inference' | 'meaning-recall' | 'sentence-scramble';

export interface PracticeTask {
    id: string;
    term: Term;
    meaningIndex: number; // Which meaning we are testing
    type: TaskType;
    options?: string[];  // Recall choices, including the correct term.
}

export interface PracticeTermResult {
    termId: string;
    previousLevel: 0 | 1 | 2 | 3 | 4;
    nextLevel: 0 | 1 | 2 | 3 | 4;
    promoted: boolean;
    needsReview: boolean;
    sessionCompleted: boolean;
}

export interface PracticeTaskEvidence {
    success: boolean;
    peeked: boolean;
}

export function generateTasks(terms: Term[], sessionSeed: string): PracticeTask[] {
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
            const shuffled = shuffleDeterministically(contextualMeanings, `${sessionSeed}:${term.id}:meanings`);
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
            type: contextualMeanings.length > 0 && canMaskTermInContext(
                term.meanings[m1].contextPhrase || "",
                term.term,
            ) ? 'context-inference' : 'meaning-recall'
        });
        tasks.push({
            id: `${term.id}-2`,
            term,
            meaningIndex: m2,
            type: 'sentence-scramble'
        });
    });

    return shuffleDeterministically(tasks, `${sessionSeed}:tasks`);
}
