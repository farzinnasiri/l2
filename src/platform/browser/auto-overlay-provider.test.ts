import { describe, expect, it } from "vitest";
import {
  activeOverlay,
  highestPriorityOverlay,
} from "./auto-overlay-provider";

describe("automatic overlay priority", () => {
  it("selects the highest-priority arrival dialog", () => {
    expect(highestPriorityOverlay([
      { id: "unlock", priority: 40 },
      { id: "schedule", priority: 60 },
      { id: "mood", priority: 100 },
    ])).toBe("mood");
  });

  it("is deterministic when priorities tie", () => {
    expect(highestPriorityOverlay([
      { id: "second", priority: 10 },
      { id: "first", priority: 10 },
    ])).toBe("first");
  });

  it("keeps the selected overlay locked while its response persists", () => {
    const requests = [{ id: "schedule", priority: 60 }];
    expect(activeOverlay(requests, true, "mood")).toBe("mood");
    expect(activeOverlay(requests, true, null)).toBeNull();
  });
});
