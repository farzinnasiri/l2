import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { CONVERSATION_FOCUS_LIMITS } from "../../../src/domains/coaching/policy";
import {
  L2_SURFACE_LIMITS,
  type CoachSurfaceContextDraft,
  type CoachSurfaceRef,
} from "../../../src/domains/l2-presence/model";
import { verifiedReadingLabSelection } from "./lab_session";

type ReadingListSurfaceRef = Extract<CoachSurfaceRef, { kind: "reading_list" }>;
type ReadingSurfaceRef = Extract<CoachSurfaceRef, { kind: "reading" }>;
type ReadingLabListSurfaceRef = Extract<CoachSurfaceRef, { kind: "reading_lab_list" }>;
type ReadingLabSurfaceRef = Extract<CoachSurfaceRef, { kind: "reading_lab" }>;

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

export async function resolveReadingLabListCoachContext(
  ctx: QueryCtx,
  learningProfile: Doc<"learningProfiles">,
  surface: ReadingLabListSurfaceRef,
): Promise<CoachSurfaceContextDraft> {
  const uniqueIds = [...new Set(surface.readingLabSessionIds)];
  if (uniqueIds.length !== surface.readingLabSessionIds.length || uniqueIds.length > L2_SURFACE_LIMITS.maxReadingListItems) {
    throw new ConvexError(`Choose up to ${L2_SURFACE_LIMITS.maxReadingListItems} unique Reading Lab readings`);
  }
  const readings = (await Promise.all(uniqueIds.map((readingId) => ctx.db.get(readingId))))
    .filter((reading): reading is Doc<"readingLabPieces"> => Boolean(
      reading
      && reading.learningProfileId === learningProfile._id
      && reading.status === "ready",
    ));

  return {
    kind: "reading_lab_list",
    label: "Reading Lab",
    facts: readings.map((reading, index) => [
      `Reading ${index + 1}: ${reading.title ?? "Untitled reading"}.`,
      `Topic: ${reading.topic ?? reading.request.topic}.`,
      `Format: ${reading.request.format}; progress: ${reading.consumedAt ? 100 : reading.readProgress ?? 0}%; estimated reading time: ${Math.max(1, Math.ceil((reading.estimatedReadTime ?? 60) / 60))} minute(s).`,
    ].join(" ")),
    transientState: ["The learner is viewing their Reading Lab collection."],
    material: [],
    omissions: readings.length < uniqueIds.length
      ? [{ code: "reference_unavailable", message: `${uniqueIds.length - readings.length} unavailable Reading Lab reference(s) were omitted.` }]
      : [],
  };
}

export async function resolveReadingLabCoachContext(
  ctx: QueryCtx,
  learningProfile: Doc<"learningProfiles">,
  surface: ReadingLabSurfaceRef,
): Promise<CoachSurfaceContextDraft> {
  const reading = await ctx.db.get(surface.readingLabSessionId);
  if (!reading || reading.learningProfileId !== learningProfile._id || reading.status !== "ready") {
    throw new ConvexError("Reading Lab reading is unavailable");
  }

  const hasSelection = surface.selectedText !== undefined || surface.contextSentence !== undefined;
  let selection: { text: string; context: string } | undefined;
  if (hasSelection) {
    if (surface.selectedText === undefined || surface.contextSentence === undefined) {
      throw new ConvexError("A passage requires its sentence context");
    }
    const wordCount = surface.selectedText.trim().split(/\s+/).filter(Boolean).length;
    if (wordCount > CONVERSATION_FOCUS_LIMITS.maxSelectedPassageWords || surface.selectedText.length > CONVERSATION_FOCUS_LIMITS.maxSelectedPassageChars) {
      throw new ConvexError("Select up to 5 words");
    }
    selection = verifiedReadingLabSelection(reading, surface.selectedText, surface.contextSentence);
    if (selection.context.length > CONVERSATION_FOCUS_LIMITS.maxPassageContextChars) {
      throw new ConvexError("The selected passage context is too long");
    }
  }

  const sourceText = (reading.paragraphs ?? [])
    .map((paragraph) => paragraph.sentences.map((sentence) => sentence.text).join(" "))
    .join("\n\n");
  return {
    kind: "reading_lab",
    label: reading.title ?? "Reading Lab",
    facts: [
      `Reading title: ${reading.title ?? "Untitled reading"}.`,
      `Topic: ${reading.topic ?? reading.request.topic}.`,
      `Format: ${reading.request.format}; difficulty: ${reading.request.difficulty}; progress: ${reading.consumedAt ? 100 : reading.readProgress ?? 0}%.`,
      ...(selection ? [`The learner selected “${selection.text}”. Give this selection priority.`] : []),
    ],
    transientState: [],
    material: [
      ...(selection ? [{ label: "selected passage context", text: selection.context, kind: "product_content" as const }] : []),
      { label: "Reading Lab text", text: sourceText, kind: "product_content" },
    ],
    omissions: [],
  };
}
