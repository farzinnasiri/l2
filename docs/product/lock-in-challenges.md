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
| Today | The Challenge day's block | L2's light daily plan (review, Everyday 1000, catch-up, time outside L2) |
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
suggestions, Everyday 1000 and catch-up step aside, so there is one list and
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

## Maintenance

Without an active Challenge, today's plan is L2's light plan: review, Everyday
1000, catch-up and time outside L2. The Plan tab shows the Language Battery,
the Language Level and the Challenges to start.

## What this replaces

- The weekly time budget, practice days per week and weekly check-in
  ("Teacher agreement"): a Challenge carries its own schedule.
- The 16-week consistency heatmap: finished Challenges are the history.
- Learning goals with dated real-world commitments from the planning
  conversation: the Challenge's outcome and final test take their place.
  Planning with L2 returns as "Make a Challenge with L2", which builds a
  custom Challenge from the same parts.
- Daily Mood as a Home sheet.

## Persistence

`challengeEnrollments` holds one row per Learning Profile and Challenge: the
current attempt's `startedOn`, `endsOn`, `timeZone`, `currentStepKey`, status
(`active`, `completed`, `expired`, `stopped`) and `extendedAt`.
`challengeStepResults` records each met step; an attempt counts results
recorded since its `startedAt`. Expiry is decided from the local date and
persisted the next time today's plan is prepared.

Today's block is stored as ordinary Learning Activities (`masteryMissions`)
with `fixed_commitment` slots and `lock_in:` activity ids, so completion,
evidence and Home's Up next use the existing plan machinery. Each activity
carries `estimatedMinutes`.
