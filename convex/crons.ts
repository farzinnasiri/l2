import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "release expired coach access claims",
  { minutes: 5 },
  internal.domains.coach_access.interface.releaseExpired,
  {},
);

export default crons;
