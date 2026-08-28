"use node";

import { createHash } from "node:crypto";
import { v } from "convex/values";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import { boundedText, requireAiAccess } from "../../platform/ai/access";
import { getContextAwareMeaning } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { LANGUAGES } from "../../../src/domains/learning-profile/languages";

function selectionKey(selectedText: string, contextSentence: string) {
  const normalized = `${selectedText.toLocaleLowerCase()}\n${contextSentence.toLocaleLowerCase()}`
    .replace(/\s+/g, " ")
    .trim();
  return createHash("sha256").update(normalized).digest("hex");
}

function projectGloss(gloss: {
  term: string;
  translation: string;
  grammaticalContext: string;
  contextSentence?: string;
  contextTranslation: string;
  examples?: Array<{ text: string; translation: string }>;
}) {
  return {
    term: gloss.term,
    translation: gloss.translation,
    grammaticalContext: gloss.grammaticalContext,
    examples: gloss.examples ?? (gloss.contextSentence
      ? [{ text: gloss.contextSentence, translation: gloss.contextTranslation }]
      : []),
  };
}

type QuickGloss = ReturnType<typeof projectGloss>;

const getQuickGloss = action({
  args: {
    readingLabSessionId: v.id("readingLabPieces"),
    selectedText: v.string(),
    contextSentence: v.string(),
  },
  handler: async (ctx, args): Promise<QuickGloss> => {
    const selectedText = boundedText(args.selectedText, "Selection", 300);
    const contextSentence = boundedText(args.contextSentence, "Context", 1600);
    const context: { learningProfileId: Id<"learningProfiles"> } = await ctx.runQuery(internal.domains.reading.gloss_interface.getContext, {
      readingLabSessionId: args.readingLabSessionId,
      selectedText,
      contextSentence,
    });
    const key = selectionKey(selectedText, contextSentence);
    const cached: Doc<"readingLabGlosses"> | null = await ctx.runQuery(internal.domains.reading.gloss_interface.getCached, {
      readingLabSessionId: args.readingLabSessionId,
      selectionKey: key,
    });
    if (cached) return projectGloss(cached);

    const profile = await requireAiAccess(ctx, "meaning", 100, context.learningProfileId);
    const result = await withL2AiTrace({
      actorId: String(profile._id),
      feature: "reading_lab_quick_gloss",
      sessionId: String(args.readingLabSessionId),
    }, async () => await getContextAwareMeaning(
      selectedText,
      contextSentence,
      LANGUAGES[profile.learningLanguage].label,
      profile.accessPlanKey,
    ));
    const stored: Doc<"readingLabGlosses"> | null = await ctx.runMutation(internal.domains.reading.gloss_interface.store, {
      readingLabSessionId: args.readingLabSessionId,
      selectionKey: key,
      selectedText,
      contextSentence,
      contextTranslation: result.examples[0]?.translation ?? "",
      ...result,
    });
    if (!stored) throw new Error("Could not cache reading gloss");
    return projectGloss(stored);
  },
});

export { getQuickGloss };
