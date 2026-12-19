import type { Id } from "@backend/_generated/dataModel";
import { type TermId } from "@shared/vocabulary/model";

export function termIdToDocument(id: TermId): Id<"terms"> {
  return id as unknown as Id<"terms">;
}
