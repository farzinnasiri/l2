# Transactional email templates

The files in this directory are retained as design references for the previous
published-template implementation. The current coach appointment email is
rendered by `convex/platform/notifications/coach_appointment_email.ts`, so
adaptive copy deploys with the application.

If the legacy template is edited for reference, update and publish it explicitly:

```bash
resend templates update coach-appointment-reminder \
  --html-file emails/coach-appointment-reminder.html \
  --text-file emails/coach-appointment-reminder.txt
resend templates publish coach-appointment-reminder
```

Updating creates a draft in Resend. The live reminder does not change until the
second command publishes that draft.
