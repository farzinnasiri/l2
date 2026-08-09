import { describe, expect, it } from "vitest";
import { productionAssistanceAutoCheckCandidate } from "./production-assistance";

describe("production assistance auto-check", () => {
  it("checks a short reply without terminal punctuation after the idle delay", () => {
    expect(productionAssistanceAutoCheckCandidate("Prendo il panino vegetariano, grazie"))
      .toBe("prendo il panino vegetariano grazie");
  });

  it("does not check fragments that are too short to be useful", () => {
    expect(productionAssistanceAutoCheckCandidate("Sì grazie"))
      .toBe("");
  });

  it("supports a lower minimum for short production surfaces", () => {
    expect(productionAssistanceAutoCheckCandidate("Donna mangiare", 2))
      .toBe("donna mangiare");
  });
});
