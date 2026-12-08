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

crons.interval(
  "fail stalled L2 runs and wipe expired ones",
  { minutes: 5 },
  internal.domains.coaching.runs_interface.sweep,
  {},
);

export default crons;
