"use node";

import { createHash } from "node:crypto";
import { ConvexError, v } from "convex/values";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { SPECIALIZED_AI_MODELS } from "../../platform/ai/models";
import { generateSpeechFile } from "../../platform/ai/service";
import {
  COMMITMENT_NARRATION,
  COMMITMENT_NARRATION_DIRECTION,
  COMMITMENT_NARRATION_VERSION,
  COMMITMENT_NARRATION_VOICE,
} from "../../../src/domains/learning-profile/commitment-narration";

const generateAll = action({
  args: { replace: v.optional(v.boolean()) },
  returns: v.object({ generated: v.number(), unchanged: v.number() }),
  handler: async (ctx, args) => {
    const state: {
      isAdmin: boolean;
      assets: Array<{ beatId: string; storageId: string; contentHash: string }>;
    } = await ctx.runQuery(internal.domains.learning_profile.commitment_narration_interface.getGenerationState, {
      version: COMMITMENT_NARRATION_VERSION,
    });
    if (!state.isAdmin) throw new ConvexError("Admin access required");

    const existingByBeat = new Map(state.assets.map((asset) => [asset.beatId, asset]));
    let generated = 0;
    let unchanged = 0;

    for (const script of COMMITMENT_NARRATION) {
      const contentHash = createHash("sha256")
        .update(JSON.stringify({
          text: script.text,
          direction: COMMITMENT_NARRATION_DIRECTION,
          voice: COMMITMENT_NARRATION_VOICE,
          model: SPECIALIZED_AI_MODELS.speech,
          version: COMMITMENT_NARRATION_VERSION,
        }))
        .digest("hex");
      const existing = existingByBeat.get(script.beatId);
      if (!args.replace && existing?.contentHash === contentHash) {
        unchanged += 1;
        continue;
      }

      const bytes = await generateSpeechFile(script.text, {
        voiceId: COMMITMENT_NARRATION_VOICE,
        instructions: COMMITMENT_NARRATION_DIRECTION,
        responseFormat: "mp3",
      });
      const audioBuffer = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(audioBuffer).set(bytes);
      const storageId = await ctx.storage.store(new Blob([audioBuffer], { type: "audio/mpeg" }));
      const replacedStorageId = await ctx.runMutation(
        internal.domains.learning_profile.commitment_narration_interface.saveGeneratedAsset,
        {
          beatId: script.beatId,
          version: COMMITMENT_NARRATION_VERSION,
          storageId,
          contentHash,
          voice: COMMITMENT_NARRATION_VOICE,
          model: SPECIALIZED_AI_MODELS.speech,
        },
      );
      if (replacedStorageId) await ctx.storage.delete(replacedStorageId);
      generated += 1;
    }

    return { generated, unchanged };
  },
});

export {
  generateAll,
};
