import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireOwnedLearningProfile } from "../learning_profile/interface";

export function readingLabWordStats(
  paragraphs: Array<{ sentences: Array<{ text: string }> }>,
) {
  let wordCount = 0;
  for (const paragraph of paragraphs) {
    for (const sentence of paragraph.sentences) {
      wordCount += sentence.text.split(/\s+/).filter(Boolean).length;
    }
  }
  return {
    wordCount,
    estimatedReadTime: Math.max(60, Math.ceil((wordCount / 120) * 60)),
  };
}

function normalizedReadingText(value: string) {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim();
}

export function verifiedReadingLabSelection(
  session: Doc<"readingLabPieces">,
  selectedTextInput: string,
  contextSentenceInput: string,
) {
  const selectedText = normalizedReadingText(selectedTextInput);
  const contextSentence = normalizedReadingText(contextSentenceInput);
  const foldedSelection = selectedText.toLocaleLowerCase();
  const foldedContext = contextSentence.toLocaleLowerCase();
  const belongsToSource = Boolean(foldedSelection)
    && foldedContext.includes(foldedSelection)
    && (session.paragraphs ?? []).some((paragraph) => paragraph.sentences.some((sentence) => {
      const sourceText = normalizedReadingText(sentence.text).toLocaleLowerCase();
      return sourceText.includes(foldedSelection) && sourceText.includes(foldedContext);
    }));
  if (!belongsToSource) {
    throw new ConvexError("Select text from the original reading");
  }
  return { text: selectedText, context: contextSentence };
}

export async function requireOwnedReadingLabSession(
  ctx: QueryCtx | MutationCtx,
  id: Id<"readingLabPieces">,
) {
  const session = await ctx.db.get(id);
  if (!session) throw new ConvexError("Reading Lab session not found");
  const { userId } = await requireOwnedLearningProfile(ctx, session.learningProfileId);
  return { session, userId };
}

/** The Reading Lab piece a General Coach conversation shows in history: its latest. */
export async function latestReadingForConversation(
  ctx: QueryCtx | MutationCtx,
  generalConversationId: Id<"chatSessions">,
) {
  return await ctx.db
    .query("readingLabPieces")
    .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", generalConversationId))
    .order("desc")
    .first();
}
