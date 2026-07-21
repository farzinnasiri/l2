export interface ContextInferencePart {
    text: string;
    isHidden: boolean;
}

export type ContextInferencePrompt =
    | { kind: "context"; parts: ContextInferencePart[] }
    | { kind: "meaning"; parts: ContextInferencePart[]; translation: string };

export function createContextInferencePrompt(
    sentence: string,
    term: string,
    translation: string,
    contextTranslation?: string,
): ContextInferencePrompt {
    const exactRange = findExactTermRange(sentence, term);
    if (exactRange) {
        return { kind: "context", parts: splitByMatch(sentence, exactRange.start, exactRange.end) };
    }

    const alignedRange = findAlignedRange(sentence, contextTranslation, translation);
    if (alignedRange) {
        return { kind: "context", parts: splitByMatch(sentence, alignedRange.start, alignedRange.end) };
    }

    return {
        kind: "meaning",
        translation,
        parts: [{ text: term, isHidden: true }],
    };
}

function escapeRegExp(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function splitByMatch(sentence: string, matchStart: number, matchEnd: number): ContextInferencePart[] {
    return [
        { text: sentence.slice(0, matchStart), isHidden: false },
        { text: sentence.slice(matchStart, matchEnd), isHidden: true },
        { text: sentence.slice(matchEnd), isHidden: false },
    ].filter((part) => part.text.length > 0);
}

function findExactTermRange(sentence: string, term: string) {
    const escaped = escapeRegExp(term.trim());
    if (!escaped) return null;
    const exactMatch = new RegExp(`(^|[^\\p{L}\\p{N}_])(${escaped})(?=$|[^\\p{L}\\p{N}_])`, "iu").exec(sentence);
    if (!exactMatch || exactMatch.index === undefined) return null;
    const prefixLength = exactMatch[1]?.length ?? 0;
    const start = exactMatch.index + prefixLength;
    return { start, end: start + exactMatch[2].length };
}

function findAlignedRange(sentence: string, contextTranslation?: string, targetTranslation?: string) {
    if (!contextTranslation || !targetTranslation) return null;

    const sourceWords = Array.from(sentence.matchAll(/[\p{L}\p{N}'’]+/gu));
    const translationWords = contextTranslation.match(/[\p{L}\p{N}'’]+/gu) ?? [];
    const targetWordCount = Math.max(1, targetTranslation.match(/[\p{L}\p{N}'’]+/gu)?.length ?? 1);
    if (sourceWords.length === 0 || translationWords.length === 0) return null;

    const targetIndex = contextTranslation.toLocaleLowerCase().indexOf(targetTranslation.toLocaleLowerCase());
    const translationPrefix = targetIndex >= 0 ? contextTranslation.slice(0, targetIndex) : "";
    const wordsBeforeTarget = translationPrefix.match(/[\p{L}\p{N}'’]+/gu)?.length ?? 0;
    const sourceIndex = Math.min(sourceWords.length - 1, Math.max(0, wordsBeforeTarget));
    const sourceSpan = Math.min(sourceWords.length - sourceIndex, targetWordCount);
    const start = sourceWords[sourceIndex].index ?? 0;
    const lastWord = sourceWords[sourceIndex + sourceSpan - 1];
    const end = (lastWord.index ?? start) + lastWord[0].length;

    return { start, end };
}
