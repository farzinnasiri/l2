import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "release expired coach access claims",
  { minutes: 5 },
  internal.domains.coach_access.interface.releaseExpired,
  {},
);

crons.interval(
  "advance learner days",
  { minutes: 1 },
  internal.domains.learning_profile.clock_interface.advanceEndedDays,
  {},
);

export default crons;
