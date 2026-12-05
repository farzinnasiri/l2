import type { Doc } from "@backend/_generated/dataModel";
import type { Reading } from "@backend/domains/reading/model";

/** Isolates the legacy `digestItems` storage name from the reading domain. */
export function readingFromDoc(doc: Doc<"digestItems">): Reading {
  return {
    id: doc._id,
    title: doc.title,
    topic: doc.topic,
    paragraphs: doc.paragraphs,
    origin: doc.origin ?? "daily",
    importKind: doc.importKind,
    importModel: doc.importModel,
    hook: doc.hook,
    medium: doc.medium,
    sources: doc.sources,
    meta: doc.meta,
    wordCount: doc.wordCount,
    estimatedReadTime: doc.estimatedReadTime,
    status: doc.status,
    readProgress: doc.readProgress,
    currentSentenceIndex: doc.currentSentenceIndex,
    isBookmarked: doc.isBookmarked,
    isDeleted: doc.isDeleted,
    generatedForDate: doc.generatedForDate,
    lastReadAt: doc.lastReadAt,
    completedAt: doc.completedAt,
    createdAt: doc.createdAt,
  };
}
