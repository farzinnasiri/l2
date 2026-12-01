import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
import { READING_CONFIG } from "../src/domains/reading/config";

const crons = cronJobs();

// Hourly dispatch provides bounded retries while the user/date claim prevents duplicates.
crons.interval(
  "dispatch daily readings",
  { hours: READING_CONFIG.cronIntervalHours },
  internal.domains.reading.scheduler_interface.dispatch,
  {},
);

crons.interval(
  "maintain coach appointments",
  { hours: 1 },
  internal.domains.coach_access.appointment_scheduler_interface.dispatch,
  {},
);

crons.interval(
  "send coach appointment reminders",
  { minutes: 5 },
  internal.platform.notifications.push_notifications_interface.dispatchDue,
  {},
);

crons.interval(
  "send coach appointment email reminders",
  { minutes: 5 },
  internal.domains.coach_access.reminder_actions_interface.dispatchEmailDue,
  {},
);

crons.interval(
  "send learning plan commitment reminders",
  { hours: 1 },
  internal.domains.learning_plan.commitment_reminder_actions_interface
    .dispatchDue,
  {},
);

crons.interval(
  "clean up delivered coach reminder emails",
  { hours: 24 },
  internal.domains.coach_access.reminders_interface.cleanupDeliveredEmails,
  {},
);

crons.interval(
  "send catch-up journey reminders",
  { minutes: 15 },
  internal.domains.learning_plan.catch_up_reminders_interface.dispatch,
  {},
);

crons.interval(
  "teacher agreement check-ins and claim cleanup",
  { minutes: 5 },
  internal.domains.coach_access.check_in_interface.tick,
  {},
);

export default crons;
