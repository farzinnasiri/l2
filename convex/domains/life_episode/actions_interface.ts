"use node";

import { ConvexError, v } from "convex/values";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { boundedText } from "../../platform/ai/access";
import { structuredOutput } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { encounterTurnPrompt, encounterTurnSchema } from "./prompts/encounter-turn.prompt";
import { FEATURES } from "../../../src/constants/features";
import { turnPermissions } from "../../../src/domains/life-episode/content";
import type { TurnResult } from "../../../src/domains/life-episode/model";

const cast = v.union(v.literal("rita"), v.literal("davide"), v.literal("nino"), v.literal("chiara"));
const beat = v.union(v.literal("shopping"), v.literal("quantity"), v.literal("extra"), v.literal("hello"), v.literal("delivery"), v.literal("collect"), v.literal("order"), v.literal("company"), v.literal("resume"));

export const turn = action({
  args: {
    learningProfileId: v.id("learningProfiles"), episodeId: v.string(), turnId: v.string(),
    encounterId: v.union(v.literal("market"), v.literal("call"), v.literal("parcel"), v.literal("lunch")),
    beat, slowed: v.boolean(), seed: v.number(), name: v.string(), items: v.array(v.string()),
    history: v.array(v.object({ speaker: v.union(cast, v.literal("learner")), it: v.string(), en: v.string() })),
    utterance: v.string(),
  },
  returns: v.object({
    npcLines: v.array(v.object({ speakerId: cast, it: v.string(), en: v.string() })),
    learnerMove: v.string(), facts: v.array(v.string()), proposedOutcome: v.union(v.string(), v.null()),
    npcMood: v.union(v.literal("neutral"), v.literal("warm"), v.literal("impatient"), v.literal("confused")),
    languageNote: v.union(v.object({ learnerSaid: v.string(), better: v.string(), why: v.string() }), v.null()),
  }),
  handler: async (ctx, args): Promise<TurnResult> => {
    if (!FEATURES.LIFE_EPISODE_ENABLED) throw new ConvexError("Episode unavailable");
    const utterance = boundedText(args.utterance, "Reply", 1200);
    const episodeId = boundedText(args.episodeId, "Episode", 100);
    const turnId = boundedText(args.turnId, "Turn", 100);
    const name = boundedText(args.name, "Name", 32);
    const profile = await ctx.runQuery(internal.domains.learning_profile.interface.getStored, { learningProfileId: args.learningProfileId });
    if (!profile || profile.language !== "it" || profile.setupStatus !== "completed") throw new ConvexError("An Italian learning profile is required.");
    if (args.history.length > 12 || args.history.some(l => l.it.length > 1200 || l.en.length > 1200) || args.items.length > 2) throw new ConvexError("Encounter context is too large.");
    const validBeats = { market: ["shopping", "quantity", "extra"], call: ["hello", "delivery"], parcel: ["collect"], lunch: ["order", "company", "resume"] };
    if (!validBeats[args.encounterId].includes(args.beat)) throw new ConvexError("Invalid encounter beat.");
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: args.learningProfileId, capability: "life_episode_turn",
      accessKey: `life:${profile.userId}:${episodeId}:${turnId}`,
    });
    // Ephemeral turns have no stored reply to replay. Never regenerate under a consumed claim.
    if (!reservation.acquired) throw new ConvexError("This reply was already handled. Send a new reply.");
    try {
      const result = await withL2AiTrace({
        actorId: String(profile.userId), feature: "life_encounter_turn", sessionId: episodeId,
        properties: { "life.learning_profile_id": String(profile._id), "life.encounter": args.encounterId, "life.beat": args.beat },
      }, async () => await structuredOutput(encounterTurnSchema, encounterTurnPrompt({
        encounterId: args.encounterId, beat: args.beat,
        band: (profile.proficiency ?? 1) <= 2 ? "low" : (profile.proficiency ?? 1) <= 4 ? "mid" : "high",
        slowed: args.slowed, name, seed: args.seed, items: args.items.filter(i => ["item:pomodori", "item:basilico"].includes(i)),
        history: args.history, utterance,
      }), {
        model: "lifeEncounterTurn", name: "life_encounter_turn", accessPlanKey: reservation.profile.accessPlanKey,
        timeoutMs: 18_000, maxRetries: 0, maxTokens: 1800,
      }));
      const allowed = turnPermissions(args.encounterId, args.beat);
      const response = {
        ...result,
        npcLines: result.npcLines.filter(l => allowed.cast.includes(l.speakerId)).slice(0, 2).map(l => ({ ...l, it: l.it.slice(0, 350), en: l.en.slice(0, 400) })),
        facts: result.facts.filter(f => allowed.facts.includes(f)),
        proposedOutcome: result.proposedOutcome && allowed.outcomes.includes(result.proposedOutcome) ? result.proposedOutcome : null,
      };
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      return response;
    } catch (error) {
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      throw error;
    }
  },
});
