import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { nextSrsLevel } from "../vocabulary/policy";
import { applyPracticeReview } from "../vocabulary/review";
import { termForWord } from "./library_words";
import type { ZoneLevelUp, ZoneOutcome, ZoneSay } from "../../../shared/zone/model";

export async function settleWord(ctx: MutationCtx, input: {
  session: Doc<"zoneSessions">;
  profile: Doc<"learningProfiles">;
  word: { text: string; termId?: Id<"terms"> };
  say: ZoneSay;
  outcome: ZoneOutcome;
  helped: boolean;
  usedWord: boolean;
  now: number;
}): Promise<{ termId: string | null; level: number | null; levelUp: ZoneLevelUp | null }> {
  const { session, profile, word, now } = input;
  const term = word.termId ? await ctx.db.get(word.termId) : await termForWord(ctx, profile._id, word.text);
  if (!term || term.isArchived || term.learningProfileId !== profile._id || input.say === "tap" || input.outcome === "skip") {
    return { termId: null, level: term && !term.isArchived && term.learningProfileId === profile._id ? term.status : null, levelUp: null };
  }
  const termId = String(term._id);
  if (session.settledTerms.includes(termId)) return { termId, level: term.status, levelUp: null };
  if (input.outcome !== "right" || input.helped || !input.usedWord) return { termId, level: term.status, levelUp: null };
  const recalled = input.say === "type" || input.say === "write";
  const next = nextSrsLevel({ level: term.status, lastReviewedAt: term.lastReviewedAt }, { outcome: "promote", recalled, reviewedAt: now });
  if (next.level <= term.status) return { termId: next.held === "needs_recall" ? null : termId, level: term.status, levelUp: null };
  await applyPracticeReview(ctx, {
    term, userId: profile.userId, outcome: "promote", recalled, source: { zoneSessionId: session._id }, reviewedAt: now,
  });
  return { termId, level: next.level, levelUp: { term: term.term, from: term.status, to: next.level } };
}
