"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useCatchUpClock } from "./use-catch-up-clock";

export function useCatchUpJourney(learningProfileId: Id<"learningProfiles">) {
  const [refreshKey, refresh] = useState(0);
  const data = useQuery(api.domains.learning_plan.catch_up_interface.get, {
    learningProfileId,
    refreshKey,
  });
  useCatchUpClock(data?.nextRefreshAt, refresh);
  return data;
}
