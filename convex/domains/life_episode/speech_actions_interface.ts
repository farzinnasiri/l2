"use node";

import { ConvexError, v } from "convex/values";
import { action } from "../../_generated/server";
import { boundedText, requireAiAccess } from "../../platform/ai/access";
import { generateConversationalSpeechFile } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { FEATURES } from "../../../src/constants/features";
import { episodeVoices } from "../../../src/domains/life-episode/packs/voices";

export const generateSpeech = action({
  args: { text: v.string(), voice: v.string(), language: v.string(), episodeId: v.optional(v.string()) },
  returns: v.string(),
  handler: async (ctx, args) => {
    if (!FEATURES.LIFE_EPISODE_ENABLED) throw new ConvexError("Episode unavailable");
    const text = boundedText(args.text, "Speech", 500);
    const language = boundedText(args.language, "Language", 60);
    const episodeId = args.episodeId === undefined ? undefined : boundedText(args.episodeId, "Episode", 100);
    if (!Object.values(episodeVoices).some(voices => Object.values(voices).includes(args.voice))) throw new ConvexError("Episode voice unavailable");
    // Same authenticated speech allowance as the rest of L2; gameplay mocks don't bypass access.
    const profile = await requireAiAccess(ctx, "speech", 300);
    return await withL2AiTrace({
      actorId: String(profile._id), feature: "life_speech", sessionId: episodeId,
      properties: { "life.learning_profile_id": String(profile.learningProfileId), "life.voice": args.voice, "life.language": language },
    }, async () => Buffer.from(await generateConversationalSpeechFile(text, { voice: args.voice, language })).toString("base64"));
  },
});
