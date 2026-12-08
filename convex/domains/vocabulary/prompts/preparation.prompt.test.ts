import { expect, it } from "vitest";
import { mergeStarterParts, starterParts } from "./preparation.prompt";

const term = (value: string) => ({ term: value, meaning: "m", grammaticalContext: "g", contextPhrase: "p", contextTranslation: "t" });

it("splits a large starter set into parallel parts with distinct focuses that add up to the count", () => {
  expect(starterParts(20)).toEqual([{ count: 20, part: undefined }]);
  for (const count of [25, 40, 60]) {
    const parts = starterParts(count);
    expect(parts.reduce((total, part) => total + part.count, 0)).toBe(count);
    expect(new Set(parts.map((part) => part.part?.focus)).size).toBe(parts.length);
    expect(Math.max(...parts.map((part) => part.count))).toBeLessThanOrEqual(20);
  }
});

it("drops a term two parts both chose, and one the learner already has", () => {
  expect(mergeStarterParts([[term("Ciao"), term("grazie")], [term("ciao "), term("Prego")]], ["prego"]).map((item) => item.term))
    .toEqual(["Ciao", "grazie"]);
});
