import type { Doc, Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { selectPracticeTerms } from "../practice/selection";

const OLDEST_REVIEWED = 60;
const NEWEST = 40;
const LONGEST_WORD = 40;
const KNOWN_FROM_LEVEL = 2;

export type ZoneWord = { text: string; translation: string; termId: Id<"terms"> };

function shortMeaning(translation: string) {
  return translation.split(/[;,(]/)[0]!.trim() || translation.trim();
}

function asWord(term: Doc<"terms">): ZoneWord | null {
  const translation = shortMeaning(term.meanings[0]?.translation ?? "");
  return translation ? { text: term.term, translation, termId: term._id } : null;
}

async function candidates(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  const [reviewed, newest] = await Promise.all([
    ctx.db.query("terms")
      .withIndex("by_learningProfileId_and_lastReviewedAt", (q) => q.eq("learningProfileId", learningProfileId).gt("lastReviewedAt", null))
      .take(OLDEST_REVIEWED),
    ctx.db.query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", learningProfileId))
      .order("desc")
      .take(NEWEST),
  ]);
  return [...new Map([...reviewed, ...newest].map((term) => [term._id, term])).values()]
    .filter((term) => !term.isArchived && term.term.length <= LONGEST_WORD);
}

export async function libraryWords(ctx: Pick<QueryCtx, "db">, input: {
  learningProfileId: Id<"learningProfiles">; due: number; known: number; avoid: ReadonlySet<string>; now: number;
}) {
  const terms = await candidates(ctx, input.learningProfileId);
  const due = selectPracticeTerms(terms.filter((term) => !input.avoid.has(String(term._id))), 10, "smart", input.now)
    .flatMap((term) => asWord(term) ?? [])
    .slice(0, input.due);
  const known = terms.filter((term) => term.status >= KNOWN_FROM_LEVEL)
    .flatMap((term) => asWord(term) ?? [])
    .slice(0, input.known);
  return { due, known };
}

export async function termForWord(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">, text: string) {
  const matches = await ctx.db.query("terms")
    .withIndex("by_learningProfileId_and_termLower", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("termLower", text.trim().normalize().toLowerCase()))
    .take(4);
  return matches.find((term) => !term.isArchived) ?? null;
}
