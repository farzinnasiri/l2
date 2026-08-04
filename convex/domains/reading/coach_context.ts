import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { CONVERSATION_FOCUS_LIMITS } from "../../../src/domains/coaching/policy";
import {
  L2_SURFACE_LIMITS,
  type CoachSurfaceContextDraft,
  type CoachSurfaceRef,
} from "../../../src/domains/l2-presence/model";

type ReadingListSurfaceRef = Extract<CoachSurfaceRef, { kind: "reading_list" }>;
type ReadingSurfaceRef = Extract<CoachSurfaceRef, { kind: "reading" }>;

function normalizeSourceText(value: string) {
  return value.trim().replace(/\s+/g, " ").normalize("NFC");
}

export async function resolveReadingListCoachContext(
  ctx: QueryCtx,
  learningProfile: Doc<"learningProfiles">,
  surface: ReadingListSurfaceRef,
): Promise<CoachSurfaceContextDraft> {
  const uniqueIds = [...new Set(surface.readingIds)];
  if (uniqueIds.length !== surface.readingIds.length || uniqueIds.length > L2_SURFACE_LIMITS.maxReadingListItems) {
    throw new ConvexError(`Choose up to ${L2_SURFACE_LIMITS.maxReadingListItems} unique Readings`);
  }
  const readings = (await Promise.all(uniqueIds.map((readingId) => ctx.db.get(readingId))))
    .filter((reading): reading is Doc<"digestItems"> => Boolean(
      reading
      && reading.learningProfileId === learningProfile._id
      && !reading.isDeleted,
    ));

  return {
    kind: "reading_list",
    label: "Readings",
    facts: [
      ...readings.map((reading, index) => [
        `Reading ${index + 1}: ${reading.title}.`,
        `Topic: ${reading.topic || "not specified"}.`,
        `Origin: ${reading.origin ?? "daily"}; status: ${reading.status}; progress: ${reading.readProgress ?? 0}%; bookmarked: ${reading.isBookmarked ? "yes" : "no"}; estimated reading time: ${Math.max(1, Math.ceil(reading.estimatedReadTime / 60))} minute(s).`,
      ].join(" ")),
    ],
    transientState: [`The interface reports that the learner is viewing the ${surface.filter} collection.`],
    material: [],
    omissions: [
      ...(readings.length < uniqueIds.length
        ? [{ code: "reference_unavailable" as const, message: `${uniqueIds.length - readings.length} unavailable Reading reference(s) were omitted.` }]
        : []),
    ],
  };
}

export async function resolveReadingCoachContext(
  ctx: QueryCtx,
  learningProfile: Doc<"learningProfiles">,
  surface: ReadingSurfaceRef,
): Promise<CoachSurfaceContextDraft> {
  const reading = await ctx.db.get(surface.readingId);
  if (!reading || reading.learningProfileId !== learningProfile._id || reading.isDeleted) {
    throw new ConvexError("Reading is unavailable");
  }

  const hasSelection = surface.selectedText !== undefined || surface.contextSentence !== undefined;
  let selectedText: string | undefined;
  let contextSentence: string | undefined;
  const sourceText = normalizeSourceText(reading.paragraphs.map((paragraph) => paragraph.text).join(" "));
  if (hasSelection) {
    if (surface.selectedText === undefined || surface.contextSentence === undefined) {
      throw new ConvexError("A passage requires its sentence context");
    }
    selectedText = normalizeSourceText(surface.selectedText);
    contextSentence = normalizeSourceText(surface.contextSentence);
    const wordCount = selectedText.split(/\s+/).filter(Boolean).length;
    if (!selectedText || wordCount > CONVERSATION_FOCUS_LIMITS.maxSelectedPassageWords || selectedText.length > CONVERSATION_FOCUS_LIMITS.maxSelectedPassageChars) {
      throw new ConvexError("Select up to 5 words");
    }
    if (!contextSentence || contextSentence.length > CONVERSATION_FOCUS_LIMITS.maxPassageContextChars || !contextSentence.includes(selectedText) || !sourceText.includes(contextSentence)) {
      throw new ConvexError("The selected passage is not in this Reading");
    }
  }

  return {
    kind: "reading",
    label: reading.title,
    facts: [
      `Reading title: ${reading.title}.`,
      `Topic: ${reading.topic || "not specified"}.`,
      `Status: ${reading.status}; progress: ${reading.readProgress ?? 0}%; bookmarked: ${reading.isBookmarked ? "yes" : "no"}.`,
      ...(selectedText ? [`The learner selected “${selectedText}”. Give this selection priority.`] : []),
    ],
    transientState: [],
    material: [
      ...(contextSentence ? [{ label: "selected passage context", text: contextSentence, kind: "product_content" as const }] : []),
      { label: "Reading text", text: sourceText, kind: "product_content" },
    ],
    omissions: [],
  };
}
