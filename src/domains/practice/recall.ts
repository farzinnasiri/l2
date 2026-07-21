export interface RecallPromptPart {
    text: string;
    isHidden: boolean;
}

export type RecallPrompt =
    | { kind: "context"; parts: RecallPromptPart[] }
    | { kind: "meaning"; parts: RecallPromptPart[]; translation: string };

interface RecallPromptInput {
    context?: string;
    term: string;
    translation: string;
}

export function canMaskTermInContext(sentence: string, term: string) {
    return findExactTermRange(sentence, term) !== null;
}

export function createRecallPrompt({ context, term, translation }: RecallPromptInput): RecallPrompt {
    const exactRange = context ? findExactTermRange(context, term) : null;
    if (context && exactRange) {
        return { kind: "context", parts: splitByMatch(context, exactRange.start, exactRange.end) };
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

function splitByMatch(sentence: string, matchStart: number, matchEnd: number): RecallPromptPart[] {
    return [
        { text: sentence.slice(0, matchStart), isHidden: false },
        { text: sentence.slice(matchStart, matchEnd), isHidden: true },
        { text: sentence.slice(matchEnd), isHidden: false },
    ].filter((part) => part.text.length > 0);
}

export function findExactTermRange(sentence: string, term: string) {
    const escaped = escapeRegExp(term.trim());
    if (!escaped) return null;
    const exactMatch = new RegExp(`(^|[^\\p{L}\\p{N}_])(${escaped})(?=$|[^\\p{L}\\p{N}_])`, "iu").exec(sentence);
    if (!exactMatch || exactMatch.index === undefined) return null;
    const prefixLength = exactMatch[1]?.length ?? 0;
    const start = exactMatch.index + prefixLength;
    return { start, end: start + exactMatch[2].length };
}
