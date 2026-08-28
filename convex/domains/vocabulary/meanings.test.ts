import { describe, expect, it } from "vitest";
import { mergeMeaning } from "./meanings";

describe("Term Meanings", () => {
  it("adds distinct examples to the same Meaning and keeps the set bounded", () => {
    const current = [{
      translation: "you really unplug",
      grammaticalContext: "second-person singular",
      examples: [
        { text: "In vacanza stacchi proprio.", translation: "On vacation you really unplug." },
        { text: "Nel weekend stacchi proprio.", translation: "On weekends you really unplug." },
      ],
    }];

    const merged = mergeMeaning(current, {
      translation: " You really unplug ",
      grammaticalContext: "Informal second-person usage in conversation",
      examples: [
        { text: "nel weekend stacchi proprio.", translation: "On weekends you really unplug." },
        { text: "Quando viaggi stacchi proprio.", translation: "When you travel, you really unplug." },
        { text: "Al mare stacchi proprio.", translation: "At the seaside you really unplug." },
      ],
    });

    expect(merged).toHaveLength(1);
    expect(merged[0].grammaticalContext).toBe("second-person singular");
    expect(merged[0].examples).toEqual([
      { text: "In vacanza stacchi proprio.", translation: "On vacation you really unplug." },
      { text: "Nel weekend stacchi proprio.", translation: "On weekends you really unplug." },
      { text: "Quando viaggi stacchi proprio.", translation: "When you travel, you really unplug." },
    ]);
  });
});
