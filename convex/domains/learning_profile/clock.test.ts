import { expect, it } from "vitest";
import { learnerTimeZone } from "./clock";

it("reads the learner's time zone and falls back to UTC when the profile has none", () => {
  expect(learnerTimeZone({ budgetTimeZone: "Europe/Rome" })).toBe("Europe/Rome");
  expect(learnerTimeZone({ budgetTimeZone: undefined })).toBe("UTC");
});
