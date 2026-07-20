import { INTEREST_AREA_LABELS } from "@/domains/learning-profile/profile-options";
import {
    interestById,
    MAX_DIGEST_INTERESTS,
} from "@/domains/learning-profile/interests";

export type ResolvedDigestInterest = {
    id: string;
    label: string;
    emoji: string;
    source: "interest" | "legacy_domain" | "fallback";
};

export function normalizeDigestInterestIds(ids: readonly string[] | undefined): string[] {
    const normalized: string[] = [];
    const seen = new Set<string>();

    for (const id of ids ?? []) {
        if (seen.has(id) || !interestById(id)) continue;
        seen.add(id);
        normalized.push(id);
        if (normalized.length === MAX_DIGEST_INTERESTS) break;
    }

    return normalized;
}

export function resolveDigestInterests(
    interestIds: readonly string[] | undefined,
    legacyDomainIds: readonly string[] | undefined,
): ResolvedDigestInterest[] {
    const interests = normalizeDigestInterestIds(interestIds)
        .map((id) => interestById(id))
        .filter((interest): interest is NonNullable<typeof interest> => !!interest)
        .map((interest) => ({ ...interest, source: "interest" as const }));
    if (interests.length > 0) return interests;

    const seen = new Set<string>();
    const legacy = (legacyDomainIds ?? []).flatMap((id) => {
        if (seen.has(id)) return [];
        const domain = INTEREST_AREA_LABELS[id];
        if (!domain) return [];
        seen.add(id);
        return [{ id, label: domain.label, emoji: domain.icon, source: "legacy_domain" as const }];
    });
    if (legacy.length > 0) return legacy;

    return [{
        id: "general",
        label: "General culture & current events",
        emoji: "🌐",
        source: "fallback",
    }];
}

function dayOrdinal(date: string): number {
    const [year, month, day] = date.split("-").map(Number);
    if (!year || !month || !day) return 0;
    return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function planDigestInterests(input: {
    interestIds: readonly string[] | undefined;
    legacyDomainIds: readonly string[] | undefined;
    date: string;
    count: number;
    recentInterestIds?: readonly string[];
}): ResolvedDigestInterest[] {
    const resolved = resolveDigestInterests(input.interestIds, input.legacyDomainIds);
    const start = dayOrdinal(input.date) % resolved.length;
    const rotated = [...resolved.slice(start), ...resolved.slice(0, start)];
    const recent = new Set(input.recentInterestIds ?? []);
    const ordered = [
        ...rotated.filter((interest) => !recent.has(interest.id)),
        ...rotated.filter((interest) => recent.has(interest.id)),
    ];

    return Array.from({ length: Math.max(0, input.count) }, (_, index) => ordered[index % ordered.length]);
}
