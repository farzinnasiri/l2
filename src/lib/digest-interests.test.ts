import { describe, expect, it } from "vitest";
import {
  MAX_DIGEST_INTERESTS,
  INTEREST_CATEGORIES,
  interestById,
} from "@/domains/learning-profile/interests";
import {
  normalizeDigestInterestIds,
  planDigestInterests,
  resolveDigestInterests,
} from "@/lib/digest-interests";

describe("digest interest catalogue", () => {
  it("offers a large categorized catalogue with an emoji on every choice", () => {
    const items = INTEREST_CATEGORIES.flatMap((category) => category.items);

    expect(INTEREST_CATEGORIES.length).toBeGreaterThanOrEqual(10);
    expect(items.length).toBeGreaterThanOrEqual(100);
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    expect(INTEREST_CATEGORIES.every((category) => category.emoji.length > 0)).toBe(true);
    expect(items.every((item) => item.emoji.length > 0)).toBe(true);
  });

  it("normalizes saved IDs without allowing more than fifteen", () => {
    const available = INTEREST_CATEGORIES.flatMap((category) => category.items).map((item) => item.id);
    const input = [available[0], available[0], "unknown-interest", ...available.slice(1, 20)];

    expect(normalizeDigestInterestIds(input)).toEqual(available.slice(0, MAX_DIGEST_INTERESTS));
  });

  it("resolves precise interests before legacy domains", () => {
    expect(resolveDigestInterests(["formula_one", "physics"], ["news_events"])).toEqual([
      { id: "formula_one", label: "Formula One", emoji: "🏎️", source: "interest" },
      { id: "physics", label: "Physics", emoji: "⚛️", source: "interest" },
    ]);
  });

  it("adapts legacy domains when no precise interests exist", () => {
    expect(resolveDigestInterests([], ["news_events", "science"])).toEqual([
      { id: "news_events", label: "News & Current Events", emoji: "📰", source: "legacy_domain" },
      { id: "science", label: "Science & Explanation", emoji: "🔬", source: "legacy_domain" },
    ]);
  });

  it("rotates the starting interest across dates instead of starving later choices", () => {
    const ids = ["formula_one", "physics", "geopolitics", "politics"];

    expect(planDigestInterests({ interestIds: ids, legacyDomainIds: [], date: "1970-01-01", count: 2 }).map((item) => item.id))
      .toEqual(["formula_one", "physics"]);
    expect(planDigestInterests({ interestIds: ids, legacyDomainIds: [], date: "1970-01-02", count: 2 }).map((item) => item.id))
      .toEqual(["physics", "geopolitics"]);
    expect(planDigestInterests({ interestIds: ids, legacyDomainIds: [], date: "1970-01-03", count: 2 }).map((item) => item.id))
      .toEqual(["geopolitics", "politics"]);
  });

  it("keeps recently used interests behind unused choices", () => {
    const plan = planDigestInterests({
      interestIds: ["formula_one", "physics", "geopolitics"],
      legacyDomainIds: [],
      date: "1970-01-01",
      count: 2,
      recentInterestIds: ["formula_one"],
    });

    expect(plan.map((item) => item.id)).toEqual(["physics", "geopolitics"]);
    expect(interestById("formula_one")?.label).toBe("Formula One");
  });
});
