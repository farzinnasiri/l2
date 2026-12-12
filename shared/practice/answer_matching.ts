export type AnswerMatch = "exact" | "close" | "incorrect";

export function matchPracticeAnswer(attempt: string, expected: string): AnswerMatch {
    const normalizedAttempt = normalizeAnswer(attempt);
    const normalizedExpected = normalizeAnswer(expected);
    if (!normalizedAttempt) return "incorrect";
    if (normalizedAttempt === normalizedExpected) return "exact";

    if (normalizedExpected.normalize("NFD").replace(/\p{M}/gu, "") === normalizedAttempt) return "close";

    const distance = levenshteinDistance(normalizedAttempt, normalizedExpected);
    const maximumDistance = normalizedExpected.length <= 4
        ? 0
        : normalizedExpected.length <= 8
            ? 1
            : Math.min(3, Math.max(1, Math.floor(normalizedExpected.length * 0.1)));
    return distance <= maximumDistance ? "close" : "incorrect";
}

export function normalizeAnswer(value: string): string {
    return value
        .normalize("NFKC")
        .toLocaleLowerCase()
        .replace(/[’‘`]/g, "'")
        .replace(/[^\p{L}\p{N}'\s]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function levenshteinDistance(left: string, right: string): number {
    const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
    for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
        const current = [leftIndex];
        for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
            const substitutionCost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
            current[rightIndex] = Math.min(
                current[rightIndex - 1] + 1,
                previous[rightIndex] + 1,
                previous[rightIndex - 1] + substitutionCost,
            );
        }
        previous.splice(0, previous.length, ...current);
    }
    return previous[right.length];
}
