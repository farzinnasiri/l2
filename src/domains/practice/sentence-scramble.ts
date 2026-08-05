import { shuffleDeterministically } from "@/domains/practice/deterministic-shuffle";
import { findExactTermRange } from "@/domains/practice/recall";

export type SentenceScrambleVariation = "guided" | "free";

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
    variation: SentenceScrambleVariation;
    answerWords: string[];
    remainingTokens: SentenceScrambleToken[];
    placedTokens: SentenceScrambleToken[];
    phase: SentenceScramblePhase;
    success: boolean | null;
    mistakeVersion: number;
    mistakeVisible: boolean;
    rejectedTokenId: string | null;
    mistakeCount: number;
    maxMistakes: number;
}

export type SentenceScrambleAction =
    | { type: "select"; tokenId: string }
    | { type: "remove"; tokenId: string }
    | { type: "move"; tokenId: string; toIndex: number }
    | { type: "check" }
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
    variation: SentenceScrambleVariation,
): SentenceScrambleState {
    const tokens = answerWords.map((text, index) => ({
        id: `${taskId}:${index}`,
        text,
    }));

    return {
        variation,
        answerWords,
        remainingTokens: shuffleDeterministically(tokens, taskId),
        placedTokens: [],
        phase: "answering",
        success: null,
        mistakeVersion: 0,
        mistakeVisible: false,
        rejectedTokenId: null,
        mistakeCount: 0,
        maxMistakes: 3,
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

            if (state.variation === "free") {
                return {
                    ...state,
                    placedTokens: [...state.placedTokens, selectedToken],
                    remainingTokens: state.remainingTokens.filter((token) => token.id !== selectedToken.id),
                    mistakeVisible: false,
                    rejectedTokenId: null,
                };
            }

            const expectedWord = state.answerWords[state.placedTokens.length];
            if (selectedToken.text !== expectedWord) {
                const mistakeCount = state.mistakeCount + 1;
                return {
                    ...state,
                    mistakeVersion: state.mistakeVersion + 1,
                    mistakeVisible: true,
                    rejectedTokenId: selectedToken.id,
                    mistakeCount,
                    phase: mistakeCount >= state.maxMistakes ? "settling" : state.phase,
                    success: mistakeCount >= state.maxMistakes ? false : state.success,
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
                rejectedTokenId: null,
            };
        }
        case "remove": {
            if (state.phase !== "answering" || state.variation !== "free") return state;
            const token = state.placedTokens.find((candidate) => candidate.id === action.tokenId);
            if (!token) return state;
            return {
                ...state,
                placedTokens: state.placedTokens.filter((candidate) => candidate.id !== action.tokenId),
                remainingTokens: [...state.remainingTokens, token],
            };
        }
        case "move": {
            if (state.phase !== "answering" || state.variation !== "free") return state;
            const fromIndex = state.placedTokens.findIndex((token) => token.id === action.tokenId);
            if (fromIndex === -1) return state;

            const token = state.placedTokens[fromIndex];
            const placedTokens = state.placedTokens.filter((candidate) => candidate.id !== action.tokenId);
            const adjustedIndex = action.toIndex > fromIndex ? action.toIndex - 1 : action.toIndex;
            const insertionIndex = Math.max(0, Math.min(adjustedIndex, placedTokens.length));
            if (insertionIndex === fromIndex) return state;
            placedTokens.splice(insertionIndex, 0, token);

            return { ...state, placedTokens };
        }
        case "check": {
            if (
                state.phase !== "answering" ||
                state.variation !== "free" ||
                state.placedTokens.length !== state.answerWords.length
            ) return state;
            const success = state.placedTokens.every((token, index) => token.text === state.answerWords[index]);
            return {
                ...state,
                phase: "settling",
                success,
                mistakeCount: success ? state.mistakeCount : state.mistakeCount + 1,
            };
        }
        case "give-up":
            return state.phase === "answering"
                ? { ...state, phase: "feedback", success: false, mistakeVisible: false, rejectedTokenId: null }
                : state;
        case "show-feedback":
            return state.phase === "settling" ? { ...state, phase: "feedback" } : state;
        case "clear-mistake":
            return state.mistakeVersion === action.version
                ? { ...state, mistakeVisible: false, rejectedTokenId: null }
                : state;
    }
}
