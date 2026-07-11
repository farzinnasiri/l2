import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
import { FEED_CONFIG } from "../src/constants/feed";

const crons = cronJobs();

// Hourly dispatch provides bounded retries while the user/date claim prevents duplicates.
crons.interval(
  "dispatch daily digests",
  { hours: FEED_CONFIG.cronIntervalHours },
  internal.digestScheduler.dispatch,
  {},
);

export default crons;
