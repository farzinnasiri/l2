import { describe, expect, it } from "vitest";
import type { Doc, Id } from "../../_generated/dataModel";

import { selectPracticeTerms } from "./selection";

const NOW = Date.UTC(2026, 7, 5, 12);

function makeTerm(index: number, overrides: Partial<Doc<"terms">> = {}): Doc<"terms"> {
  return {
    _id: `term-${index}` as Id<"terms">,
    _creationTime: index,
    learningProfileId: "profile" as Id<"learningProfiles">,
    language: "it",
    term: `term${index}`,
    termLower: `term${index}`,
    meanings: [{ translation: `meaning ${index}`, examples: [] }],
    favorite: false,
    status: 0,
    reviewCount: 0,
    lastReviewedAt: null,
    createdAt: NOW - index,
    updatedAt: NOW - index,
    ...overrides,
  };
}

describe("smart practice selection", () => {
  it("eventually covers every eligible term across repeated sessions", () => {
    let terms = Array.from({ length: 300 }, (_, index) => makeTerm(index));
    const covered = new Set<string>();

    for (let session = 0; session < 40; session += 1) {
      const selected = selectPracticeTerms(terms, 10, "smart", NOW);
      for (const term of selected) covered.add(term._id);
      const selectedIds = new Set(selected.map((term) => term._id));
      terms = terms.map((term) => selectedIds.has(term._id)
        ? { ...term, lastReviewedAt: NOW, lastReviewOutcome: "promote" as const }
        : term);
    }

    expect(covered.size).toBe(300);
  });

  it("eventually masters the whole library when an oracle always succeeds", () => {
    let terms = Array.from({ length: 60 }, (_, index) => makeTerm(index));

    for (let day = 0; day < 500 && terms.some((term) => term.status < 4); day += 1) {
      const sessionNow = NOW + day * 86_400_000;
      const selected = selectPracticeTerms(terms, 10, "smart", sessionNow);
      const selectedIds = new Set(selected.map((term) => term._id));
      terms = terms.map((term) => selectedIds.has(term._id)
        ? {
            ...term,
            status: Math.min(4, term.status + 1) as 0 | 1 | 2 | 3 | 4,
            reviewCount: term.reviewCount + 1,
            lastReviewedAt: sessionNow,
            lastReviewOutcome: "promote" as const,
          }
        : term);
    }

    expect(terms.every((term) => term.status === 4)).toBe(true);
  });

  it("returns a missed term sooner while keeping a successful term in cooldown", () => {
    const twoHoursAgo = NOW - 2 * 60 * 60 * 1000;
    const missed = makeTerm(1, { lastReviewedAt: twoHoursAgo, lastReviewOutcome: "review" });
    const successful = makeTerm(2, { lastReviewedAt: twoHoursAgo, lastReviewOutcome: "promote" });

    const selected = selectPracticeTerms([missed, successful], 5, "smart", NOW);

    expect(selected.map((term) => term._id)).toEqual([missed._id]);
  });
});
