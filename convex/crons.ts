import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
import { READING_CONFIG } from "../src/domains/reading/config";

const crons = cronJobs();

// Hourly dispatch provides bounded retries while the user/date claim prevents duplicates.
crons.interval(
  "dispatch daily readings",
  { hours: READING_CONFIG.cronIntervalHours },
  internal.readingScheduler.dispatch,
  {},
);

crons.interval(
  "maintain coach appointments",
  { hours: 1 },
  internal.coachAppointmentScheduler.dispatch,
  {},
);

crons.interval(
  "send coach appointment reminders",
  { minutes: 5 },
  internal.pushNotifications.dispatchDue,
  {},
);

crons.interval(
  "send coach appointment email reminders",
  { minutes: 5 },
  internal.coachReminders.dispatchEmailDue,
  {},
);

crons.interval(
  "clean up delivered coach reminder emails",
  { hours: 24 },
  internal.coachReminders.cleanupDeliveredEmails,
  {},
);

export default crons;
