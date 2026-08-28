import { ConvexError } from "convex/values";
import type { PreparedTerm } from "../../../src/domains/vocabulary/preparation";
import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { emitSuccess } from "../../platform/observability/wide_events";

function normalized(value: string) {
  return value.trim().toLocaleLowerCase();
}

export function validatedPreparedTerms(
  terms: PreparedTerm[],
  count: number,
  excludedTerms: string[],
): PreparedTerm[] {
  const exclusions = new Set(excludedTerms.map(normalized));
  const seen = new Set<string>();
  const cleaned = terms.map((item) => ({
    term: item.term.trim(),
    meaning: item.meaning.trim(),
    grammaticalContext: item.grammaticalContext.trim(),
    contextPhrase: item.contextPhrase.trim(),
    contextTranslation: item.contextTranslation.trim(),
  }));

  for (const item of cleaned) {
    if (Object.values(item).some((value) => !value)) {
      throw new ConvexError("The generated Term set was incomplete. Please try again.");
    }
    const key = normalized(item.term);
    if (seen.has(key) || exclusions.has(key)) {
      throw new ConvexError("The generated Term set contained duplicates. Please try again.");
    }
    seen.add(key);
  }
  if (cleaned.length !== count) {
    throw new ConvexError(`Expected ${count} Terms but received ${cleaned.length}. Please try again.`);
  }
  return cleaned;
}

export async function insertPreparedTerms(
  ctx: MutationCtx,
  learningProfile: Doc<"learningProfiles">,
  terms: PreparedTerm[],
) {
  const termsInBatch = new Set<string>();
  const now = Date.now();
  for (const [index, term] of terms.entries()) {
    const termLower = term.term.trim().toLowerCase();
    const storedDuplicate = await ctx.db
      .query("terms")
      .withIndex("by_learningProfileId_and_termLower", (q) =>
        q
          .eq("learningProfileId", learningProfile._id)
          .eq("termLower", termLower),
      )
      .first();
    if (termsInBatch.has(termLower) || storedDuplicate) {
      throw new ConvexError(
        "A generated Term already exists in your library. Please try again.",
      );
    }
    termsInBatch.add(termLower);
    await ctx.db.insert("terms", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      term: term.term.trim(),
      termLower,
      meanings: [{
        translation: term.meaning.trim(),
        grammaticalContext: term.grammaticalContext.trim(),
        examples: [{
          text: term.contextPhrase.trim(),
          translation: term.contextTranslation.trim(),
        }],
      }],
      favorite: false,
      isArchived: false,
      status: 0,
      reviewCount: 0,
      lastReviewedAt: null,
      createdAt: now + index,
      updatedAt: now + index,
    });
  }
  await emitSuccess(
    ctx,
    "initial_terms_prepared",
    String(learningProfile.userId),
    {
      "learning_profile.id": String(learningProfile._id),
      "terms.saved_count": terms.length,
    },
  );
}
