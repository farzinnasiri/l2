# One brain: the build plan

The product page is the "L2 One Brain" artifact. This file is the engineering plan agreed on 2026-12-04 after three independent reviews (Claude, Astra, Gemini). Each stop leaves `main` shippable.

## The rule for the experience

The app keeps its look. Same four tabs, same Home, composer, Plan and Library. What changes is what L2 can do when you talk to it.

- Stops 0 to 2 change nothing on screen. A screen that changes in those stops is a bug.
- Stops 3 and 4 add small details inside existing screens: a reaction on your message, a status line under the face, a change note with Undo, a proposal card with Accept and Decline, a check-in notification.
- Stop 5 adds the only new screen: "What L2 knows" in Settings.
- Random Home invitations, the word "lock-in" and the separate "start a Challenge" flow go away.

## The four knots

1. Three roots. `src/` was a dead Next app wrapped around a live kernel of prompts, policies, packs and flags that Convex and Expo both imported.
2. Two plans. Today (masteryPlans) and Challenges (challengeEnrollments, customChallenges) are separate aggregates, and Coach Schedule is a third clock.
3. Two APIs. Public functions serve the UI; `*ForHarness` copies serve L2. Background work has no identity.
4. Decisions in the client. Invitations, Home greetings and suggestions, Challenge end dates and daily minutes are computed in Expo, so a CLI or MCP client would not get them.

## Target shape

### Roots

- `convex/` owns every decision, prompt, pack and flag.
- `expo/` presents. It reads the backend through `@backend/_generated/*`.
- `shared/` holds values both roots need and nothing that decides: language and proficiency catalogs, wire types, formatting, the wide-event kit. It imports from neither root.

### Contexts (existing names kept)

| Context | Owns |
|---|---|
| Identity & Access | users, Learning Profiles, entitlements, AI budgets, access claims |
| Learning Plan | the Plan Agreement and its revisions, templates (Challenges, made with L2, Everyday 1000), days, missed-day rules, verification, check-in terms, exposure |
| Building blocks | vocabulary, practice, reading, roleplay, guided learning, scene description, speaking, assessment, life episode |
| Coaching | conversation, L2 runs, reactions, change notes with Undo, proposals, check-in decisions |
| Learner Portrait | "What L2 knows": entries with provenance, edit, forget, export, import |
| Learner State | computed facts: battery, momentum, outcomes, mood |
| Platform | AI provider execution, routing, telemetry, push, email, time |

### One operation, many actors

Each use case is one domain function `(ctx, actor, args)` with `Actor = learner | l2(runId) | system(trigger)`. Public Convex functions derive the learner from Clerk. L2's tools call the same operations with the l2 actor. A future CLI or MCP client calls the public functions with a delegated Clerk token. Operations L2 may never do alone do not accept the l2 actor, so the compiler refuses them. Domain code never reads `ctx.auth`. The server owns time. A bridge client may show a proposal, but accepting it needs a confirmation in the L2 app. Every L2 message part has a plain-text form.

### Plan Agreement

One accepted revision per Learning Profile and at most one open proposal, which names its base revision. Revisions go `draft → proposed → accepted | declined | withdrawn`. An accepted agreement ends as `verified`, `ended_by_learner` or `deadline_passed`. The revision snapshots goal, pace, daily minutes, days, deadline and time zone, the missed-day rule, check-in terms, strictness and the verification spec (task edition, modality, allowed help, rubric, pass rule, grader version). Inside the terms L2 moves days and leaves a change note with an inverse. Changing the terms is a new proposal. A Challenge pre-fills a draft.

### L2 runs

One `l2Runs` record for every trigger: a learner message, a finished activity, a missed day, a near deadline, an agreed check-in time. Learner chat keeps its direct path and writes a run record; background work goes through the Convex scheduler.

1. Enqueue with an idempotency key.
2. Claim with attempt number and lease.
3. Read the facts once and store the bounded snapshot on the run; it expires and is wiped on forget.
4. A deterministic gate: quiet hours, budget and fatigue apply to outreach only.
5. The model with tools that are operations.
6. Each side effect is keyed by (runId, toolCallId) and fenced against the agreement revision at write time.
7. Runs in one conversation are serialized. A recovery cron reclaims expired leases.

The face status is derived from the active run. Workpool only when measured load calls for it; no Agent component. Messages carry their own author and sequence so L2 can speak first.

### What L2 knows

Each fact has one owner: corrections and inferences are Portrait entries, transcripts belong to Coaching, outcomes are evidence, deadlines belong to the agreement. "What L2 knows" is a view across owners that routes each edit to its owner. Learner edits beat extraction. Forgetting suppresses regeneration from the same source and invalidates recall. Export is versioned JSON plus Markdown; import is a previewed merge and grants no authority.

## Delete, fix, change

- **Delete:** the Next app; `practice_partners`; Daily Delivery and calendar-gated access including Coach Schedule and appointment reminders; `coachBriefs`; idle crons; the client invitation lottery; `*ForHarness` copies; `assentTarget` as consent; unused check-in tables; lock-in and journey invitations once templates run through the agreement; code comments.
- **Fix:** client-supplied time; client-run paid generation from cards; domain modules inside `platform/ai`; turn pairing by position; whole-blob portrait overwrites; raw colours on Home.
- **Change:** Challenges, Everyday 1000 and made Challenges become templates of one Plan Agreement; Today, Home and Plan read one query; sendTurn becomes L2 runs; cards become one typed part union; the Portrait becomes its own context.

## Engineering standards

1. Two roots and a shared folder without decisions, enforced by lint.
2. Every capability is a backend operation; clients present. A check rejects public arguments named `now`, `localDate` or `timeZone`, and screen-named functions.
3. Authority lives in the types: one operation, many actors.
4. A domain owns its tables; other domains go through its functions.
5. One name per thing, from UBIQUITOUS_LANGUAGE.md. Legacy table names stay inside persistence.
6. No comments. A reason goes in a function or test name; a provider quirk becomes a named function and a test that reproduces it.
7. Deep modules: interface files register, the domain holds the logic. Split by authority or lifecycle, never by line count.
8. Duplicate across contexts when the meaning differs; deduplicate inside a context when the rule is the same. Say which in the commit.
9. Test at the cheapest real boundary: convex-test for state machines, idempotency and time; one headless scenario through public operations; evals for judgment; one screenshot matrix for the UI.
10. Every run records trigger, facts, decision, operations, model route, latency and cost. Snapshots are bounded and expire.
11. Undo never erases work the learner did afterwards.
12. A changed public function keeps working for installed apps for one release.

## UI standards

- Six speeds become six parts in one closed union with one exhaustive renderer: Reaction, Reply, Working, Change note (with Undo), Proposal card (Accept and Decline), Handoff. `satisfies Record<PartKind, …>` keeps it exhaustive.
- Phone (under 640): details in sheets, decisions reachable above the keyboard and tab bar, face docked. Desktop: details inline or in a side pane. One breakpoint.
- Calm during effort: in Exam, Practice and Speaking the face shows background work without motion, and results wait until the session ends.
- Lint bans raw colours and fonts outside the theme, and raw `Modal` and `Touchable*` outside shared components.
- A gallery of every part, captured by Playwright at 390×844 and 1280×800, light and dark, with touch-target and console-error checks.

## Stops

| # | Stop | Checkpoint | How we know |
|---|---|---|---|
| 0 | Two roots | `src/` and practice partners gone (done); then the learner clock moves to the profile, and Daily Delivery, calendar-gated access, Coach Schedule, appointments, coachBriefs and idle crons go; myl2.app looks the same | typecheck, tests, lint boundaries, web and native export, Convex bundle, screenshots against production |
| 1 | Headless | a script with a test account does Home → chat → accept offer → start roleplay → start Challenge with no UI | that script in CI (convex-test) and against dev; the function-spec check |
| 2 | One plan | start the restaurant-call plan from chat or a template and accept once; Today, Home and Plan agree | state-machine tests; migration dry run on a dev snapshot with matching counts |
| 3 | L2 acts | one thread shows all six parts; Undo works from a second device | idempotency, fencing and Undo tests; the gallery; reply latency against before |
| 4 | L2 starts | the holiday story runs headless on a fake clock; one real check-in reaches the test account | time-controlled tests (DST, duplicates, opt-out mid-run); evals; oldest pending run, duplicate effects, mute rate, cost per run |
| 5 | What L2 knows | correct and forget survive refresh; export imports into a fresh account | round-trip and no-resurrection tests |
| 6 | Clean-up | lock-in code, journey invitations and legacy tables gone | zero references; migration counts |

## Decisions

- Daily Delivery and calendar-gated access, including Coach Schedule and appointment reminders: delete, after the learner clock moves.
- Practice partners: deleted, code and dev data.
- Comments: none. The comment sweep is its own change.

## Stop 0 status

Done:

- `src/` is gone; every live module lives in `convex/`, `expo/` or `shared/`, and `make check` runs the boundary lint.
- Practice partners are gone, code and dev data.
- One learner clock on the server: every backend reader takes the Learning Profile's time zone (`learnerTimeZone`, stored as `budgetTimeZone`). Profiles without one were backfilled from their Coach Schedule or latest plan. Client-supplied dates were removed in stop 1.
- Daily Delivery, calendar-gated access, Coach Schedule, appointments and their reminders, `coachBriefs` and the idle crons are deleted, with their tables, fields and flags. `coachAccess.getStatus` keeps its shape for one release and returns nulls for the schedule fields.

Left for later stops: the comment sweep (its own change), and the coach policy settings that still carry schedule-era knobs (`appointmentMissionCounts`, slot and reminder limits) because they are stored in `coachPolicyDefinitions`.

## Stop 1 status

Done:

- The learner day is server state. Each Learning Profile stores `learnerDay` (local date and when it ends); a one-minute cron advances ended days, writes advance it first, and a query treats an ended day as over even before the cron runs. Queries read it, so Today, Home, Plan, Challenges, mood, exposure, Life and Coach Access roll over at the learner's midnight without the app sending a date.
- Public functions no longer read a client date, time zone or `presentationNow`. They still accept them, ignored, for one release (`legacyClientClockArgs`); drop them after that.

- Actors: `convex/domains/learning_profile/actor.ts` has `Actor = learner | l2(runId) | system(trigger)` and `actorLearningProfile`. Challenges list and lookup are one operation each; the public query calls them as the learner, and L2's chat tools call `l2ListChallenges`, `l2GetChallenge` and `l2ListOpenActivities` with the l2 actor, so they no longer need the learner's sign-in. The `*ForHarness` copies are gone.
- The headless scenario (`convex/headless.test.ts`, part of `make check`): a new account goes Home → chat → L2 offers a roleplay with its real tools → the learner accepts → the roleplay starts → a Challenge starts, through public functions; only the model's output is fixed. L2 stages and recovers its offers as the l2 actor. The learner's turn commit and L2 applying a card inside that turn still use the learner's sign-in.
- The function-spec check (`convex/function_spec.test.ts`, part of `make check`) fails on a public argument carrying the caller's clock, unless it is an optional legacy one, and on a screen-named public function. Its allow list names each exception and the stop that removes it. The exam now takes the learner's time zone too.
- A timed access grant schedules a rewrite of the coach entitlement at its expiry, so Coach Access subscriptions see the change without the app re-asking.

Left in stop 1: the headless scenario against dev (it needs a Clerk token for the test account); speaking still takes `refreshMinute` because its budget counts seconds; the Home greeting and the Challenge end-date preview still use the device clock (client decisions below).

## Production rollout

Production has not run the stop 0 or stop 1 migrations, and `main` no longer has the stop 0 ones. Deploy in two steps:

1. Deploy `372d9298` and run `backfillLearnerTimeZone`, then the five `clear*Appointments` migrations. Without this, deploying `main` fails schema validation on the removed appointment fields.
2. Deploy `main` and run `backfillLearnerClock`. Then empty the dropped tables (Coach Schedule, appointments, reminders, `coachBriefs`, `digestLogs`, `commitmentNarrationAssets`, `learningPlanReminderDeliveries`) and remove the RESEND and VAPID environment variables.

## Decisions still in the wrong place

These moved as they were and must get a backend owner in stop 1:

- `learningContentLevel` in `shared/learning-profile/proficiency.ts` maps A0 to A1 and gates topic unlocks on the server.
- `normalizeTermLabels` in `shared/vocabulary/labels.ts` decides which eight labels survive a save.
- `matchPracticeAnswer` in Expo grades dictation, and the screen turns that grade into practice evidence.

## Stop 0 ratchet

`eslint.config.mjs` lists the backend modules Expo still imports directly (`expoBackendImportsToRemove`). Each is a decision or catalog the client should get from a query or from `shared/`. Stops 1 and 2 empty the list; nothing new may join it.
