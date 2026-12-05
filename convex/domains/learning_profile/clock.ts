import type { Doc } from "../../_generated/dataModel";

export function learnerTimeZone(profile: Pick<Doc<"learningProfiles">, "budgetTimeZone">) {
  return profile.budgetTimeZone ?? "UTC";
}
