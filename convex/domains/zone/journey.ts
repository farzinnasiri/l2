import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { ZoneItem } from "./catalog/types";
import type { ZoneBeat, ZoneEvent } from "./tables";

const DAY = 86_400_000;
const OWNED_APART_MS = 2 * DAY;
const RECENT_TRACES = 400;
const MOST_IN_PROGRESS = 4;
const FRESH_FROM = 3;
const STAGES = ["met", "noticed", "chose", "recalled", "owned"] as const;
const RESTS_DAYS: Record<ZoneStage, number> = { met: 1, noticed: 1, chose: 1, recalled: 3, owned: 21 };

type ZoneStage = (typeof STAGES)[number];
type Trace = Pick<Doc<"zoneTraces">, "key" | "event" | "at">;

/** How far a learner has come with one piece of language, from everything that happened to it. */
export function stageOf(traces: Trace[]): ZoneStage {
  const sorted = [...traces].sort((left, right) => left.at - right.at);
  const good = sorted.filter((trace) => trace.event === "recalled" || trace.event === "produced");
  const owned = good.some((first) => !sorted.some((trace) => trace.event === "missed" && trace.at > first.at)
    && good.some((later) => later.at - first.at >= OWNED_APART_MS));
  if (owned) return "owned";
  if (good.length) return "recalled";
  if (sorted.some((trace) => trace.event === "chose")) return "chose";
  if (sorted.some((trace) => trace.event === "noticed")) return "noticed";
  return "met";
}

function stepsFor(item: ZoneItem, stage: ZoneStage | null): ZoneBeat[] {
  const steps: ZoneBeat[] = stage === null ? item.by === "l2" ? ["introduce", "use", "recall"] : ["use", "recall"]
    : STAGES.indexOf(stage) <= STAGES.indexOf("noticed") ? ["use", "recall"] : ["recall"];
  return item.cloze.length ? steps : steps.filter((step) => step !== "recall");
}

/** One returning item and one new one for a session. The new one is among the first few untouched in catalog order, so the most useful come first. */
export function pickSlots(input: { items: ZoneItem[]; traces: Trace[]; maxLevel: number; now: number; random: () => number }) {
  const byKey = new Map<string, Trace[]>();
  for (const trace of input.traces) byKey.set(trace.key, [...(byKey.get(trace.key) ?? []), trace]);
  const known = input.items.flatMap((item) => {
    const traces = byKey.get(item.key);
    if (!traces) return [];
    const stage = stageOf(traces);
    const last = traces.reduce((latest, trace) => trace.at > latest.at ? trace : latest);
    const missed = last.event === "missed";
    const rested = input.now - last.at >= (missed ? 1 : RESTS_DAYS[stage]) * DAY;
    return [{ item, stage, missed, rested, rank: missed ? 0 : stage === "owned" ? 3 : stage === "recalled" ? 2 : 1 }];
  });
  const returning = known.filter((entry) => entry.rested)
    .sort((left, right) => left.rank - right.rank || input.random() - 0.5)[0];
  const inProgress = known.filter((entry) => entry.stage !== "owned" && entry.stage !== "recalled").length;
  const untouched = input.items.filter((item) => !byKey.has(item.key) && item.level <= input.maxLevel).slice(0, FRESH_FROM);
  const fresh = inProgress < MOST_IN_PROGRESS && untouched.length ? untouched[Math.floor(input.random() * untouched.length)]! : null;
  return [
    ...(returning ? [{ key: returning.item.key, fresh: false, steps: stepsFor(returning.item, returning.stage), done: 0, at: -9 }] : []),
    ...(fresh ? [{ key: fresh.key, fresh: true, steps: stepsFor(fresh, null), done: 0, at: -9 }] : []),
  ].filter((slot) => slot.steps.length);
}

export async function recentTraces(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">, limit = RECENT_TRACES) {
  return await ctx.db.query("zoneTraces")
    .withIndex("by_learningProfileId_and_at", (q) => q.eq("learningProfileId", learningProfileId))
    .order("desc")
    .take(limit);
}

/** Library words whose last Zone outcome was a miss, newest first. */
export function missedWords(traces: Trace[]) {
  const last = new Map<string, ZoneEvent>();
  for (const trace of [...traces].sort((left, right) => right.at - left.at)) {
    if (trace.key.startsWith("term:") && !last.has(trace.key)) last.set(trace.key, trace.event);
  }
  return [...last].filter(([, event]) => event === "missed").map(([key]) => key.slice("term:".length));
}

export async function trace(ctx: MutationCtx, session: Pick<Doc<"zoneSessions">, "_id" | "learningProfileId">, key: string, event: ZoneEvent, at: number) {
  await ctx.db.insert("zoneTraces", { learningProfileId: session.learningProfileId, key, event, sessionId: session._id, at });
}

export const termKey = (word: string) => `term:${word.trim().normalize().toLocaleLowerCase()}`;
