import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { ActivityFamily } from "../../../src/domains/learning-plan/model";
import {
  learningActivityKey,
  type ActivityEvidenceLaunchKind,
} from "./activity_identity";

const DAY_MS = 86_400_000;
const PREFERENCE_HALF_LIFE_DAYS = 60;
const PRIOR_STRENGTH = 3;

export type ActivityPreference = {
  affinity: number;
  confidence: number;
  uncertainty: number;
};

export type PreferenceSignal =
  | "offered"
  | "opened"
  | "completed"
  | "voluntary_completed"
  | "swapped_away";

function decayed(value: number, elapsedMs: number) {
  if (elapsedMs <= 0 || value === 0) return value;
  return value * Math.pow(0.5, elapsedMs / (PREFERENCE_HALF_LIFE_DAYS * DAY_MS));
}

export function activityPreference(
  preference: Pick<Doc<"learningActivityPreferences">, "positive" | "negative" | "updatedAt"> | undefined,
  now = Date.now(),
): ActivityPreference {
  const elapsedMs = preference ? now - preference.updatedAt : 0;
  const positive = decayed(preference?.positive ?? 0, elapsedMs);
  const negative = decayed(preference?.negative ?? 0, elapsedMs);
  const evidence = positive + negative;
  const probability = (1 + positive) / (2 + evidence);
  const confidence = evidence / (evidence + PRIOR_STRENGTH);
  return {
    affinity: (probability - 0.5) * 2 * confidence,
    confidence,
    uncertainty: 1 - confidence,
  };
}

export async function preferenceMap(
  ctx: QueryCtx | MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  now = Date.now(),
) {
  const rows = await ctx.db
    .query("learningActivityPreferences")
    .withIndex("by_learningProfileId_and_updatedAt", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .order("desc")
    .take(32);
  return Object.fromEntries(
    rows.map((row) => [row.activityKey, activityPreference(row, now)]),
  );
}

export async function recordPreferenceSignal(
  ctx: MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    family: ActivityFamily;
    launchKind: ActivityEvidenceLaunchKind;
    signal: PreferenceSignal;
    now: number;
  },
) {
  const activityKey = learningActivityKey(input.family, input.launchKind);
  const existing = await ctx.db
    .query("learningActivityPreferences")
    .withIndex("by_learningProfileId_and_activityKey", (q) =>
      q.eq("learningProfileId", input.learningProfileId).eq("activityKey", activityKey),
    )
    .unique();
  const elapsedMs = existing ? input.now - existing.updatedAt : 0;
  const positive = decayed(existing?.positive ?? 0, elapsedMs)
    + (input.signal === "completed" ? 1 : input.signal === "voluntary_completed" ? 1.5 : 0);
  const negative = decayed(existing?.negative ?? 0, elapsedMs)
    + (input.signal === "swapped_away" ? 1 : 0);
  const next = {
    learningProfileId: input.learningProfileId,
    activityKey,
    offered: (existing?.offered ?? 0) + (input.signal === "offered" ? 1 : 0),
    opened: (existing?.opened ?? 0) + (input.signal === "opened" ? 1 : 0),
    completed: (existing?.completed ?? 0) + (input.signal === "completed" ? 1 : 0),
    voluntaryCompleted: (existing?.voluntaryCompleted ?? 0) + (input.signal === "voluntary_completed" ? 1 : 0),
    swappedAway: (existing?.swappedAway ?? 0) + (input.signal === "swapped_away" ? 1 : 0),
    positive,
    negative,
    lastOfferedAt: input.signal === "offered" ? input.now : existing?.lastOfferedAt,
    lastOpenedAt: input.signal === "opened" ? input.now : existing?.lastOpenedAt,
    lastCompletedAt: input.signal === "completed" || input.signal === "voluntary_completed" ? input.now : existing?.lastCompletedAt,
    lastSwappedAt: input.signal === "swapped_away" ? input.now : existing?.lastSwappedAt,
    updatedAt: input.now,
  };
  if (existing) {
    await ctx.db.replace(existing._id, next);
    return existing._id;
  }
  return await ctx.db.insert("learningActivityPreferences", next);
}
