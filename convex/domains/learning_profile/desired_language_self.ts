import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import {
  isCompleteDesiredLanguageSelf,
  type DesiredLanguageSelf,
} from "../../../shared/learning-profile/desired_language_self_catalog";

export function validatedDesiredLanguageSelf(value: DesiredLanguageSelf) {
  if (!isCompleteDesiredLanguageSelf(value)) {
    throw new ConvexError("Choose at least one life context and one personal quality.");
  }
  return value;
}

export function desiredLanguageSelfForCompletedProfile(profile: Doc<"learningProfiles">) {
  if (!profile.desiredLanguageSelf) {
    throw new ConvexError("This completed learning profile is missing its desired language self.");
  }
  return validatedDesiredLanguageSelf(profile.desiredLanguageSelf);
}
