import { describe, expect, it } from "vitest";
import { effectiveExposureMinutes } from "./exposure";

describe("exposure time without an understanding estimate", () => {
  it("records time without assigning comprehension-based credit", () => {
    expect(effectiveExposureMinutes(20)).toBe(0);
    expect(effectiveExposureMinutes(20, 2)).toBe(12);
  });
});
