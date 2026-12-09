import type { Term } from "../vocabulary/model";
import { shuffleDeterministically } from "./deterministic_shuffle";
import { canMaskTermInContext } from "./recall";
import {
    createSentenceScramblePrompt,
    type SentenceScramblePrompt,
    type SentenceScrambleVariation,
} from "./sentence_scramble";

type RecallTaskType = 'context-inference' | 'meaning-recall';
export type AudioRecallResponse = 'typing' | 'scramble';
export const TYPED_RECALL_FROM_LEVEL = 2;

interface PracticeTaskBase {
    id: string;
    term: Term;
    meaningIndex: number;
    exampleIndex: number;
}

export type PracticeTask =
    | (PracticeTaskBase & {
        type: RecallTaskType;
        response?: 'typing';
        options?: string[];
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
    recalled?: boolean;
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
        const contextualExamples = term.meanings.flatMap((meaning, meaningIndex) =>
            meaning.examples
                .map((example, exampleIndex) => ({ meaning, meaningIndex, example, exampleIndex }))
                .filter(({ example }) => example.text.trim()));

        let first: typeof contextualExamples[number] | undefined;
        let second: typeof contextualExamples[number] | undefined;

        if (contextualExamples.length > 0) {
            const shuffled = shuffleDeterministically(contextualExamples, `${sessionSeed}:${term.id}:examples`);
            first = shuffled[0];
            second = shuffled[1] || shuffled[0];
        }

        const firstMeaningIndex = first?.meaningIndex ?? 0;
        const firstExampleIndex = first?.exampleIndex ?? 0;
        const firstExample = first?.example;
        const typedRecall = term.status >= TYPED_RECALL_FROM_LEVEL;
        const useAudioTyping = !typedRecall && (longSession ? termIndex % 3 === 0 : termIndex === 0);
        tasks.push(useAudioTyping ? {
            id: `${term.id}-1`,
            term,
            meaningIndex: firstMeaningIndex,
            exampleIndex: firstExampleIndex,
            type: 'audio-recall',
            audioText: firstExample?.text.trim() || term.term,
            response: 'typing',
        } : {
            id: `${term.id}-1`,
            term,
            meaningIndex: firstMeaningIndex,
            exampleIndex: firstExampleIndex,
            type: firstExample && canMaskTermInContext(
                firstExample.text,
                term.term,
            ) ? 'context-inference' : 'meaning-recall',
            ...(typedRecall ? { response: 'typing' as const } : {}),
        });
        const secondMeaningIndex = second?.meaningIndex ?? 0;
        const secondExampleIndex = second?.exampleIndex ?? 0;
        const secondExample = second?.example;
        const sentencePrompt = secondExample?.text
            ? createSentenceScramblePrompt(secondExample.text, term.term)
            : null;

        const secondVariation = secondTaskVariations[termIndex % secondTaskVariations.length];
        tasks.push({
            id: `${term.id}-2`,
            term,
            meaningIndex: secondMeaningIndex,
            exampleIndex: secondExampleIndex,
            ...(sentencePrompt
                ? secondVariation === 'audio-scramble'
                    ? {
                        type: 'audio-recall' as const,
                        audioText: secondExample!.text.trim(),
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
    const kind = task.type === 'context-inference' ? 'context' : 'meaning';
    return task.response === 'typing' ? `${kind}-typing` : kind;
}

export function withRecallOptions(task: PracticeTask, distractors: string[]): PracticeTask {
    if (task.type !== "context-inference" && task.type !== "meaning-recall") return task;
    const correct = task.term.term.trim();
    const unique = new Map([[correct.toLocaleLowerCase(), correct]]);
    for (const candidate of distractors) {
        const text = candidate.trim();
        if (text && !/^[-–—]+$/.test(text) && !unique.has(text.toLocaleLowerCase())) {
            unique.set(text.toLocaleLowerCase(), text);
        }
    }
    if (unique.size > 1) {
        return { ...task, options: shuffleDeterministically([...unique.values()].slice(0, 4), `${task.id}:options`) };
    }
    if (task.response === "typing") return task;
    const example = task.term.meanings[task.meaningIndex].examples[task.exampleIndex];
    return {
        id: task.id,
        term: task.term,
        meaningIndex: task.meaningIndex,
        exampleIndex: task.exampleIndex,
        type: "audio-recall",
        audioText: example?.text.trim() || correct,
        response: "typing",
    };
}
