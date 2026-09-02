import { describe, expect, it } from "vitest";
import { emptySliderSelectionForKey } from "./semantic-reflection-slider";

describe("empty semantic slider keyboard entry", () => {
  it("enters from the requested end and ignores unrelated keys", () => {
    expect(emptySliderSelectionForKey("ArrowRight", 4)).toBe(0);
    expect(emptySliderSelectionForKey("Home", 4)).toBe(0);
    expect(emptySliderSelectionForKey("ArrowLeft", 4)).toBe(3);
    expect(emptySliderSelectionForKey("End", 4)).toBe(3);
    expect(emptySliderSelectionForKey("Tab", 4)).toBeNull();
  });
});
