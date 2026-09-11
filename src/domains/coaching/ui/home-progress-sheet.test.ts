import { describe, expect, it } from "vitest";
import {
  clampHomeSheetClosed,
  homeSheetTransformY,
  nextHomeSheetPage,
  resistedHomeSheetDelta,
} from "./home-progress-sheet";

describe("nextHomeSheetPage", () => {
  it("keeps Home unless the pull is committed halfway", () => {
    expect(nextHomeSheetPage({ page: "home", closed: 0.7, velocity: 0 })).toBe("home");
    expect(nextHomeSheetPage({ page: "home", closed: 0.49, velocity: 0 })).toBe("progress");
  });

  it("returns to Home from Progress only after a committed close", () => {
    expect(nextHomeSheetPage({ page: "progress", closed: 0.4, velocity: 0 })).toBe("progress");
    expect(nextHomeSheetPage({ page: "progress", closed: 0.52, velocity: 0 })).toBe("home");
  });

  it("ignores a flick that has not already pulled the sheet", () => {
    expect(nextHomeSheetPage({ page: "home", closed: 0.95, velocity: 2 })).toBe("home");
    expect(nextHomeSheetPage({ page: "home", closed: 0.6, velocity: 2 })).toBe("progress");
  });
});

describe("home sheet resistance", () => {
  it("rubber-bands past the rests instead of locking", () => {
    expect(clampHomeSheetClosed(-0.2)).toBeCloseTo(-0.07);
    expect(clampHomeSheetClosed(1.2)).toBeCloseTo(1.07);
  });

  it("fights hardest at rest and caps a single wheel tick", () => {
    expect(Math.abs(resistedHomeSheetDelta(40, 1))).toBeLessThan(Math.abs(resistedHomeSheetDelta(40, 0.5)));
    expect(resistedHomeSheetDelta(400, 0.5)).toBe(18);
    expect(resistedHomeSheetDelta(-400, 0.5)).toBe(-18);
  });

  it("opens just below the header and closes fully off-screen", () => {
    expect(homeSheetTransformY({ closed: 0, viewportHeight: 900, headerHeight: 112 })).toBe(112);
    expect(homeSheetTransformY({ closed: 1, viewportHeight: 900, headerHeight: 112 })).toBe(900);
  });
});
