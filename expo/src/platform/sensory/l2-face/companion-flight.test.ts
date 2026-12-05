import { describe, expect, it } from "vitest";
import { companionStartFromOrigin, peekCompanionOrigin, rememberCompanionOrigin, takeCompanionOrigin } from "./companion-flight";

describe("companion flight", () => {
  it("hands off one origin and then clears it", () => {
    rememberCompanionOrigin({
      getBoundingClientRect: () => ({ left: 100, top: 80, width: 120, height: 120 }),
    } as Element);
    expect(peekCompanionOrigin()).toEqual({ left: 100, top: 80, width: 120, height: 120 });
    expect(takeCompanionOrigin()).toEqual({ left: 100, top: 80, width: 120, height: 120 });
    expect(takeCompanionOrigin()).toBeNull();
  });

  it("centers a smaller edge face on the home face", () => {
    expect(companionStartFromOrigin(
      { left: 100, top: 80, width: 120, height: 120 },
      { width: 80, height: 80 },
    )).toEqual({ x: 120, y: 100 });
  });
});
