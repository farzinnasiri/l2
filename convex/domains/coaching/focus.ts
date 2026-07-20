import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { CONVERSATION_FOCUS_LIMITS } from "../../../src/domains/coaching/policy";
import type { ConversationFocusRequest } from "../../../src/domains/coaching/model-focus";

type ReadCtx = QueryCtx | MutationCtx;

export function withOpeningStatus(
  focus: NonNullable<Doc<"chatSessions">["conversationFocus"]>,
  openingStatus: "not_requested" | "complete" | "failed",
) {
  const next = { ...focus };
  delete next.openingClaimedAt;
  return { ...next, openingStatus };
}

function normalizeSourceText(value: string) {
  return value.trim().replace(/\s+/g, " ").normalize("NFC");
}

export async function validateConversationFocus(
  ctx: ReadCtx,
  learningProfile: Doc<"learningProfiles">,
  request: ConversationFocusRequest,
  openingStatus: "not_requested" | "pending",
) {
  const attachedAt = Date.now();
  if (request.kind === "terms") {
    const uniqueIds = [...new Set(request.termIds)];
    if (uniqueIds.length < 1 || uniqueIds.length > CONVERSATION_FOCUS_LIMITS.maxTerms || uniqueIds.length !== request.termIds.length) {
      throw new ConvexError("Choose between 1 and 5 unique terms");
    }
    const terms = await Promise.all(uniqueIds.map((id) => ctx.db.get(id)));
    if (terms.some((term) => !term || term.isArchived || term.learningProfileId !== learningProfile._id)) {
      throw new ConvexError("One or more terms are unavailable");
    }
    return {
      kind: "terms" as const,
      status: "active" as const,
      source: request.source,
      language: learningProfile.language,
      termIds: uniqueIds,
      termLabels: terms.map((term) => term!.term),
      attachedAt,
      openingStatus,
    };
  }

  const reading = await ctx.db.get(request.readingId);
  if (!reading || reading.learningProfileId !== learningProfile._id || reading.isDeleted) {
    throw new ConvexError("Reading is unavailable");
  }
  const hasSelectedText = request.selectedText !== undefined;
  const hasContext = request.contextSentence !== undefined;
  if (hasSelectedText !== hasContext) throw new ConvexError("A passage requires its sentence context");
  let selectedText: string | undefined;
  let contextSentence: string | undefined;
  if (hasSelectedText && hasContext) {
    selectedText = normalizeSourceText(request.selectedText!);
    contextSentence = normalizeSourceText(request.contextSentence!);
    const wordCount = selectedText.split(/\s+/).filter(Boolean).length;
    if (!selectedText || wordCount > CONVERSATION_FOCUS_LIMITS.maxSelectedPassageWords || selectedText.length > CONVERSATION_FOCUS_LIMITS.maxSelectedPassageChars) {
      throw new ConvexError("Select up to 5 words");
    }
    if (!contextSentence || contextSentence.length > CONVERSATION_FOCUS_LIMITS.maxPassageContextChars || !contextSentence.includes(selectedText)) {
      throw new ConvexError("The selected passage context is invalid");
    }
    const sourceText = normalizeSourceText(reading.paragraphs.map((paragraph) => paragraph.text).join(" "));
    if (!sourceText.includes(contextSentence)) throw new ConvexError("The selected passage is not in this reading");
  }
  return {
    kind: "reading" as const,
    status: "active" as const,
    source: request.source,
    language: learningProfile.language,
    readingId: request.readingId,
    title: reading.title,
    origin: reading.origin ?? "daily" as const,
    selectedText,
    contextSentence,
    attachedAt,
    openingStatus,
  };
}

export async function conversationFocusPreview(ctx: ReadCtx, generalConversation: Doc<"chatSessions">) {
  const focus = generalConversation.conversationFocus;
  if (!focus) return null;
  if (focus.kind === "terms") {
    const terms = (await Promise.all(focus.termIds.map((id) => ctx.db.get(id))))
      .filter((term): term is Doc<"terms"> => Boolean(term && term.learningProfileId === generalConversation.learningProfileId && !term.isArchived));
    return {
      kind: "terms" as const,
      status: focus.status,
      source: focus.source,
      language: focus.language,
      attachedAt: focus.attachedAt,
      openingStatus: focus.openingStatus,
      terms: terms.map((term) => ({ id: term._id, term: term.term, translations: term.meanings.slice(0, 5).map((meaning) => meaning.translation) })),
      labels: focus.termLabels,
      missingCount: focus.termIds.length - terms.length,
      available: terms.length > 0,
    };
  }
  const reading = await ctx.db.get(focus.readingId);
  const available = Boolean(reading && reading.learningProfileId === generalConversation.learningProfileId && !reading.isDeleted);
  return {
    kind: "reading" as const,
    status: focus.status,
    source: focus.source,
    language: focus.language,
    attachedAt: focus.attachedAt,
    openingStatus: focus.openingStatus,
    readingId: focus.readingId,
    title: focus.title,
    origin: focus.origin,
    hasPassage: Boolean(focus.selectedText),
    available,
    readProgress: available ? reading?.readProgress : undefined,
  };
}
