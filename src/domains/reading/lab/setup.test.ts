import { describe, expect, it } from "vitest";
import { readingLabPreviousStage, readingLabProgress } from "./setup";

describe("Reading Lab setup progress", () => {
  it("stays hidden until an entry decision, then through Review", () => {
    expect(readingLabProgress("choice")).toBeNull();
    expect(readingLabProgress("generating")).toBeNull();
    expect(readingLabProgress("ready")).toBeNull();
    expect(readingLabProgress("format")).toEqual({
      steps: ["Format", "Topic", "Length", "Support", "Review"],
      activeStep: 0,
    });
    expect(readingLabProgress("review")?.activeStep).toBe(4);
  });
});

describe("Reading Lab previous setup stage", () => {
  it("keeps footer Back inside setup and leaves only from the entry or reader", () => {
    expect(readingLabPreviousStage("choice")).toBe("exit");
    expect(readingLabPreviousStage("format")).toBe("choice");
    expect(readingLabPreviousStage("topic")).toBe("format");
    expect(readingLabPreviousStage("support")).toBe("length");
    expect(readingLabPreviousStage("review")).toBe("support");
    expect(readingLabPreviousStage("generating")).toBe("review");
    expect(readingLabPreviousStage("ready")).toBe("exit");
  });
});
