"use node";

import { v } from "convex/values";
import { internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { getContextAwareMeaning } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { LANGUAGES } from "../../../src/domains/learning-profile/languages";

export const enrichSavedPhrase = internalAction({
  args: { termId: v.id("terms"), place: v.string(), translation: v.optional(v.string()), attempt: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(internal.domains.vocabulary.interface.phraseEnrichmentContext, { termId: args.termId });
    if (!context) return null;
    const translation = args.translation ?? context.term.meanings[0]?.translation ?? "";
    try {
      const meaning = await withL2AiTrace({
        actorId: String(context.userId), feature: "phrase_pack_meaning", sessionId: String(args.termId),
      }, async () => await getContextAwareMeaning(
        context.term.term,
        `${context.term.term} (${translation}). Situation: ${args.place}.`,
        LANGUAGES[context.term.language].label,
        context.accessPlanKey,
        { preserveTerm: true },
      ));
      await ctx.runMutation(internal.domains.vocabulary.interface.completePhraseEnrichment, {
        termId: args.termId, originalTerm: context.term.term, originalTranslation: translation,
        meaning: { translation: meaning.translation, grammaticalContext: meaning.grammaticalContext, examples: meaning.examples },
      });
    } catch (error) {
      const attempt = args.attempt ?? 0;
      if (attempt >= 2) {
        await ctx.runMutation(internal.domains.vocabulary.interface.failPhraseEnrichment, {
          termId: args.termId,
          originalTerm: context.term.term,
          translation,
        });
        console.error("Phrase meaning enrichment failed", {
          termId: args.termId,
          reason: error instanceof Error ? error.message : String(error),
        });
        return null;
      }
      console.warn("Retrying phrase meaning enrichment", { termId: args.termId, attempt: attempt + 1, reason: error instanceof Error ? error.message : String(error) });
      await ctx.scheduler.runAfter(1000 * (attempt + 1), internal.domains.vocabulary.phrase_pack_actions_interface.enrichSavedPhrase, { ...args, attempt: attempt + 1 });
    }
    return null;
  },
});
