import { describe, expect, it } from "vitest";
import { durationIndexForMinutes, durationMinutesAtIndex } from "./duration-options";

describe("exposure duration choices", () => {
  it("keeps short sessions adjustable in five-minute steps", () => {
    expect(durationMinutesAtIndex(durationIndexForMinutes(35))).toBe(35);
    expect(durationMinutesAtIndex(durationIndexForMinutes(40))).toBe(40);
  });

  it("maps suggested durations to the nearest available choice", () => {
    expect(durationMinutesAtIndex(durationIndexForMinutes(52))).toBe(45);
    expect(durationMinutesAtIndex(durationIndexForMinutes(58))).toBe(60);
  });
});
