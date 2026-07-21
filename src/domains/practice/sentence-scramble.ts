import { shuffleDeterministically } from "@/domains/practice/deterministic-shuffle";
import { findExactTermRange } from "@/domains/practice/recall";

const MAX_SCRAMBLE_WORDS = 12;

export interface SentenceScramblePrompt {
    answerWords: string[];
    hasLeadingOmission: boolean;
    hasTrailingOmission: boolean;
}

export interface SentenceScrambleToken {
    id: string;
    text: string;
}

export type SentenceScramblePhase = "answering" | "settling" | "feedback";

export interface SentenceScrambleState {
    answerWords: string[];
    remainingTokens: SentenceScrambleToken[];
    placedTokens: SentenceScrambleToken[];
    phase: SentenceScramblePhase;
    success: boolean | null;
    hintRevealed: boolean;
    mistakeVersion: number;
    mistakeVisible: boolean;
}

export type SentenceScrambleAction =
    | { type: "select"; tokenId: string }
    | { type: "reveal-hint" }
    | { type: "give-up" }
    | { type: "show-feedback" }
    | { type: "clear-mistake"; version: number };

export function createSentenceScramblePrompt(
    sentence: string,
    term: string,
): SentenceScramblePrompt | null {
    const targetRange = findExactTermRange(sentence, term);
    if (!targetRange) return null;

    const wordMatches = [...sentence.matchAll(/\S+/g)];
    const targetStart = wordMatches.findIndex((match) => (
        match.index <= targetRange.start && match.index + match[0].length > targetRange.start
    ));
    const targetEnd = wordMatches.findLastIndex((match) => (
        match.index < targetRange.end && match.index + match[0].length >= targetRange.end
    ));
    if (targetStart === -1 || targetEnd === -1) return null;

    const targetWordCount = targetEnd - targetStart + 1;
    if (targetWordCount > MAX_SCRAMBLE_WORDS) return null;

    const answerWordCount = Math.min(MAX_SCRAMBLE_WORDS, wordMatches.length);
    const surroundingWordCount = answerWordCount - targetWordCount;
    const idealStart = targetStart - Math.floor(surroundingWordCount / 2);
    const start = Math.max(0, Math.min(idealStart, wordMatches.length - answerWordCount));
    const end = start + answerWordCount;

    return {
        answerWords: wordMatches.slice(start, end).map((match) => match[0]),
        hasLeadingOmission: start > 0,
        hasTrailingOmission: end < wordMatches.length,
    };
}

export function createSentenceScrambleState(
    answerWords: string[],
    taskId: string,
): SentenceScrambleState {
    const tokens = answerWords.map((text, index) => ({
        id: `${taskId}:${index}`,
        text,
    }));

    return {
        answerWords,
        remainingTokens: shuffleDeterministically(tokens, taskId),
        placedTokens: [],
        phase: "answering",
        success: null,
        hintRevealed: false,
        mistakeVersion: 0,
        mistakeVisible: false,
    };
}

export function reduceSentenceScramble(
    state: SentenceScrambleState,
    action: SentenceScrambleAction,
): SentenceScrambleState {
    switch (action.type) {
        case "select": {
            if (state.phase !== "answering") return state;

            const selectedToken = state.remainingTokens.find((token) => token.id === action.tokenId);
            if (!selectedToken) return state;

            const expectedWord = state.answerWords[state.placedTokens.length];
            if (selectedToken.text !== expectedWord) {
                return {
                    ...state,
                    mistakeVersion: state.mistakeVersion + 1,
                    mistakeVisible: true,
                };
            }

            const placedTokens = [...state.placedTokens, selectedToken];
            const isComplete = placedTokens.length === state.answerWords.length;

            return {
                ...state,
                placedTokens,
                remainingTokens: state.remainingTokens.filter((token) => token.id !== selectedToken.id),
                phase: isComplete ? "settling" : "answering",
                success: isComplete ? true : null,
                mistakeVisible: false,
            };
        }
        case "reveal-hint":
            return state.hintRevealed ? state : { ...state, hintRevealed: true };
        case "give-up":
            return state.phase === "answering"
                ? { ...state, phase: "feedback", success: false, mistakeVisible: false }
                : state;
        case "show-feedback":
            return state.phase === "settling" ? { ...state, phase: "feedback" } : state;
        case "clear-mistake":
            return state.mistakeVersion === action.version
                ? { ...state, mistakeVisible: false }
                : state;
    }
}
