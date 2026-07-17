import { describe, expect, it } from "vitest";
import { COMMITMENT_BEATS, L2_PROMISES } from "./commitment-content";
import { COMMITMENT_NARRATION } from "./commitment-narration";

describe("commitment experience content", () => {
  it("moves through a fixed relationship arc and ends with the signature", () => {
    expect(COMMITMENT_BEATS.map((beat) => beat.id)).toEqual([
      "honesty",
      "messy",
      "support",
      "real-talk",
      "deal",
      "signature",
    ]);
  });

  it("keeps L2's promise consistent with scheduled coach availability", () => {
    const promise = L2_PROMISES.join(" ").toLowerCase();
    expect(promise).toContain("time we set aside");
    expect(promise).not.toMatch(/whenever you need me|7am|midnight|24\/7/);
  });

  it("has one narration clip for every commitment beat", () => {
    expect(COMMITMENT_NARRATION.map((script) => script.beatId)).toEqual(
      COMMITMENT_BEATS.map((beat) => beat.id),
    );
    expect(COMMITMENT_NARRATION.every((script) => script.text.trim().length > 0)).toBe(true);
  });
});
