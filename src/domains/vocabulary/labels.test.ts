import { describe, expect, it } from "vitest";
import { normalizeTermLabel, normalizeTermLabels } from "./labels";

describe("term labels", () => {
  it("keeps unique trimmed labels", () => {
    expect(normalizeTermLabels([" Gym ", "gym", "Restaurant", ""])).toEqual([
      "Gym",
      "Restaurant",
    ]);
  });

  it("rejects empty or oversized labels", () => {
    expect(normalizeTermLabel("")).toBeNull();
    expect(normalizeTermLabel("x".repeat(25))).toBeNull();
  });
});
