import { describe, expect, it } from "vitest";
import {
  activeOverlay,
  highestPriorityOverlay,
} from "./auto-overlay-provider";

describe("automatic overlay priority", () => {
  it("selects deterministically and keeps an active overlay locked", () => {
    expect(highestPriorityOverlay([
      { id: "unlock", priority: 40 },
      { id: "schedule", priority: 60 },
      { id: "mood", priority: 100 },
    ])).toBe("mood");
    expect(highestPriorityOverlay([
      { id: "second", priority: 10 },
      { id: "first", priority: 10 },
    ])).toBe("first");
    const requests = [{ id: "schedule", priority: 60 }];
    expect(activeOverlay(requests, true, "mood")).toBe("mood");
    expect(activeOverlay(requests, true, null)).toBeNull();
  });
});
