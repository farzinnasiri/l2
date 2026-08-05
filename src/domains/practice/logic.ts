import type { Term } from "@/domains/vocabulary/model";
import { shuffleDeterministically } from "@/domains/practice/deterministic-shuffle";
import { canMaskTermInContext } from "@/domains/practice/recall";
import {
    createSentenceScramblePrompt,
    type SentenceScramblePrompt,
    type SentenceScrambleVariation,
} from "@/domains/practice/sentence-scramble";

type RecallTaskType = 'context-inference' | 'meaning-recall';
export type AudioRecallResponse = 'typing' | 'scramble';

interface PracticeTaskBase {
    id: string;
    term: Term;
    meaningIndex: number; // Which meaning we are testing
}

export type PracticeTask =
    | (PracticeTaskBase & {
        type: RecallTaskType;
        options?: string[];  // Recall choices, including the correct term.
    })
    | (PracticeTaskBase & {
        type: 'sentence-scramble';
        prompt: SentenceScramblePrompt;
        variation: SentenceScrambleVariation;
    })
    | (PracticeTaskBase & {
        type: 'audio-recall';
        audioText: string;
        response: AudioRecallResponse;
        prompt?: SentenceScramblePrompt;
    });

export type TaskType = PracticeTask["type"];

export interface PracticeTaskEvidence {
    success: boolean;
    peeked: boolean;
    usedOptions?: boolean;
    skipped?: boolean;
    mistakeCount?: number;
}

export function generateTasks(terms: Term[], sessionSeed: string): PracticeTask[] {
    const tasks: PracticeTask[] = [];

    const longSession = terms.length >= 10;
    const secondTaskVariations = longSession
        ? shuffleDeterministically<SentenceScrambleVariation | 'audio-scramble'>(
            ['guided', 'free', 'audio-scramble'],
            `${sessionSeed}:second-task-variations`,
        )
        : shuffleDeterministically<SentenceScrambleVariation>(
            ['guided', 'free'],
            `${sessionSeed}:second-task-variations`,
        );

    terms.forEach((term, termIndex) => {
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
        const firstMeaning = term.meanings[m1];
        const useAudioTyping = longSession ? termIndex % 3 === 0 : termIndex === 0;
        tasks.push(useAudioTyping ? {
            id: `${term.id}-1`,
            term,
            meaningIndex: m1,
            type: 'audio-recall',
            audioText: firstMeaning.contextPhrase?.trim() || term.term,
            response: 'typing',
        } : {
            id: `${term.id}-1`,
            term,
            meaningIndex: m1,
            type: contextualMeanings.length > 0 && canMaskTermInContext(
                firstMeaning.contextPhrase || "",
                term.term,
            ) ? 'context-inference' : 'meaning-recall'
        });
        const secondMeaning = term.meanings[m2];
        const sentencePrompt = secondMeaning.contextPhrase
            ? createSentenceScramblePrompt(secondMeaning.contextPhrase, term.term)
            : null;

        const secondVariation = secondTaskVariations[termIndex % secondTaskVariations.length];
        tasks.push({
            id: `${term.id}-2`,
            term,
            meaningIndex: m2,
            ...(sentencePrompt
                ? secondVariation === 'audio-scramble'
                    ? {
                        type: 'audio-recall' as const,
                        audioText: secondMeaning.contextPhrase!.trim(),
                        response: 'scramble' as const,
                        prompt: sentencePrompt,
                    }
                    : {
                        type: 'sentence-scramble' as const,
                        prompt: sentencePrompt,
                        variation: secondVariation,
                    }
                : { type: 'meaning-recall' as const }),
        });
    });

    return shuffleDeterministically(tasks, `${sessionSeed}:tasks`);
}

export function practiceTaskVariation(task: PracticeTask): string {
    if (task.type === 'sentence-scramble') return task.variation;
    if (task.type === 'audio-recall') return task.response;
    return task.type === 'context-inference' ? 'context' : 'meaning';
}
