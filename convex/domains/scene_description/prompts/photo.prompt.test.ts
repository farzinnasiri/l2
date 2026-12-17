import { expect, it } from "vitest";
import { visibleDetails } from "./photo.prompt";

it("maps vision coordinates to displayed points without uncertain, overlapping or out-of-frame suggestions", () => {
  const item = { point_2d: [550, 210], text: "il libro", meaning: "the book", phrase: "il libro aperto", translation: "the open book", certain: true };
  const result = visibleDetails({ details: [
    item,
    { ...item, text: "un altro libro", point_2d: [555, 215] },
    { ...item, text: "il tavolo", point_2d: [750, 510], certain: false },
    { ...item, text: "lo sfondo", point_2d: [1001, 200] },
    { ...item, text: "la sedia", point_2d: [] },
  ] });
  expect(result).toMatchObject([{ x: 0.21, y: 0.55, text: "il libro" }]);
});
