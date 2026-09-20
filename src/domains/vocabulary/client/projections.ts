import type { Doc } from "../../../../convex/_generated/dataModel";
import type { Term } from "@/domains/vocabulary/model";
import { termIdFromDocument } from "@/domains/vocabulary/client/identifiers";

export function termFromDoc(doc: Doc<"terms">): Term {
  return {
    id: termIdFromDocument(doc._id),
    term: doc.term,
    termLower: doc.termLower,
    meanings: doc.meanings,
    notes: doc.notes,
    favorite: doc.favorite,
    status: doc.status,
    reviewCount: doc.reviewCount,
    lastReviewedAt: doc.lastReviewedAt,
    catalogTrack: doc.catalogTrack,
    catalogPriority: doc.catalogPriority,
    catalogRank: doc.catalogRank,
    catalogOrder: doc.catalogOrder,
    catalogStep: doc.catalogStep,
    catalogExamples: doc.catalogExamples?.map((example) => ({
      text: example.contextPhrase,
      translation: example.contextTranslation,
    })),
    labels: doc.labels,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
