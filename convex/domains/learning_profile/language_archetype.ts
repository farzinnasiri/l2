import { ConvexError } from "convex/values";
import { languageArchetypeFor } from "../../../src/domains/learning-profile/language-archetypes";

export function validatedLanguageArchetype(language: string, id?: string | null) {
  if (id == null) return null;
  if (!languageArchetypeFor(language, id)) {
    throw new ConvexError("Choose an expression style for this learning language");
  }
  return id;
}
