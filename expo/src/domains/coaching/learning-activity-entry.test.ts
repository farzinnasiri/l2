import { describe, expect, it } from "vitest";
import { learningActivityEntryDecision } from "./learning-activity-entry";

describe("learning activity entry", () => {
  it("opens an activity added to the current Home URL after initial load", () => {
    const initial = learningActivityEntryDecision({
      requestedActivityId: null,
      resolvedActivityId: null,
      loading: false,
    });
    expect(initial).toEqual({ kind: "idle", resolvedActivityId: null });

    expect(learningActivityEntryDecision({
      requestedActivityId: "activity-a",
      resolvedActivityId: initial.resolvedActivityId,
      loading: false,
    })).toEqual({ kind: "open", resolvedActivityId: "activity-a" });
  });

  it("can open the same activity again after its URL parameter is cleared", () => {
    const cleared = learningActivityEntryDecision({
      requestedActivityId: null,
      resolvedActivityId: "activity-a",
      loading: false,
    });

    expect(learningActivityEntryDecision({
      requestedActivityId: "activity-a",
      resolvedActivityId: cleared.resolvedActivityId,
      loading: false,
    }).kind).toBe("open");
  });
});
