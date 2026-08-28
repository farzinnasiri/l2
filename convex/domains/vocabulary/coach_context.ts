import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import {
  L2_SURFACE_LIMITS,
  type CoachSurfaceContextDraft,
  type CoachSurfaceRef,
} from "../../../src/domains/l2-presence/model";

type TermLibrarySurfaceRef = Extract<CoachSurfaceRef, { kind: "term_library" }>;
type TermSurfaceRef = Extract<CoachSurfaceRef, { kind: "term" }>;

function termFact(term: Doc<"terms">, index?: number) {
  const prefix = index === undefined ? "Term" : `Term ${index + 1}`;
  return `${prefix}: ${term.term}. Meanings: ${term.meanings.slice(0, 5).map((meaning) => meaning.translation).join("; ")}. Review level: ${term.status}; reviews: ${term.reviewCount}; favorite: ${term.favorite ? "yes" : "no"}.`;
}

export async function resolveTermLibraryCoachContext(
  ctx: QueryCtx,
  learningProfile: Doc<"learningProfiles">,
  surface: TermLibrarySurfaceRef,
): Promise<CoachSurfaceContextDraft> {
  const uniqueIds = [...new Set(surface.termIds)];
  if (uniqueIds.length !== surface.termIds.length || uniqueIds.length > L2_SURFACE_LIMITS.maxTermListItems) {
    throw new ConvexError(`Choose up to ${L2_SURFACE_LIMITS.maxTermListItems} unique terms`);
  }
  const terms = (await Promise.all(uniqueIds.map((termId) => ctx.db.get(termId))))
    .filter((term): term is Doc<"terms"> => Boolean(
      term
      && term.learningProfileId === learningProfile._id
      && !term.isArchived,
    ));
  return {
    kind: "term_library",
    label: "Term library",
    facts: [
      `The current Library page contains ${terms.length} verified visible term(s). This is the current page, not the learner's total Library size.`,
      ...terms.map((term, index) => termFact(term, index)),
    ],
    transientState: [`The interface reports that the learner is viewing the ${surface.filter} library filter.`],
    material: [],
    omissions: [
      ...(terms.length < uniqueIds.length
        ? [{ code: "reference_unavailable" as const, message: `${uniqueIds.length - terms.length} unavailable term reference(s) were omitted.` }]
        : []),
    ],
  };
}

export async function resolveTermCoachContext(
  ctx: QueryCtx,
  learningProfile: Doc<"learningProfiles">,
  surface: TermSurfaceRef,
): Promise<CoachSurfaceContextDraft> {
  const term = await ctx.db.get(surface.termId);
  if (!term || term.learningProfileId !== learningProfile._id || term.isArchived) {
    throw new ConvexError("Term is unavailable");
  }
  return {
    kind: "term",
    label: term.term,
    facts: [termFact(term)],
    transientState: [],
    material: term.meanings.flatMap((meaning, meaningIndex) =>
      meaning.examples.map((example, exampleIndex) => ({
        label: `example ${meaningIndex + 1}.${exampleIndex + 1}`,
        text: `${example.text}${example.translation ? `\nMeaning: ${example.translation}` : ""}`,
        kind: "product_content" as const,
      }))).slice(0, 5),
    omissions: [],
  };
}
