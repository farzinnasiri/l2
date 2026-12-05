import { describe, expect, it } from "vitest";
import {
  appendProductionContinuation,
  extractProductionContinuation,
  extractProductionSlotHint,
  productionAssistanceAutoCheckCandidate,
} from "./production_assistance";

describe("production assistance auto-check", () => {
  it("normalizes eligible drafts while respecting the minimum useful length", () => {
    expect(productionAssistanceAutoCheckCandidate("Prendo il panino vegetariano, grazie"))
      .toBe("prendo il panino vegetariano grazie");
    expect(productionAssistanceAutoCheckCandidate("Sì grazie")).toBe("");
    expect(productionAssistanceAutoCheckCandidate("Donna mangiare", 2)).toBe("donna mangiare");
  });

  it("keeps model suggestions append-only even when the model repeats learner text", () => {
    expect(extractProductionContinuation(
      "Poi dovevo aiutare il mio amico a",
      "Poi dovevo aiutare il mio amico a preparare il pranzo",
    )).toBe("preparare il pranzo");
    expect(appendProductionContinuation("Vorrei", ", per favore.")).toBe("Vorrei, per favore.");
    expect(extractProductionSlotHint(
      "Mi piace andare al mercato perché",
      "al mercato perché trovo ingredienti freschi",
    )).toBe("trovo ingredienti freschi");
  });
});
