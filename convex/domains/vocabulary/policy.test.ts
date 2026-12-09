import { describe, expect, it } from "vitest";
import { nextSrsLevel } from "./policy";

const DAY = 86_400_000;
const now = 100 * DAY;

describe("honest vocabulary progress", () => {
  it("moves a due word up one level", () => {
    expect(nextSrsLevel({ level: 1, lastReviewedAt: now - DAY }, { outcome: "promote", recalled: false, reviewedAt: now }))
      .toEqual({ level: 2, held: null });
  });

  it("holds a word that is answered again before it is due", () => {
    expect(nextSrsLevel({ level: 2, lastReviewedAt: now - DAY }, { outcome: "promote", recalled: true, reviewedAt: now }))
      .toEqual({ level: 2, held: "not_due" });
  });

  it("needs typed recall to move past Practicing", () => {
    const due = { level: 2 as const, lastReviewedAt: now - 3 * DAY };
    expect(nextSrsLevel(due, { outcome: "promote", recalled: false, reviewedAt: now })).toEqual({ level: 2, held: "needs_recall" });
    expect(nextSrsLevel(due, { outcome: "promote", recalled: true, reviewedAt: now })).toEqual({ level: 3, held: null });
  });

  it("lets recognition carry a new word up to Practicing", () => {
    expect(nextSrsLevel({ level: 0, lastReviewedAt: null }, { outcome: "promote", recalled: false, reviewedAt: now }))
      .toEqual({ level: 1, held: null });
  });

  it("moves a missed word down one level, but not back to New", () => {
    const missed = { outcome: "review" as const, recalled: false, reviewedAt: now };
    expect(nextSrsLevel({ level: 4, lastReviewedAt: now - 40 * DAY }, missed)).toEqual({ level: 3, held: null });
    expect(nextSrsLevel({ level: 1, lastReviewedAt: now - DAY }, missed)).toEqual({ level: 1, held: null });
    expect(nextSrsLevel({ level: 0, lastReviewedAt: null }, missed)).toEqual({ level: 0, held: null });
  });

  it("takes at least eleven days of daily recall to master a word", () => {
    let current = { level: 0 as 0 | 1 | 2 | 3 | 4, lastReviewedAt: null as number | null };
    let masteredOn: number | null = null;
    for (let day = 0; day < 60 && masteredOn === null; day += 1) {
      const reviewedAt = now + day * DAY;
      const next = nextSrsLevel(current, { outcome: "promote", recalled: true, reviewedAt });
      current = { level: next.level, lastReviewedAt: next.held === "not_due" ? current.lastReviewedAt : reviewedAt };
      if (current.level === 4) masteredOn = day;
    }
    expect(masteredOn).toBe(11);
  });
});
