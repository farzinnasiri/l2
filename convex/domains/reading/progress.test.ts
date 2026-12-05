import { describe, expect, it } from "vitest";
import { readingProgressChange } from "./progress";

describe("Reading progress", () => {
  it("keeps a completed Reading complete when an older position arrives from another device", () => {
    const change = readingProgressChange(
      { readProgress: 100, currentSentenceIndex: 20, status: "complete", completedAt: 1_000 },
      { progress: 40, currentSentenceIndex: 8 },
      2_000,
    );
    expect(change).toEqual({
      kind: "update",
      completedNow: false,
      patch: { readProgress: 100, currentSentenceIndex: 8, lastReadAt: 2_000, status: "complete", completedAt: 1_000 },
    });
  });

  it("completes a Reading once, the first time it reaches the end", () => {
    const change = readingProgressChange(
      { readProgress: 60, currentSentenceIndex: 12, status: "in_progress", completedAt: null },
      { progress: 100, currentSentenceIndex: 20 },
      3_000,
    );
    expect(change).toMatchObject({ kind: "update", completedNow: true, patch: { status: "complete", completedAt: 3_000 } });
  });
});
