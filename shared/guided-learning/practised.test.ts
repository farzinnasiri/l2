import { describe, expect, it } from "vitest";
import { guidedPractisedPoints } from "./practised";
import type { GuidedLearningRequirement } from "./topic";

const requirement = (id: string, outcome: string): GuidedLearningRequirement => ({
  id, outcome, focus: [outcome], examples: [{ target: `${outcome} example`, english: "example" }],
  commonErrors: ["error"], acceptableEvidence: "evidence", evidenceMode: "text",
});
const requirements = [requirement("t.gender", "Gender"), requirement("t.articles", "Articles"), requirement("t.plural", "Plurals")];

describe("guidedPractisedPoints", () => {
  it("lists only what L2 assessed, with the latest result", () => {
    const points = guidedPractisedPoints(requirements, [
      { role: "assistant", assessments: [{ requirementId: "t.gender", result: "struggling", observation: "" }] },
      { role: "assistant", assessments: [
        { requirementId: "t.gender", result: "independent", observation: "" },
        { requirementId: "t.articles", result: "supported", observation: "" },
        { requirementId: "t.plural", result: "not_assessed", observation: "" },
      ] },
    ]);
    expect(points).toEqual([
      { label: "Gender", status: "independent", example: "Gender example" },
      { label: "Articles", status: "helped", example: "Articles example" },
    ]);
  });

  it("lets the review's coverage decide the final status", () => {
    const points = guidedPractisedPoints(requirements, [
      { role: "assistant", assessments: [{ requirementId: "t.gender", result: "independent", observation: "" }] },
    ], [
      { requirementId: "t.gender", taught: true, attempted: true, understoodWithSupport: true, independentSuccess: false },
      { requirementId: "t.plural", taught: true, attempted: false, understoodWithSupport: false, independentSuccess: false },
    ]);
    expect(points.map(({ label, status }) => [label, status])).toEqual([["Gender", "helped"]]);
  });

  it("shows requirements that share an outcome as one point, at the weaker status", () => {
    const shared = [requirement("a", "Describe a thing"), requirement("b", "Describe a thing")];
    const points = guidedPractisedPoints(shared, [
      { role: "assistant", assessments: [
        { requirementId: "a", result: "independent", observation: "" },
        { requirementId: "b", result: "supported", observation: "" },
      ] },
    ]);
    expect(points).toEqual([{ label: "Describe a thing", status: "helped", example: "Describe a thing example" }]);
  });
});
