import { env } from "../_generated/server";

/** Pronunciation practice (Say it) is on unless the deployment sets L2_PRONUNCIATION_PRACTICE=0. */
export function pronunciationPracticeEnabled() {
  return env.L2_PRONUNCIATION_PRACTICE !== "0";
}

export function zoneEnabled() {
  return env.L2_ZONE !== "0";
}
