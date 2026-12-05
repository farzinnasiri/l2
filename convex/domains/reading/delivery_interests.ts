import {
    interestById,
    MAX_READING_INTERESTS,
} from "../../../shared/learning-profile/interest_catalog";

export function normalizeDeliveryInterestIds(ids: readonly string[] | undefined): string[] {
    const normalized: string[] = [];
    const seen = new Set<string>();

    for (const id of ids ?? []) {
        if (seen.has(id) || !interestById(id)) continue;
        seen.add(id);
        normalized.push(id);
        if (normalized.length === MAX_READING_INTERESTS) break;
    }

    return normalized;
}
