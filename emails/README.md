# Transactional email templates

The files in this directory are the versioned source for templates published to
Resend. Convex sends the published template by its stable alias.

After editing the coach reminder, update and publish it explicitly:

```bash
resend templates update coach-appointment-reminder \
  --html-file emails/coach-appointment-reminder.html \
  --text-file emails/coach-appointment-reminder.txt
resend templates publish coach-appointment-reminder
```

Updating creates a draft in Resend. The live reminder does not change until the
second command publishes that draft.
