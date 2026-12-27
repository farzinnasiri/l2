import { ConvexError } from "convex/values";
import { broadInterestIds, interestLabel, MOST_INTERESTS } from "../../../shared/learning-profile/interest_catalog";

export function validatedInterests(interests: string[]) {
  const unique = [...new Set(interests)];
  if (unique.some((interest) => !interestLabel(interest))) throw new ConvexError("Choose interests from the available list");
  const broad = broadInterestIds(unique);
  if (!broad.length || broad.length > MOST_INTERESTS) throw new ConvexError(`Choose between 1 and ${MOST_INTERESTS} interests`);
  return [...new Set([...unique, ...broad])];
}
