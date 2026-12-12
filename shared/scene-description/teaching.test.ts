import { describe, expect, it } from "vitest";
import {
  MAX_SCENE_TEACHING_POINTS,
  advanceSceneTeaching,
  carriedSceneTeaching,
  nextSceneMove,
  repeatsCoach,
  sceneTeachingFocus,
  type ScenePointResult,
  type SceneTeaching,
} from "./teaching";

const LABEL = "stare + gerundio";

function turn(teaching: SceneTeaching | undefined, at: number, result: ScenePointResult, extra: Partial<Parameters<typeof advanceSceneTeaching>[1]> = {}) {
  return advanceSceneTeaching(teaching, {
    turn: at, observations: [{ label: LABEL, result }], learnerMove: "attempt", learnerContent: "Lui sta guardando la mappa", ...extra,
  });
}

describe("Scene teaching state", () => {
  it("keeps a missed form open, asks for another explanation after two misses", () => {
    const once = turn(undefined, 1, "missed");
    expect(sceneTeachingFocus(once)?.label).toBe(LABEL);
    expect(once.justTaught).toBe(LABEL);
    expect(nextSceneMove(once, 2)).toEqual({ kind: "try_again", label: LABEL });
    expect(nextSceneMove(turn(once, 2, "missed"), 3)).toEqual({ kind: "explain_differently", label: LABEL });
  });

  it("counts a form used straight after the explanation as helped, then independent after a gap", () => {
    const explained = turn(undefined, 1, "explained");
    const applied = turn(explained, 2, "used_alone");
    expect(applied.points[0]).toMatchObject({ status: "helped", uses: 1 });
    expect(nextSceneMove(applied, 3)).toEqual({ kind: "apply_elsewhere", label: LABEL });
    expect(nextSceneMove(applied, 5)).toEqual({ kind: "bring_back", label: LABEL });
    expect(turn(applied, 5, "used_alone").points[0]!.status).toBe("independent");
  });

  it("doesn't treat a supplied, inserted or copied sentence as the learner's own", () => {
    expect(turn(undefined, 6, "used_alone", { support: ["sentence"] }).points[0]!.status).toBe("helped");
    expect(turn(undefined, 6, "used_alone", { support: ["words"] }).points[0]!.status).toBe("independent");
    expect(turn(undefined, 6, "used_alone", { previousCoachContent: "Try it: **Lui sta guardando la mappa.**" }).points[0]!.status).toBe("helped");
    expect(turn(undefined, 6, "used_alone", { learnerMove: "question" }).points).toHaveLength(0);
    expect(turn(undefined, 6, "used_alone", { quickAction: true }).points).toHaveLength(0);
  });

  it("matches labels however the model spells them, and reopens a point that breaks again", () => {
    const solid = turn(undefined, 4, "used_alone");
    const again = advanceSceneTeaching(solid, {
      turn: 5, observations: [{ label: "Stare + Gerúndio", result: "missed" }], learnerMove: "attempt", learnerContent: "La donna è indicando",
    });
    expect(again.points).toHaveLength(1);
    expect(again.points[0]).toMatchObject({ status: "open", misses: 1 });
  });

  it("stays bounded and drops finished points first", () => {
    let teaching = turn(undefined, 1, "used_alone");
    for (let at = 2; at < 10; at += 1) {
      teaching = advanceSceneTeaching(teaching, {
        turn: at, observations: [{ label: `point ${at}`, result: "missed" }], learnerMove: "attempt", learnerContent: "x",
      });
    }
    expect(teaching.points).toHaveLength(MAX_SCENE_TEACHING_POINTS);
    expect(teaching.points.some((point) => point.label === LABEL)).toBe(false);
  });

  it("carries only unfinished points into a retry", () => {
    const state = advanceSceneTeaching(turn(undefined, 4, "used_alone"), {
      turn: 5, observations: [{ label: "c'è / ci sono", result: "missed" }], learnerMove: "attempt", learnerContent: "c'è due persone",
    });
    expect(carriedSceneTeaching(state)?.points.map((point) => point.label)).toEqual(["c'è / ci sono"]);
    expect(carriedSceneTeaching(turn(undefined, 4, "used_alone"))).toBeUndefined();
  });

  it("recognises a copied line but not a short answer", () => {
    expect(repeatsCoach("la donna sta indicando la mappa", "Quasi! **La donna sta indicando la mappa.**")).toBe(true);
    expect(repeatsCoach("la mappa", "La donna sta indicando la mappa.")).toBe(false);
  });
});
