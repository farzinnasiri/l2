import { z } from "zod";
import { ConvexError } from "convex/values";
import type { Episode, EpisodeEvent } from "../../../src/domains/life-episode/model";
import type { EpisodePack } from "../../../src/domains/life-episode/episode-pack";
import { episodeReducer } from "../../../src/domains/life-episode/engine";
const simple = ["walked", "stopped", "answer", "miss_call", "help", "draft_activity", "continue", "restart_encounter", "end_day", "next_day", "dismiss_event", "accept_event", "rest"] as const;
const playerEvent = z.union([
  z.object({ type: z.enum(simple) }).strict(),
  z.object({ type: z.literal("start"), name: z.string().min(1).max(32) }).strict(),
  z.object({ type: z.literal("select_mission"), missionId: z.string().max(80) }).strict(),
  z.object({ type: z.literal("interact"), place: z.string().max(80) }).strict(),
  z.object({ type: z.literal("tick"), ms: z.number().finite().min(0).max(180000) }).strict(),
  z.object({ type: z.literal("reply"), text: z.string().min(1).max(1200) }).strict(),
]);
export function replayPlayerEvents(pack: EpisodePack, state: Episode, json: string, onStep?: (state: Episode) => void) {
  if (json.length > 64000) throw new ConvexError("Checkpoint is too large");
  const parsed = z.array(playerEvent).max(1024).safeParse(JSON.parse(json));
  if (!parsed.success) throw new ConvexError("Invalid game event");
  if (parsed.data.reduce((total, e) => total + (e.type === "tick" ? e.ms : 0), 0) > 180000) throw new ConvexError("Checkpoint spans too much active time");
  let next = state;
  for (const event of parsed.data) {
    if (event.type === "reply" && !pack.detectRepair(event.text)) throw new ConvexError("Semantic replies require a model turn");
    if (event.type === "tick") {
      for (let left = event.ms; left > 0; left -= 1000) next = episodeReducer(pack, next, { type: "tick", ms: Math.min(left, 1000) });
    } else next = episodeReducer(pack, next, event as EpisodeEvent);
    onStep?.(next);
  }
  return next;
}
