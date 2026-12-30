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
- `shared/` holds values both roots need and nothing that decides: language and proficiency catalogs, wire types, formatting, the wide-event kit. It imports from neither root. Two kinds of rules live there on purpose, because both roots must run them the same way: rules the device runs and the server replays (Life episode rules), and self-assessment grading that stays on the device (dictation answer matching).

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

Left for later stops: the comment sweep (its own change). The schedule-era coach policy settings were removed on 2026-12-05 (see Clean-up).

## Stop 1 status

Done:

- The learner day is server state. Each Learning Profile stores `learnerDay` (local date and when it ends); a one-minute cron advances ended days, writes advance it first, and a query treats an ended day as over even before the cron runs. Queries read it, so Today, Home, Plan, Challenges, mood, exposure, Life and Coach Access roll over at the learner's midnight without the app sending a date.
- Public functions no longer read a client date, time zone or `presentationNow`. They still accept them, ignored, for one release (`legacyClientClockArgs`); drop them after that.
- Actors: `convex/domains/learning_profile/actor.ts` has `Actor = learner | l2(runId) | system(trigger)` and `actorLearningProfile`. Challenges list and lookup are one operation each; the public query calls them as the learner, and L2's chat tools call `l2ListChallenges`, `l2GetChallenge` and `l2ListOpenActivities` with the l2 actor, so they no longer need the learner's sign-in. The `*ForHarness` copies are gone.
- The headless scenario (`convex/headless.test.ts`, part of `make check`): a new account goes Home → chat through the public `sendTurn` action, where L2 offers a roleplay with its real tools → the learner accepts → the roleplay starts → a Challenge starts, through public functions; the model's output and conversation recall are stubbed, so it tests the path, not L2's judgment. L2 stages and recovers its offers as the l2 actor. The learner's turn commit and L2 applying a card inside that turn still use the learner's sign-in.
- The function-spec check (`convex/function_spec.test.ts`, part of `make check`) walks every public function's arguments, nested ones included, and fails on one carrying the caller's clock unless it is on the pinned legacy list, and on a screen-named public function. Its allow list names each exception and the stop that removes it. The exam now takes the learner's time zone too.
- A timed access grant schedules a rewrite of the coach entitlement at its expiry, so Coach Access subscriptions see the change without the app re-asking.
- Expo imports nothing from the backend but `@backend/_generated`; the boundary ratchet is empty and gone. Return types come from the generated API; JSON wire types (session launches, reading and scene types, surface limits, composer hints) live in `shared/`.
- Home's conversation starters come from the Home query, chosen per learner day and never repeating yesterday's. The random Home invitation is gone; `createProactiveGeneral` stays one release for installed apps.
- Speaking availability no longer takes a refresh minute; it re-runs when the learner day advances or a speaking window changes, and admission re-checks the budget. A cycle that renews in the middle of a day shows on the next change or the next day.
- Challenge end dates come from the server (`endsOnIfStartedToday` on each Challenge and on a made draft).

Decided in stop 1:

- The Home and Plan greetings pick their line from the device's current hour. That is presentation: a cached query cannot follow the hour, and the server supplies every fact the greeting reads (the learner day included).
- Practice is self-assessment, so dictation grading stays on the device. The grader lives in `shared/practice/answer_matching.ts` so every client grades the same way.
- `learningContentLevel` (A0 reads A1 material) stays in `shared/`: Expo and Convex apply the same mapping.

Left: the headless scenario against dev needs a Clerk token for a test account.

## Stop 2 status

Done:

- `planAgreements` holds the running commitment: the Challenge it came from, its status (`active`, `verified`, `ended_by_learner`, `deadline_passed`), the current step, the finale, and a snapshot of the accepted terms (goal, days, daily minutes, start, deadline, time zone, whether it can still be extended, and what verifies it). `planAgreementRevisions` holds every proposal and accepted change. `convex/domains/learning_plan/agreement.ts` is the state machine; `agreement.test.ts` tests it.
- Starting a Challenge proposes and accepts in one step. Extending adds an accepted revision on the same agreement. L2 offering a Challenge in chat writes a proposal (by `l2`) that the card accepts or declines; a proposal names its base revision and is refused once that changes, and a newer proposal withdraws it. A proposal's dates move to the day it is accepted.
- Step results and Challenge exams point at the agreement, so a restarted Challenge needs no start-time filter. `challengeEnrollments` was migrated and dropped. The checkpoint's snapshot dry run was not needed: the live deployment had no enrollment rows left, and the migration processed zero.
- `learning_plan/today_interface.get` is the one query for Today, Home and Plan: learner day, plan, running agreement and Home facts. The three screens read the same server answer; that was checked in convex-test and the web export, not yet across two devices. `coaching/chat_home_interface.get` stays one release for installed apps.

Decided in stop 2:

- The terms snapshot holds only what has behaviour today. The missed-day rule is today's (the deadline holds; one three-day extension). Check-in terms and strictness join the snapshot in stop 4, when something reads them.
- Everyday 1000 stays its own journey for now. Making it a Plan Agreement template would make it exclusive with a running Challenge, which changes the product; that waits for a product decision.
- `customChallenges` stays as the store of Challenges made with L2: they are templates, not plans.

After review (two Codex passes):

- L2's Challenge proposal is written when the turn that shows its card commits, not when the model stages it, so a failed or losing turn leaves the card already on screen working. A recovered offer whose proposal is no longer open is proposed again when it publishes.
- A Challenge roleplay is bound to the running agreement when its session is created; the server ignores any agreement the client names. A verdict that arrives after a restart counts for nothing. Roleplays from before this change fall back to "the agreement started before the roleplay".
- A proposal is judged against the running agreement by the agreement's own clock, so it doesn't matter whether an expiry was already recorded.
- Plan shows a finished attempt only while it is that Challenge's latest.
- Challenge cards from before proposals answer "this changed" and ask for a fresh offer.
- Home's conversation starters walk a per-learner order one step a day, so none repeats the next day.

## Stop 3 status

Done on 2026-12-08:

- Every learner turn writes one `l2Runs` record: trigger, what L2 is doing, a bounded fact snapshot, the decision, operations, model trace and feature. Runs expire after 30 days; a five-minute sweep fails runs stalled for three minutes. `coaching/runs.ts`.
- Reaction: L2 may react to the learner's message with one emoji from a closed set (`shared/coaching/reactions.ts`); the badge sits on the learner's bubble.
- Working: while a turn runs, the waiting bubble shows what L2 is doing when it is more than replying ("L2 is gathering phrases…"). It reads `runs_interface.getCurrentWork` for that turn only.
- Act and tell: L2's `change_plan` tool swaps one of today's unstarted activities outside the Challenge terms (never a Challenge part, never Everyday 1000) for the planner's best one in a family L2 names. Each change is a `planChanges` row with what it replaced, fenced on the activity revision and idempotent by `runId:change_plan`. The reply shows a change note with Undo; the Plan tab lists today's changes. Undo refuses once the new activity has started. The model sees each change, and whether it was undone, in its history. `learning_plan/plan_changes.ts`.
- Ask first: a Challenge proposal card now has Not now beside Start challenge; it declines the proposal.
- Handoff stays the existing session-launch card.

Decided in stop 3:

- The closed `PartKind` union with one exhaustive renderer is not built. All six parts exist on screen; rewriting `MessageBubble` around a union adds risk without a visible change. Build it when a second client (CLI, MCP) has to render messages, together with server-side plain-text forms (`planChangePlainText` is the first).
- L2 gets one plan operation for now. Moving a Challenge day inside the terms waits until learners ask for it.

After QA (2026-12-08):

- A learner in a Challenge asked three times for something lighter and L2 could only say everything was locked, because every activity was a Challenge part. `change_plan` now also makes a Light Day: it drops today's pending Learn part, which the Challenge already allows on a low-mood day. It is a `planChanges` row of kind `light_day` with no replacement; Undo brings the part back. The inspect tool tells L2 which change each activity allows (`swap`, `light_day` or none).
- "No working line" and "no reaction" were not bugs: the line shows only for named work (gathering phrases, drafting a Challenge, changing the plan), and reactions are rare by design.

## Stop 4 status

Done on 2026-12-08:

- Check-ins: a 15-minute cron considers each learner with an active Challenge. `coaching/check_ins.ts` holds a deterministic gate: on unless the learner turned it off (Settings → language workspace → "L2 checks in"), once a day (the run id is `check_in:<profile>:<local date>`), between 10:00 and 20:00 local, not after the learner practised or talked today, paused after two unanswered check-ins. It fires for a missed yesterday or for two days or fewer left before an unmet final test.
- A passing gate claims the day's run with its facts; a Node action has L2 write one short message (a fixed message if the model fails); delivery checks the opt-out and today's activity again, then opens a conversation with L2's message first.
- Home shows today's unanswered check-in in place of the greeting; opening it, or replying from the Home composer, continues that conversation.
- `check_ins.test.ts` runs the holiday story on a fake clock: first day, a practised day, quiet hours, one check-in despite repeated sweeps, Europe/Rome across the 2027-03-28 DST change, deadline near, an opt-out between claim and delivery, the pause after two unanswered check-ins, and the model failing.

Changed on 2026-12-30: any later use of L2 (opening the app with notifications on, a conversation, practice or In the Zone) ends the pause, not only an answer to a check-in. On iPhone, setup ends by asking to allow notifications when iOS hasn't asked yet.

Added on 2026-12-10:

- Push. A check-in also goes out as an iPhone notification with a Reply button. The reply reaches the backend without opening the app: each notification carries a one-time reply key (stored hashed, good for 48 hours, one reply), so no sign-in is needed in the background. L2 answers in the same conversation with the ordinary chat model, history, portrait and mood, plus a brief for a notification-sized message and no cards, and the answer comes back as a notification that can be answered the same way. The reply counts against the chat allowance like any turn. `notifications/` owns devices, the notification log and reply keys; `platform/push/expo.ts` sends through Expo's push service; `coaching/notification_reply_actions_interface.ts` runs L2's answer.
- Away. A learner with no Challenge who hasn't opened the app, talked or practised for three days gets a catch-up; at most every four days, and the pause after two unanswered still holds. The sweep considers learners in a Challenge and learners with a registered phone.
- Timing. A check-in waits until the learner's usual time: the median time of their last conversations, kept inside 10:00–19:45, and 18:00 when there is nothing to go on.
- Settings → Notifications → "Allow notifications" shows whether iOS lets L2 notify and asks for it, and "Messages from L2" turns check-ins on or off; a started Challenge card offers the same once. Tapping a notification opens its conversation.
- `notifications/notifications.test.ts` runs a check-in through push, a refused guessed key, the reply and L2's answer, a second reply refused, and a dead device switched off.

Not done:

- Delivery needs an APNs key on the Expo project (`eas credentials`, iOS, Push Notifications, for `com.oooflabs.l2` and `com.oooflabs.l2.dev`). Until then each push is logged as failed on its `notifications` row and the message still waits on Home.
- Web push and Android.
- Notifications that need no reply (a finished import, a result). The kind table in `notifications/delivery.ts` already marks which kinds take a reply.
- Check-in terms on the agreement (a chosen time, strictness).
- Triggers for a finished activity.

## Stop 5 status

Done on 2026-12-08:

- Settings → Profile → What L2 knows (`expo/src/domains/coaching/what-l2-knows.tsx`, also `/settings?edit=what-l2-knows`). It lists the Learner Portrait by section and marks the learner's own notes. A note can be corrected or forgotten, a section takes new notes, a recent conversation can be forgotten, and Forget everything asks first and also deletes conversation recall up to that moment.
- The learner's edits win: corrected, written and imported notes are kept word for word and always included; forgotten ones are never written again in any wording. Portrait refresh applies both after the model, and the prompt names them.
- Export: versioned JSON (`l2.what-l2-knows` v1) for another L2 account, or Markdown to read. Import shows what it would add, then merges; imported notes count as the learner's own.
- Checked on the web against the live deployment with the test account: correct, import round trip, forget one, forget everything, empty state. `portrait/knowledge.test.ts` covers survive-refresh and no resurrection.
- The learner now reads the notes, so the portrait writer leaves the subject out instead of guessing gender from a name.

Not checked: export and import on iOS (the share sheet and the document picker). The code uses React Native's Share with a file URL, which needs no new native module.

## Stop 6 status

Done on 2026-12-08:

- Learners and L2 no longer say "lock in": the Challenge card says "Challenge started", and the prompts invite the learner to start a Challenge. The glossary names a running Challenge's terms the Plan Agreement and adds Light Day and Plan Change.
- Legacy tables: none left. Every table in the schema is read and written by live code; the retired ones were dropped on 2026-12-05.

Waiting for the next iOS build. The app has no over-the-air updates, so installed builds keep calling the backend they shipped with until they are replaced. These go once a newer build is on Farzin's and Soroush's phones:

- `legacyClientClockArgs` on ten public functions, `coaching/chat_home_interface.get`, and `coaching/interface.createProactiveGeneral` (the retired Home invitation lottery; Expo stopped calling it in df0f69ab).
- The `lockIn` field on the Today API and the `lockIn` names in code. Renaming the field breaks installed Home and Plan screens, so the code rename goes with it. The `lock_in:` activity id prefix is stored data and stays.

## Clean-up done on 2026-12-05

Each schema change was migrated on the live deployment after a `convex export` into `backups/`, then the schema was narrowed.

- The permanently-on feature flags and `shared/features.ts` are gone.
- The coach policy holds only the seven settings something reads: the chat and session allowances, the flow grace, `coachActivityCounts` per Daily Pace, the structured flows and the AI limits. The fifteen appointment-era settings, and the one-off "late night" policy migration, are gone.
- Tables dropped: `checkInPreferences`, `checkInDeliveries` (empty; stop 4 defines what it needs), `journeyInvitations`. The Everyday 1000 invitation had no reader; its functions answer "nothing to show" for one release.
- Fields and values dropped: `users.introWalkthroughStatus` and `users.timezoneOffsetMinutes`, the old neighborhood fields on Life runs, the Catch-up Activity and evidence kinds, retired roleplay coach tools, the `legacy_domain` reading source, the `legacy_turn_limit` reason and the old review enrichment. `ensureCurrentUser` still accepts the offset for one release.

## Open findings from the 2026-12-05 code audit

Fixed the same night: stale Plan cards acting on a restarted attempt, Keep Going blocks cut at ten Activities, turn replay by position, the `general_chat` claim alias, dead code, and agreements whose Challenge edition is no longer published (they now run on the current edition). Still open, roughly in order of harm:

- An agreement's terms have more than one authority: the Plan view and verification still read the Challenge template instead of the accepted terms, and acceptance rebuilds the terms. The accepted revision should be the only source.
- The schema allows contradictory agreement states (an accepted revision without its agreement, an active agreement with an end time); tagged variants would rule them out.
- Opening a Challenge exam is two writes from Expo, and resume scans the latest 20 conversations; it should be one backend operation with an index.
- Expo can show a structured turn or Send as allowed when Coach Access will refuse it (AI limits, per-conversation allowance); admission should come from one rule the query and the reservation share.
- Today counts the whole Library with an unbounded read; Vocabulary should own an indexed count.
- Reading Library filters after the index; the filtered fields belong in the index.
- `lockIn` is still the name on the Today API and in the glossary where it means the Plan Agreement.

## Open findings from the 2026-12-05 product audit

Fixed the same night: L2 now says the Challenge end date the server computes, decision chips leave once a card is decided, the phrase block says it is a mixed review, larger hit areas in Settings and on replies, and an Import button in the empty Readings list. Still open, by learner impact:

- After onboarding, starter-term preparation can hold the learner on a waiting screen for 40 seconds or more. Home could open while preparation finishes in the background.
- On phone, Plan puts the mood prompt, the date illustration and exposure logging above today's activities; only the first activity shows above the tab bar. Challenge details expand inline on phone where the UI standard asks for a sheet.
- Practice's "Review your words" Start opens the chooser (Short · 5 words selected) instead of the ten-word review. Reproduced on 2026-12-06 on a fresh account with no saved session, so it is not a resume.
- On phone, Home shows one full conversation starter and a clipped second one. Kept: the row scrolls sideways and the clipped chip shows there is more.
- The floating face covers Practice setup copy on phone.
- "Lock in" and the separate start flow are still the Challenge language; they go with stops 3 and 4.
- Speech generation failed with a provider credit error during QA: the speech provider account needs credit.

## Done on 2026-12-06

- The comment sweep: no code comments remain in `expo/src`, `shared` or `convex`. Reasons that mattered became names (`isGemini4Generation`, `langChainMayDropReasoningEffort`, `OPENROUTER_MIN_TOKENS_INCLUDING_HIDDEN_REASONING`) or doc lines: [AI model routes](../architecture/ai-model-routes.md) and the Learner Portrait entry in `docs/ai-prompts.md`.
- `coachSessions.readingLabSessionId` and its index are gone. A Coach session finds its reading as the conversation's latest Reading Lab piece; no live row still carried the field.
- Reloading during a reply no longer hides the sent message: the in-flight turn is kept on the device until its reply lands, Send stays blocked, and after 150 s it becomes a Retry with the same `clientTurnId`.

## Open findings from the 2026-12-06 code audit

Fixed the same night: a daily AI limit removing Conversation Focus for good, a late checkpoint undoing a completed Reading, an older send clearing a newer turn's reload record, `/chat?sessionId=` losing its session through sign-in, and a restored Reading Lab message hidden behind a collapsed discussion. Still open, by harm:

- Reload can still lose the first message sent from Home, if it happens while the Coach session is being created or a photo is uploading: the composer is already cleared and the turn isn't saved yet. Save the accepted draft under the Learning Profile before either step.
- Contextual Coach starts with no session after a reload, so it can't find a saved in-flight turn.
- On Android, the shared Sheet calls `onClosed` before the native dismissal finishes, so follow-up navigation (such as starting Everyday 1000 Practice) can run under the closing sheet.
- Structure: General Conversation and the structured modes each own their own turn lifecycle (pending, retry, acknowledgment), and Coach session transitions are coordinated in several handlers of `coaching-workspace.tsx`. One owner for each would remove a class of wrong-conversation bugs. Route builders, sign-in return and screen entry should share one parameter contract.
- eslint still reports three `react-hooks/refs` errors (Sheet, contextual companion face, Library).

## Open findings from the 2026-12-06 product QA

QA ran Expo web against the live deployment at 390 and 1440 wide, light and dark, on a QA account that was deleted afterwards (checked: no trace in users or Learning Profiles). Onboarding, Home, two General Conversation turns with translation, reload during a reply, Session history, Plan and Challenges, roleplay setup, a word review, Readings import and completion, Library and Settings worked. Fixed the same night: Library search hiding saved words on desktop, Session history rows that said only "Conversation", and the Reading Lab tile reading as a writing task. Still open:

- Reader at phone width with a mouse: during sentence audio and the glossary, the previous/next arrows and the counter appear over the paragraph, and the text can shift under a double-click so the wrong word is selected.
- A speech failure left Expo's development error overlay over the tab bar, blocking taps. Seen only on the dev server; the narration itself catches the error. Check a production web build.
- Both chat turns logged an embedding failure and fell back to lexical recall. Check the embedding provider (the speech provider also needs credit).
- Not covered: photo and PDF import, native devices, reload while the first Home conversation is being created.

## Second plan: the coach keeps its promise

Decided 2026-12-09 with Farzin. No backward compatibility is owed, since there are no outside users; existing data is migrated after each change where it needs to be. Order:

| # | Stop | What exists today | Change |
|---|---|---|---|
| 7 | Honest progress | Word levels New → Mastered in `convex/domains/vocabulary/policy.ts`; Practice picks words by the same intervals; guided learning already uses `learner_state/outcomes.ts` stages | Done 2026-12-09: a level only moves up when the word is due (1, 3, 7 days); a miss moves it down one level; past Practicing needs typed recall. New typed recall task in Practice, "Holding steady" in the summary |
| 8 | L2 knows the app | `base.prompt.ts` says only "You are L2"; per-surface context in `home_surface_context.ts` | Done 2026-12-09: `coaching/app_guide.ts` (surfaces, how progress works, what L2 can't do), read through `inspect` (view: app) when the learner asks about the app |
| 9 | Core Kit | Essentials catalog (sounds and spelling, repair), Everyday 1000 bands, phrase packs | A small Core Kit picked from what exists; gestures are the only new content |
| 10 | Discovery | `exposureEntries` with source, subtitles and comprehension; learner interests | L2 suggests one real outside item at the learner's level and opens the exposure log afterwards |
| 11 | Self-reflection | One eval (`coaching/evals/naturalness.ts`), PostHog wide events, What L2 knows corrections | A weekly report for Farzin from failed tools, refusals, corrections and drop-offs |
| 12 | Next iOS build | Push: `expo-notifications` configured, no code | Push through the Convex Expo push component, and the Stop 6 leftovers. Camera capture in chat is written (2026-12-09) and needs no native change, since `expo-image-picker` and the camera permission are already in the app for reading import; it reaches phones with this build |
| 13 | Pronunciation | Transcription only | Scripted drills on Italian trouble spots scored by a pronunciation assessment service; needs an account |

Words already at Practicing or above were left as they were: they get typed recall on their next review and move down on a miss.

## Order of the remaining stops

Decided 2026-12-05, working unattended: quality before new surfaces. QA and audits of the current product come first, then their fixes, then the comment sweep. Stops 3 to 5 add visible parts (reactions, change notes with Undo, proposal cards, check-ins, "What L2 knows") and start after Farzin has seen the current product.

## Live data

The live backend is the Convex development deployment `impressive-jay-592` (myl2.app and the iOS builds use it); `aware-salamander-508` is unused. Every migration in this plan runs there, on Farzin's and Soroush's data, after a `convex export` into `backups/`.

On 2026-12-05 the 28 test accounts (example.com and one temp-mail address) and the rows of six retired tables (Catch-up, goal attempts and the first plan-agreement experiment) were deleted: 5,714 documents and 22 files, none referenced by a real account. `backups/impressive-jay-592-2026-12-05-before-overnight.zip` holds them; the real accounts' 10,081 documents were checked unchanged afterwards. Empty retired tables still show in the dashboard until someone deletes them there.
