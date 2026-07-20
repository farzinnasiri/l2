import type { Doc } from "../../../../convex/_generated/dataModel";
import type { Learner } from "../model";

export function learnerFromDoc(account: Doc<"users">): Learner {
  return {
    displayName: account.displayName ?? "Learner",
    birthYear: account.birthYear ?? 2000,
    timezoneOffsetMinutes: account.timezoneOffsetMinutes,
    introWalkthroughStatus: account.introWalkthroughStatus,
  };
}
