# Lock-in Challenges

L2 is organised around one unit: the **Lock-in Challenge**. Learning happens in
short, intense, deadline-bound stretches. Everything between lock-ins is
**maintenance**: light contact that keeps the language warm and leads to the
next lock-in.

A steady 20–30 minutes a day maintains a language. A learner who wants to
move forward locks in: a concrete real-world outcome, a fixed end date, and a
daily block big enough to change what they can do.

## The two modes

| | Lock-in | Maintenance |
|---|---|---|
| When | One Challenge is active | No active Challenge |
| Today | The Challenge day's block | L2's light daily plan (review, Everyday 1000, time outside L2) |
| Home "Up next" | The next part of today's block | The next maintenance activity |
| Plan tab | The Challenge: day, deadline, steps, today's block | Language Battery, Language Level, and the Challenges to start |
| Language Battery | Not shown; the deadline is the pressure | Shown; a cooling battery points to the next lock-in |

Only one Challenge is active at a time. Starting a second one stops the first.

## A Challenge

An authored Challenge (`src/domains/challenges/packs/`) has:

- **Outcome**: the real-world capability, in one sentence. It is the
  Challenge's promise, for example "Order, book and pay at a bar or restaurant
  without switching to English."
- **Days** and **daily minutes**: the size of the commitment, shown before
  starting ("7 days · about 45 min a day · ends Sun 13 Dec") and on every day
  after.
- **Steps**: ordered exchanges. Each step has the phrases it needs, a Learn with
  L2 communication target, and a roleplay scored against the step's criterion.
- **Final test**: the last step. A roleplay that puts the whole outcome
  together under realistic pressure.

### A Challenge day

Each day's block is the current step, in three parts, each with its minutes:

1. **Words** (~10 min): practise the step's phrases, saved to the Library under
   the Challenge's short label when the Challenge starts. L2 provides them, so
   they don't count as the learner's captures.
2. **Learn** (~20 min): a Learn with L2 practice of the step's communication
   target at the learner's level.
3. **Roleplay** (~15 min): the step's roleplay. A roleplay that meets the step's
   criterion completes the step; the next day moves to the next step.

The final test day has one part: the final roleplay.

The block is today's plan. While a Challenge is active, L2's ordinary daily
suggestions and Everyday 1000 step aside, so there is one list and
its count matches its rows.

Finishing today's block early offers **Keep going**: the current step's block
is added to today again. If today's roleplay met its criterion, that is already
the next step. Locking in harder is allowed; the deadline only bounds the
slowest pace.

A roleplay that misses the criterion still finishes today's part. The step
stays current, so the next day repeats it with a fresh variant. Progress is
measured by met criteria, not by sessions opened.

### Daily Mood

Daily Mood sizes the day. L2 asks once, on the Challenge card, before today's
block starts, never as a sheet over Home. A low day drops the Learn part; the
deadline does not move. A neutral or good day keeps the full block.

### Deadline, extension, result

- The end date is `start + days − 1` in the time zone the Challenge started in.
- A missed day does not move it. The Challenge shows how many steps remain and
  how many days are left.
- **Extend** adds three days, once per attempt.
- Passing the final test completes the Challenge.
- When the end date passes first, the Challenge **expires**. It stays visible
  with what was met. **Try again** starts a new attempt from step one with a
  new end date; the Library phrases stay.
- **Stop** ends the attempt now. Nothing is deleted.

### Finale: doing it for real

Each Challenge ends with a **finale**: one small real-world thing to do before
the deadline, such as ordering at a real bar. It shows on the lock-in card
with **I did it**; the learner's word is the record (`finaleDoneAt`). The
final test completes the lock-in; the finale is the point of it. This replaces
the planning conversation's dated commitments, which could sit overdue for
months.

## Make a Challenge with L2

The learner says what they want to be able to do and by when, picks 5, 7, 10
or 14 days and a short (phrases and a roleplay, about 25 minutes) or full
(adds a lesson, about 45 minutes) day. L2 writes a Challenge from the same
parts as the authored ones: steps from easiest to hardest, phrases, a final
test and a finale. It has fewer steps than days, so a step can be repeated.

It's a draft until the learner locks in; then it's saved in their Challenge
list to retry, marked "Made with L2", and can be removed when it isn't
running. In Main Chat, L2 offers the same thing as a challenge card when the
learner wants to get ready for something. Rules live in
`src/domains/challenges/make-challenge.ts` and `validate.ts`; the generator is
`convex/domains/learning_plan/challenge_builder.ts`.

## Maintenance

Without an active Challenge, today's plan is L2's light plan of about 30
minutes, Everyday 1000 included: L2 keeps its highest-priority activities and
drops what doesn't fit. "Add more activities" is still there. The Plan tab
shows the Language Battery, the Language Level and the Challenges to start.

## What this replaces

- The weekly time budget, practice days per week and weekly check-in
  ("Teacher agreement"): a Challenge carries its own schedule.
- The 16-week consistency heatmap: finished Challenges are the history.
- Learning goals with dated real-world commitments from the planning
  conversation: the Challenge's outcome, final test and finale take their
  place. Planning with L2 is now "Make a Challenge with L2".
- The 30-day Catch-up Journey: it's the "Your Day, in Italian" Challenge.
- Daily Mood as a Home sheet.

The planning and Catch-up code is gone, including their feature flags, chat
cards, prompts, reminder emails and tables. Old `plan_proposal` and
`attempt_receipt` cards in chat history show as unavailable, and old
`catch_up` activity rows keep their launch kind so history still validates.

## Persistence

`challengeEnrollments` holds one row per Learning Profile and Challenge: the
current attempt's `startedOn`, `endsOn`, `timeZone`, `currentStepKey`, status
(`active`, `completed`, `expired`, `stopped`), `extendedAt` and
`finaleDoneAt`. Challenges made with L2 live in `customChallenges` (keys start
with `custom_`), as a draft until the learner locks in and saved after.
`challengeStepResults` records each met step; an attempt counts results
recorded since its `startedAt`. Expiry is decided from the local date and
persisted the next time today's plan is prepared.

Today's block is stored as ordinary Learning Activities (`masteryMissions`)
with `fixed_commitment` slots and `lock_in:` activity ids, so completion,
evidence and Home's Up next use the existing plan machinery. Each activity
carries `estimatedMinutes`.
