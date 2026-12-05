import type { Id } from "@backend/_generated/dataModel";
import { termId, type TermId } from "@backend/domains/vocabulary/model";

export function termIdFromDocument(id: Id<"terms">): TermId {
  return termId(String(id));
}

export function termIdToDocument(id: TermId): Id<"terms"> {
  return id as unknown as Id<"terms">;
}
