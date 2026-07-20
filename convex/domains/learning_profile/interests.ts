import { ConvexError } from "convex/values";
import {
  interestById,
  MAX_READING_INTERESTS,
} from "../../../src/domains/learning-profile/interests";
import { normalizeDeliveryInterestIds } from "../../../src/domains/reading/delivery-interests";

export function validatedInterests(interests: string[]) {
  if (interests.some((interest) => !interestById(interest))) {
    throw new ConvexError("Choose interests from the available list");
  }
  if (new Set(interests).size > MAX_READING_INTERESTS) {
    throw new ConvexError(`Choose up to ${MAX_READING_INTERESTS} interests`);
  }
  return normalizeDeliveryInterestIds(interests);
}
