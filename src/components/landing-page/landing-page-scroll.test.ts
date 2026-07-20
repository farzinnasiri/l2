import { describe, expect, it } from "vitest";

import { teachingPillarIndex } from "./landing-page-scroll";

describe("landing page teaching pillar scroll state", () => {
  it.each([
    [0, 0],
    [0.179, 0],
    [0.18, 1],
    [0.359, 1],
    [0.36, 2],
    [0.54, 3],
    [0.719, 3],
    [0.72, 4],
    [1, 4],
  ])("maps progress %s to pillar %s", (progress, pillar) => {
    expect(teachingPillarIndex(progress)).toBe(pillar);
  });
});
