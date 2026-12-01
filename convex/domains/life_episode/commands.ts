import { ConvexError } from "convex/values";
import { z } from "zod";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { addLocalDays, assertTimeZone, validatedLocalDate } from "../../platform/time/local_calendar";
import { collectActivityHistory } from "../learning_plan/activity_history";
import { emitSuccess } from "../../platform/observability/wide_events";
import { invalidateCoachBrief } from "../coaching/briefs";
import { calculateLanguageBattery } from "../learner_state/battery";
import { lifeGameReducer } from "../../../src/domains/life-episode/game-engine";
import type { LifeGameState } from "../../../src/domains/life-episode/game-model";
import { LIFE_WORLD_PACKS, lifeWorldPackById } from "../../../src/domains/life-episode/packs";
import type { LifeWorldPack } from "../../../src/domains/life-episode/world-pack";

type ReadCtx = QueryCtx | MutationCtx;
const MAX_TICK_MS = 60_000;
const MAX_CHECKPOINT_MS = 120_000;
const MAX_CREDITED_CHECKPOINT_MS = 30_000;
const DAILY_ACTIVE_SECONDS = 30 * 60;
const DAILY_CREDITS = 8;

const id = z.string().min(1).max(100);
const playerEvents = z.array(z.discriminatedUnion("type", [
  z.object({ type: z.literal("move_to"), position: z.object({ x: z.number().finite(), y: z.number().finite() }) }),
  z.object({ type: z.literal("tick"), ms: z.number().positive().max(MAX_TICK_MS) }),
  z.object({ type: z.literal("select_mission"), missionId: id.nullable() }),
  z.object({ type: z.literal("open_mission_dialogue"), missionId: id }),
  z.object({ type: z.literal("open_free_talk"), characterId: id }),
  z.object({ type: z.literal("close_dialogue") }),
  z.object({ type: z.literal("answer_call"), eventId: id }),
  z.object({ type: z.literal("dismiss_call"), eventId: id }),
  z.object({ type: z.literal("rest_new_day") }),
  z.object({ type: z.literal("buy_item"), itemId: id }),
  z.object({ type: z.literal("work_shift") }),
  z.object({ type: z.literal("unpack_groceries") }),
  z.object({ type: z.literal("mark_notice"), notice: z.string().max(500) }),
])).max(512);

export function checkpointEvents(eventsJson: string) {
  if (eventsJson.length > 80_000) throw new ConvexError("Life checkpoint is too large");
  let data: unknown;
  try {
    data = JSON.parse(eventsJson);
  } catch {
    throw new ConvexError("Invalid Life checkpoint JSON");
  }
  const result = playerEvents.safeParse(data);
  if (!result.success) throw new ConvexError("Invalid Life checkpoint event");
  const tickMs = result.data.reduce((sum, event) => sum + (event.type === "tick" ? event.ms : 0), 0);
  if (tickMs > MAX_CHECKPOINT_MS) throw new ConvexError("Life checkpoint contains too much clock time");
  return result.data;
}

export function replayCheckpoint(
  pack: LifeWorldPack, state: LifeGameState, events: ReturnType<typeof checkpointEvents>,
) {
  return events.reduce((current, event) => lifeGameReducer(pack, current, event), state);
}

export function requireLifePack(packId: string, language: string) {
  const pack = lifeWorldPackById(packId);
  const languageCode = language.trim().toLowerCase().split(/[-_]/)[0];
  if (!pack || pack.language !== languageCode) {
    throw new ConvexError("Life pack unavailable for this learning profile");
  }
  return pack;
}

export async function findSave(ctx: ReadCtx, learningProfileId: Id<"learningProfiles">, packId: string) {
  return await ctx.db.query("lifeSaves").withIndex("by_profile_pack", q => q
    .eq("learningProfileId", learningProfileId).eq("packId", packId)).unique();
}

export function readSave(save: Doc<"lifeSaves">): LifeGameState {
  return JSON.parse(save.stateJson) as LifeGameState;
}

export function requireVersion(save: Doc<"lifeSaves">, version: number) {
  if (version !== save.version) throw new ConvexError({ code: "LIFE_VERSION_CONFLICT", version: save.version });
}

export function engagementDate(args: { localDate: string; timeZone: string }, now: number) {
  const timeZone = assertTimeZone(args.timeZone);
  return { timeZone, localDate: validatedLocalDate(args.localDate, timeZone, now) };
}

export function creditedCheckpointSeconds(save: Doc<"lifeSaves">, before: LifeGameState, after: LifeGameState, now: number) {
  // Client ticks drive the game clock. Battery time also needs elapsed server time.
  return Math.max(0, Math.min(MAX_CREDITED_CHECKPOINT_MS, now - save.updatedAt, after.totalActiveMs - before.totalActiveMs)) / 1000;
}

async function findEngagement(ctx: ReadCtx, learningProfileId: Id<"learningProfiles">, packId: string, localDate: string) {
  return await ctx.db.query("lifeDailyEngagement").withIndex("by_profile_pack_date", q => q
    .eq("learningProfileId", learningProfileId).eq("packId", packId).eq("localDate", localDate)).unique();
}

export function engagementView(row: Doc<"lifeDailyEngagement"> | null) {
  return {
    activeSeconds: row?.activeSeconds ?? 0,
    missionsCompleted: row?.missionsCompleted ?? 0,
    freeTalkTurns: row?.freeTalkTurns ?? 0,
    batteryGainEstimate: row ? calculateLanguageBattery([{
      date: row.localDate,
      credits: row.batteryCreditsAwarded,
      immersionMinutes: row.activeSeconds / 60,
    }], [addLocalDays(row.localDate, -1), row.localDate]).languageBattery : 0,
  };
}

export async function todayEngagement(ctx: ReadCtx, learningProfileId: Id<"learningProfiles">, packId: string, localDate: string) {
  return engagementView(await findEngagement(ctx, learningProfileId, packId, localDate));
}

export async function lifeLanguageBattery(ctx: ReadCtx, learningProfileId: Id<"learningProfiles">, date: ReturnType<typeof engagementDate>, now: number) {
  return (await collectActivityHistory(ctx, { learningProfileId, ...date, now })).battery.languageBattery;
}

export async function recordEngagement(ctx: MutationCtx, input: {
  profile: Doc<"learningProfiles">;
  packId: string;
  date: ReturnType<typeof engagementDate>;
  now: number;
  activeSeconds: number;
  missionCompleted: boolean;
  freeTalk: boolean;
}) {
  const { profile, packId, date, now } = input;
  const current = await findEngagement(ctx, profile._id, packId, date.localDate);
  if (!input.activeSeconds && !input.missionCompleted && !input.freeTalk) return engagementView(current);

  const rows = await ctx.db.query("lifeDailyEngagement").withIndex("by_profile_date", q => q
    .eq("learningProfileId", profile._id).eq("localDate", date.localDate)).take(LIFE_WORLD_PACKS.length);
  const otherPacks = rows.filter(row => row.packId !== packId);
  const otherSeconds = otherPacks.reduce((sum, row) => sum + row.activeSeconds, 0);
  const otherCredits = otherPacks.reduce((sum, row) => sum + row.batteryCreditsAwarded, 0);
  const activeSeconds = (current?.activeSeconds ?? 0) + Math.min(input.activeSeconds,
    Math.max(0, DAILY_ACTIVE_SECONDS - otherSeconds - (current?.activeSeconds ?? 0)));
  const missionsCompleted = (current?.missionsCompleted ?? 0) + Number(input.missionCompleted);
  const freeTalkTurns = (current?.freeTalkTurns ?? 0) + Number(input.freeTalk);
  const previousCredits = current?.batteryCreditsAwarded ?? 0;
  const batteryCreditsAwarded = Math.min(DAILY_CREDITS - otherCredits,
    Math.floor(activeSeconds * DAILY_CREDITS / DAILY_ACTIVE_SECONDS) + missionsCompleted + Math.floor(freeTalkTurns / 4));
  if (batteryCreditsAwarded > previousCredits) {
    // Life contributes cumulative daily credits outside the plan's completion and preference signals.
    const sourceId = `life:${profile._id}:${packId}:${date.localDate}`;
    const evidence = await ctx.db.query("activityEvidence").withIndex("by_sourceKind_and_sourceId", q => q
      .eq("sourceKind", "life_session").eq("sourceId", sourceId)).unique();
    if (evidence) {
      await ctx.db.patch(evidence._id, { credits: batteryCreditsAwarded, occurredAt: now });
    } else {
      await ctx.db.insert("activityEvidence", {
        learningProfileId: profile._id, language: profile.language, ...date,
        sourceKind: "life_session", sourceId, launchKind: "life", family: "production",
        credits: batteryCreditsAwarded, occurredAt: now, createdAt: now, attribution: "unplanned",
      });
      await emitSuccess(ctx, "learning_activity_evidence_record", String(profile.userId), {
        "learning_profile.id": String(profile._id), "mastery.family": "production",
        "mastery.launch_kind": "life", "mastery.attribution": "unplanned",
      });
    }
    await invalidateCoachBrief(ctx, profile._id, now);
  }
  const data = { activeSeconds, missionsCompleted, freeTalkTurns, batteryCreditsAwarded, updatedAt: now };
  const rowId = current?._id ?? await ctx.db.insert("lifeDailyEngagement", {
    learningProfileId: profile._id, packId, localDate: date.localDate, ...data,
  });
  if (current) await ctx.db.patch(current._id, data);
  return engagementView(await ctx.db.get(rowId));
}
