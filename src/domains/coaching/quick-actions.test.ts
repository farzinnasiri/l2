import { describe, expect, it } from "vitest";
import { sceneDescriptionQuickActionState } from "./quick-actions";

describe("sceneDescriptionQuickActionState", () => {
  it("starts with opening support", () => {
    expect(sceneDescriptionQuickActionState(0)).toEqual({
      development: { id: "scene_observe", label: "Help me begin", compactLabel: "Begin" },
      vocabulary: { id: "scene_vocabulary", label: "Useful words", compactLabel: "Words" },
    });
  });

  it("moves to development support after the first learner turn", () => {
    expect(sceneDescriptionQuickActionState(1)).toEqual({
      development: { id: "scene_spatial", label: "Help me say more", compactLabel: "Say more" },
      vocabulary: { id: "scene_vocabulary", label: "More useful words", compactLabel: "More words" },
    });
  });
});
