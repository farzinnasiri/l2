import { describe, expect, it } from "vitest";
import { sentenceLines } from "./plain_text";
import { parseReading, reasonsToRewrite } from "./reading_lab";

describe("a reading written in one pass", () => {
  it("keeps every sentence next to its English and splits paragraphs on empty lines", () => {
    const reading = parseReading([
      "TITLE: Il mercato", "BEFORE: Vai al mercato. || You go to the market.", "",
      "Anna compra le mele. || Anna buys the apples.", "Costano poco. || They cost little.", "",
      "Poi torna a casa. || Then she goes home.",
    ].join("\n"));
    expect(reading).toMatchObject({
      title: "Il mercato", orientation: { targetLanguage: "Vai al mercato.", english: "You go to the market." },
      paragraphs: [
        { text: "Anna compra le mele. Costano poco.", translation: "Anna buys the apples. They cost little.", sentences: [{ index: 0 }, { index: 1 }] },
        { text: "Poi torna a casa.", index: 1 },
      ],
    });
    expect(reasonsToRewrite(reading, 12, 8)).toEqual([]);
  });

  it("asks for a rewrite when English is missing, the text is short or a line is too long", () => {
    const reading = parseReading("TITLE: Casa\nLa casa di mia nonna sta vicino al mare e ha un giardino grande.");
    expect(reasonsToRewrite(reading, 120, 8)).toHaveLength(3);
  });
});

it("splits a reply into lines without breaking abbreviations or bold text", () => {
  expect(sentenceLines("Ciao! Ho visto il dott. Rossi. **Come stai? Bene?** Dimmi.")).toEqual([
    "Ciao!", "Ho visto il dott. Rossi.", "**Come stai? Bene?**", "Dimmi.",
  ]);
});
