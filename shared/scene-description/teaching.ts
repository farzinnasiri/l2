/**
 * What L2 remembers about the language a learner is working on inside one scene. The coach model judges each message;
 * this module decides what that judgement is worth and what should happen next.
 */

/** Help the learner took while writing a reply. Words alone don't change whose sentence it is; the rest do. */
export const SCENE_SUPPORTS = ["words", "structure", "sentence", "correction", "self_corrected"] as const;
export type SceneSupport = (typeof SCENE_SUPPORTS)[number];

export const SCENE_LEARNER_MOVES = ["attempt", "question", "request", "chat"] as const;
export type SceneLearnerMove = (typeof SCENE_LEARNER_MOVES)[number];

export const SCENE_POINT_RESULTS = ["missed", "asked", "explained", "used_with_help", "used_alone"] as const;
export type ScenePointResult = (typeof SCENE_POINT_RESULTS)[number];

export type ScenePointObservation = { label: string; result: ScenePointResult; example?: string };

/** open: still being worked out. helped: used with support. independent: used alone, after a gap. */
export type SceneTeachingPoint = {
  label: string;
  status: "open" | "helped" | "independent";
  misses: number;
  uses: number;
  lastTurn: number;
  example?: string;
};

export type SceneTeaching = {
  points: SceneTeachingPoint[];
  /** The point L2's latest reply corrected or explained, so the composer can offer "Why?". */
  justTaught?: string;
};

export const MAX_SCENE_TEACHING_POINTS = 6;
const MAX_LABEL = 60;
const MAX_EXAMPLE = 140;
/** A form used this many turns after it was last supplied or corrected counts as the learner's own. */
const INDEPENDENT_AFTER_TURNS = 2;
const BRING_BACK_AFTER_TURNS = 3;

function textKey(value: string) {
  return value.normalize("NFKD").replace(/\p{M}+/gu, "").toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** True when the learner's message is a line L2 had just written out for them. */
export function repeatsCoach(learner: string, coach?: string) {
  const said = textKey(learner);
  if (!coach || said.split(" ").length < 3) return false;
  return ` ${textKey(coach)} `.includes(` ${said} `);
}

function weakened(result: ScenePointResult, input: { assisted: boolean; point?: SceneTeachingPoint; turn: number }) {
  if (result !== "used_alone") return result;
  const justSupplied = input.point && input.point.status === "open"
    && input.turn - input.point.lastTurn < INDEPENDENT_AFTER_TURNS;
  return input.assisted || justSupplied ? "used_with_help" : result;
}

export function advanceSceneTeaching(current: SceneTeaching | undefined, input: {
  turn: number;
  observations: ScenePointObservation[];
  learnerMove: SceneLearnerMove;
  learnerContent: string;
  previousCoachContent?: string;
  support?: SceneSupport[];
  quickAction?: boolean;
}): SceneTeaching {
  const assisted = Boolean(input.quickAction)
    || (input.support ?? []).some((support) => support !== "words")
    || repeatsCoach(input.learnerContent, input.previousCoachContent);
  const points = (current?.points ?? []).map((point) => ({ ...point }));
  let justTaught: string | undefined;

  for (const observation of input.observations.slice(0, 2)) {
    const label = observation.label.trim().slice(0, MAX_LABEL);
    const key = textKey(label);
    if (!key) continue;
    const existing = points.find((point) => textKey(point.label) === key);
    const usedIt = observation.result === "used_alone" || observation.result === "used_with_help";
    // A question or a chat line isn't an attempt, so it can't prove use of a form.
    if (usedIt && (input.learnerMove !== "attempt" || input.quickAction)) continue;
    const result = weakened(observation.result, { assisted, point: existing, turn: input.turn });
    const point = existing ?? { label, status: "open" as const, misses: 0, uses: 0, lastTurn: input.turn };
    if (!existing) points.push(point);

    if (result === "missed") point.misses += 1;
    if (usedIt) point.uses += 1;
    if (result === "used_alone") point.status = "independent";
    else if (result === "used_with_help") point.status = point.status === "independent" ? "independent" : "helped";
    else {
      point.status = "open";
      justTaught ??= point.label;
    }
    point.lastTurn = input.turn;
    const example = observation.example?.trim().slice(0, MAX_EXAMPLE);
    if (example) point.example = example;
  }

  return { points: withinLimit(points), ...(justTaught ? { justTaught } : {}) };
}

/** Over the limit, finished points leave first, then the oldest. */
function withinLimit(points: SceneTeachingPoint[]) {
  if (points.length <= MAX_SCENE_TEACHING_POINTS) return points;
  const rank = { independent: 0, helped: 1, open: 2 };
  const leaving = new Set([...points]
    .sort((left, right) => rank[left.status] - rank[right.status] || left.lastTurn - right.lastTurn)
    .slice(0, points.length - MAX_SCENE_TEACHING_POINTS));
  return points.filter((point) => !leaving.has(point));
}

/** The open point L2 is working on, most recent first. */
export function sceneTeachingFocus(teaching?: SceneTeaching) {
  return teaching?.points.filter((point) => point.status === "open")
    .sort((left, right) => right.lastTurn - left.lastTurn)[0];
}

export type SceneNextMove =
  | { kind: "explore" }
  | { kind: "try_again"; label: string }
  | { kind: "explain_differently"; label: string }
  | { kind: "apply_elsewhere"; label: string }
  | { kind: "bring_back"; label: string };

/** What the next reply should lean toward when the learner's message doesn't ask for something else. */
export function nextSceneMove(teaching: SceneTeaching | undefined, turn: number): SceneNextMove {
  const focus = sceneTeachingFocus(teaching);
  if (focus) return { kind: focus.misses >= 2 ? "explain_differently" : "try_again", label: focus.label };
  const helped = (teaching?.points ?? []).filter((point) => point.status === "helped")
    .sort((left, right) => left.lastTurn - right.lastTurn);
  const due = helped.find((point) => turn - point.lastTurn >= BRING_BACK_AFTER_TURNS);
  if (due) return { kind: "bring_back", label: due.label };
  const fresh = helped.find((point) => point.uses === 1 && turn - point.lastTurn === 1);
  return fresh ? { kind: "apply_elsewhere", label: fresh.label } : { kind: "explore" };
}

/** Points to open a retry with: what stayed open or still needed help, as fresh work. */
export function carriedSceneTeaching(teaching?: SceneTeaching): SceneTeaching | undefined {
  const points = (teaching?.points ?? []).filter((point) => point.status !== "independent")
    .map((point) => ({ ...point, status: "helped" as const, misses: 0, uses: 0, lastTurn: 0 }));
  return points.length ? { points } : undefined;
}
