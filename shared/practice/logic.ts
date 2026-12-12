import type { Term } from "../vocabulary/model";
import {
    type SentenceScramblePrompt,
    type SentenceScrambleVariation,
} from "./sentence_scramble";

type RecallTaskType = 'context-inference' | 'meaning-recall';
export type AudioRecallResponse = 'typing' | 'scramble';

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

export function practiceTaskVariation(task: PracticeTask): string {
    if (task.type === 'sentence-scramble') return task.variation;
    if (task.type === 'audio-recall') return task.response;
    const kind = task.type === 'context-inference' ? 'context' : 'meaning';
    return task.response === 'typing' ? `${kind}-typing` : kind;
}

export function assessPracticeTerm(
    tasks: PracticeTask[],
    evidence: Record<string, PracticeTaskEvidence>,
) {
    const assessed = tasks
        .filter(task => task.type === "context-inference" || task.type === "meaning-recall"
            || (task.type === "audio-recall" && task.response === "typing" && task.audioText === task.term.term))
        .map(task => evidence[task.id])
        .filter(item => item && !item.skipped);
    if (!assessed.length) return { outcome: "unassessed", recalled: false, needsReview: false } as const;
    const clean = assessed.every(item => item.success && !item.peeked);
    return {
        outcome: clean ? "promote" : "review",
        recalled: assessed.some(item => item.recalled && item.success && !item.peeked),
        needsReview: !clean,
    } as const;
}
