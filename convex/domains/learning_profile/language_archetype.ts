import { ConvexError } from "convex/values";
import { languageArchetypeFor } from "../../../shared/learning-profile/language_archetypes";

export function validatedLanguageArchetype(language: string, id?: string | null) {
  if (id == null) return null;
  if (!languageArchetypeFor(language, id)) {
    throw new ConvexError("Choose an expression style for this learning language");
  }
  return id;
}
