import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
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

export async function requireOwnedReadingLabSession(
  ctx: QueryCtx | MutationCtx,
  id: Id<"readingLabPieces">,
) {
  const session = await ctx.db.get(id);
  if (!session) throw new ConvexError("Reading Lab session not found");
  const { userId } = await requireOwnedLearningProfile(ctx, session.learningProfileId);
  return { session, userId };
}
