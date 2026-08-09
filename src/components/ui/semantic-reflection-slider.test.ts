import { describe, expect, it } from "vitest";
import { emptySliderSelectionForKey } from "./semantic-reflection-slider";

describe("empty semantic slider keyboard entry", () => {
  it("enters from the nearest end instead of silently behaving like value zero", () => {
    expect(emptySliderSelectionForKey("ArrowRight", 4)).toBe(0);
    expect(emptySliderSelectionForKey("Home", 4)).toBe(0);
    expect(emptySliderSelectionForKey("ArrowLeft", 4)).toBe(3);
    expect(emptySliderSelectionForKey("End", 4)).toBe(3);
  });

  it("leaves unrelated keys alone", () => {
    expect(emptySliderSelectionForKey("Tab", 4)).toBeNull();
  });
});
