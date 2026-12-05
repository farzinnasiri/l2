import { describe, expect, it } from "vitest";
import { SCENE_SUBJECT_ARCHETYPES, sceneSubjectsForLearner } from "./subjects";

describe("sceneSubjectsForLearner", () => {
  it("keeps dependable visual archetypes available even without profile data", () => {
    const subjects = sceneSubjectsForLearner({});
    expect(subjects.length).toBeGreaterThan(0);
    expect(subjects.some((subject) => subject.source === "archetype")).toBe(true);
    expect(subjects.map((subject) => subject.topic)).toEqual([...new Set(subjects.map((subject) => subject.topic))]);
  });

  it("puts learner-relevant subjects first while filling with visual archetypes", () => {
    const subjects = sceneSubjectsForLearner({
      interestAreas: ["food_dining", "travel_nav"],
      interests: ["Neapolitan pizza"],
      limit: 8,
    });

    expect(subjects[0]).toMatchObject({ topic: "Neapolitan pizza", source: "interest" });
    expect(subjects.some((subject) => subject.topic.includes("kitchen") || subject.topic.includes("train"))).toBe(true);
    expect(subjects).toHaveLength(8);
    expect(subjects.filter((subject) => subject.source === "archetype").length).toBeGreaterThanOrEqual(3);
    expect(subjects.length).toBeLessThanOrEqual(SCENE_SUBJECT_ARCHETYPES.length + 1);
  });
});
