# L2 Paired Domain Roots Refactor

> Temporary execution brief. This is a plan, not a durable architecture document.
> An implementation agent may start from this file, but must re-read `AGENTS.md`,
> inspect the current code, and preserve unrelated working-tree changes.

## Execution record

- [x] **Phase 0 — Vocabulary and migration ledger.** Completed 2026-07-20.
  Accepted the ubiquitous language, recorded the rename, ownership, test, and
  baseline ledgers, and fixed the migration order. Baseline: 44 test files and
  186 tests pass; lint and the environment-backed production build pass.
  Signed: Codex.
- [x] **Phase 1 — Architecture rails and one thin pilot slice.** Completed
  2026-07-20. Proved the paired reading roots with browser playback modeling and
  Convex progress transitions, added domain import rails, preserved
  `api.digest` references, removed four low-value files, and rewrote playback
  coverage at the domain interface. Verification: 40 test files/162 tests,
  lint, and production build pass; authenticated Feed and reader entry rendered
  in the shared browser. Signed: Codex.
- [x] **Phase 2 — Learner identity and learning profile.** Completed
  2026-07-20. Split authenticated `UserIdentity` and account-wide `Learner`
  data from per-language `LearningProfile`; moved profile policy, constants,
  projections, setup flow, and UI under the paired domain; isolated legacy
  Convex fields behind projections and public API seams; and replaced the
  profile/setup tests with six domain-interface tests. Verification: 37 test
  files/154 tests, typecheck, lint, and production build pass; authenticated
  interest-area profile editing rendered in the shared browser without writing
  data. Signed: Codex.
- [x] **Phase 3 — Vocabulary, practice, and learning plan.** Completed
  2026-07-20. Established paired vocabulary, practice, and learning-plan roots;
  made `Term`, `Meaning`, `ReviewOutcome`, `LearningPlan`, `LearningActivity`,
  `LanguageBattery`, and `LevelReadiness` canonical; resolved recurring
  `learningActions` as `LearningFocus`; preserved legacy Convex tables, public
  `api.mastery` references, query parameters, and observability names as
  compatibility seams; and consolidated battery/planner coverage into five
  learning-plan interface tests. Convex backend module paths use underscores
  because the platform rejects hyphens. Verification: development Convex sync,
  36 test files/147 tests, typecheck, lint, and production build pass;
  authenticated Home learning plan, phrase bank, and Practice selection render
  in the shared browser. Signed: Codex.
- [x] **Phase 4 — Reading.** Completed 2026-07-20. Made `Reading` the
  canonical readable artifact, `DailyDelivery` the allocation/generation
  workflow, and `ReadingLabSession` the coached workflow; moved reading policy,
  import preservation, playback, selection, UI, persistence, and provider AI
  work behind the paired roots; split reader workflow from rendering; retained
  legacy Convex tables, `api.digest`, and observed event keys only as explicit
  compatibility seams; and consolidated reading coverage while deleting
  private transport and catalog-size assertions. Verification: development
  Convex sync, 35 test files/139 tests, typecheck, lint, and production build
  pass; authenticated daily feed, imported readings, reader entry, and chat
  session history render against the matching deployment with no browser
  errors. Signed: Codex.
- [x] **Phase 5 — Coach access, schedules, and appointments.** Completed
  2026-07-20. Established the paired coach-access roots and made `AccessPlan`,
  `CoachEntitlement`, `AccessGrant`, `CoachPolicy`, `CoachSchedule`,
  `CoachAppointment`, `AvailabilityWindow`, `CoachCapability`,
  `CapabilityDecision`, `AccessClaim`, and `UsageBudget` explicit domain
  concepts. Convex now owns entitlement resolution, policy validation,
  identity-derived capability decisions, claim accounting, schedule and
  appointment transitions, and idempotent reminder selection/delivery; the
  frontend root owns schedule drafting, access presentation, and its UI. Legacy
  occurrence table, field, index, and observability names remain isolated as
  compatibility seams. Replaced public source arguments and response fields
  with appointment language and consolidated exact-copy tests. Verification:
  development Convex sync, 33 test files/128 tests, typecheck, lint, and
  production build pass; authenticated Home availability and the multi-step
  coach-schedule designer render against the matching deployment without
  browser errors. Signed: Codex.
- [x] **Phase 6 — Coaching sessions and focused conversation.** Completed
  2026-07-20. Established `CoachSession` as the authenticated top-level
  interaction and `GeneralConversation` as its general-mode child; introduced
  canonical `coachSessions`/`coachActions` interfaces for creation, resume,
  history, focus, idempotent turns, and completion; and retained the old
  `chatSessions`, `chatMessages`, `chat`, and `chatActions` names only as staged
  persistence and API adapters. Conversation-focus policy, prompt construction,
  quick actions, projections, storage, controllers, and UI now live in the
  coaching domain, while provider invocation lives under the backend platform
  root. The `/chat` route is a two-line composition entry. Rewrote chat coverage
  as six coach-session lifecycle/interface tests, kept four durable structured
  focus tests, and deleted literal general-prompt coverage. Verification:
  development Convex sync, 32 test files/120 tests, typecheck, lint, and
  production build pass; authenticated creation/turn persistence, quick
  actions, history labeling, and resume work against the matching deployment
  without browser errors. Signed: Codex.
- [x] **Phase 7 — Guided learning and roleplay.** Completed 2026-07-20.
  Established paired `guided-learning` and `roleplay` roots for their models,
  deterministic policy, controllers, projections, and UI, with persistence and
  ownership rules under matching Convex domain roots. Both specialized flows
  now launch and resume through canonical `CoachSession` identities while the
  legacy general-conversation identifier remains encapsulated inside the
  persistence adapter. Scenario, turn, coach-help, suggestion, guided-learning,
  and review model calls now live behind backend AI adapters; large setup and
  coach-sidebar workflows were split from their views. Replaced fragmented
  tests with eight interface-level lifecycle, ownership, idempotency, bounds,
  evidence, completion, and review tests; deleted literal prompt/catalog tests.
  Verification: development Convex sync, 29 test files/110 tests, typecheck,
  lint with no warnings, and production build pass. Authenticated history
  rendered the canonical specialized-session labels and persisted artifacts;
  the test profile's closed coach availability window correctly prevented
  interactive specialized resume, while ownership/resume paths passed at the
  domain interface. Signed: Codex.
- [x] **Phase 8 — Platform extraction and frontend completion.** Completed
  2026-07-20. Extracted AI/model configuration, telemetry and wide events,
  audio/TTS/cache/recording, browser theme/bootstrap, sensory feedback, Convex
  client setup, and notification vendors into explicit platform roots. Kept
  authenticated provider composition and navigation in `src/shell`, with
  domain UI consuming narrow platform contexts. Moved home, settings,
  onboarding, reading/feed, term-library/detail, and practice/game surfaces to
  their owning domains; their App Router pages are now composition entrypoints.
  The generic `src/types`, `src/hooks`, and `convex/lib` buckets are empty;
  `src/lib` contains only the domain-neutral `cn` utility, and root constants
  contain only shared feature and presentation configuration. Added import
  restrictions that prevent domains/platform code from drifting back into
  generic layers or route/shell implementations. Deleted copy/configuration
  tests and consolidated observability coverage around redaction, correlation,
  failure isolation, flushing, and vendor-boundary delivery. Verification:
  development Convex sync, 24 test files/95 tests, typecheck, zero-warning lint,
  and production build pass; authenticated home/settings, profile editing,
  reading list/reader, term library, and practice screens render and interact
  through the new paths without browser errors. Signed: Codex.
- [x] **Phase 9 — Language and compatibility closeout.** Completed 2026-07-20.
  Replaced old registered Convex modules, arguments, domain types, URL
  parameters, capability responses, and product labels with the accepted
  ubiquitous language. Removed deprecated public chat, digest, mastery, and
  learning-action interfaces plus obsolete browser-storage readers. Historical
  table identifiers, claim fields/discriminators, and analytics keys now exist
  only inside documented persistence or observability adapters. Backfilled all
  45 development `coachSessions` with `generalConversationId`, removed their
  legacy values and old index, and retained the optional legacy schema field
  and migrations solely for the same production widen/migrate/narrow rollout.
  Added the durable paired-root architecture note and reassessed the final 24
  test files/95 tests without adding coverage. Verification: development
  Convex sync, typecheck, all tests, zero-warning lint, and production build
  pass; authenticated Home, profile settings, Read/reader, Practice, Library,
  Coach history, and General Conversation resume render and interact against
  the matching deployment without page errors. This signed temporary plan is
  retained pending the explicit closeout approval required below. Signed:
  Codex.
- [x] **Practice hardening checkpoint 1 — Reconstruction integrity.** Completed
  2026-07-21. Replaced index-coupled word arrays with a reducer-owned stable
  token model; made word, meaning, and task shuffling deterministic and
  unbiased; separated layout and press transforms; locked the solved state;
  reserved answer geometry; and anchored the task shell so content changes do
  not recenter it. No tests were added, in keeping with the accepted suite
  policy. Verification: scoped lint and typecheck pass; an adversarial reducer
  check ignores duplicate selection; authenticated browser verification found
  no duplicate or invisible pool buttons after a correct double-click and held
  the answer card at a constant 148px top/240px height through completion. Safe
  to stop. Signed: Codex.
- [x] **Practice hardening checkpoint 2 — Session and result integrity.**
  Completed 2026-07-21. Made Convex return the authoritative SRS transition,
  real promotion status, review need, and session completion for each term;
  made retries idempotent even after final-session completion; replaced client
  promotion prediction with recorded results; guarded advancement and anchored
  it to the completed task index; aligned progress text, visuals, and accessible
  value; corrected Home/Library destinations; and removed Practice console
  writes. The historical `difficultTermIds` field remains an encapsulated
  persistence name while the interface and product use `needsReview`. No tests
  were added. Verification: development Convex sync, scoped lint, and typecheck
  pass; an authenticated double-Continue advanced only 1/10 to 2/10; the
  progressbar reported 20; a complete five-term session persisted and rendered
  the backend results; Back to Library reached `/library`; and browser error
  logs were empty. Safe to stop. Signed: Codex.
- [x] **Practice hardening checkpoint 3 — Accessible, coherent Practice UI.**
  Completed 2026-07-21. Moved context-prompt construction into a domain module
  that guarantees either a masked context target or a masked meaning-recall
  fallback; replaced the clickable span with a keyboard-operable button;
  removed decorative shimmer and punitive movement; added reduced-motion
  behavior and GPU-safe transform syntax; normalized mode/intro motion and
  control copy; replaced punitive answer controls with the learning-warning
  role; and removed the unfinished `/game` route and implementation. No tests
  were added. Verification: 24 test files/95 tests, zero-warning lint,
  typecheck, and production build pass; the build route manifest excludes
  `/game`; authenticated keyboard reveal works; context double-Continue
  advances only 3/10 to 4/10; and a forced no-alignment check still returns one
  hidden recall target. Safe to stop. Signed: Codex.
- [x] **Practice hardening checkpoint 4 — Review closeout.** Completed
  2026-07-21. Revisited the implementation against both the original findings
  and the paired-root architecture. Moved Practice session projection into the
  backend Practice domain and SRS mutation into the backend Vocabulary domain;
  made the UI require authoritative session completion before showing its
  summary; replaced heuristic context masking with exact-match Context
  Inference plus an explicit Meaning Recall task; removed the selected tile
  immediately while preserving stable layout animation for surviving tiles;
  consolidated Continue locking and task evidence; used shared controls for all
  Practice actions; and completed reduced-motion behavior. Updated the
  ubiquitous language and documented the legacy `difficultTermIds` persistence
  adapter. The final standards review also removed the duplicated client result
  contract: `Term` now carries a domain-owned `TermId`, its client adapter owns
  Convex ID conversion, and the client derives `PracticeTermResult` from the
  public mutation boundary. The final motion review fixed answer-card height,
  bounded aligned reconstruction prompts to twelve words, routes contexts that
  cannot safely test the term to Meaning Recall, keeps translation feedback
  outside the scrollable answer area, and disables the remaining carousel
  transform transition under reduced motion. Practice selection and distractor
  ordering now use unbiased Fisher-Yates shuffles as well. No tests were added.
  Verification: development Convex sync,
  typecheck, all 24 test files/95 tests, zero-warning lint, and production build
  pass; the build manifest excludes `/game`; authenticated keyboard reveal
  works; double-Continue advances exactly once; and selecting a correct word
  removes exactly one pool button without an exiting duplicate. Safe to stop.
  Signed: Codex.

## Outcome

Refactor L2 from a layer-oriented collection of `src/lib`, `src/types`,
`src/constants`, large route components, and flat Convex files into paired
domain roots:

```text
src/domains/<domain>/       # domain model, browser application logic, and domain UI
convex/domains/<domain>/    # persistence, authorization, orchestration, and external work
```

The finished architecture should provide:

- one canonical business vocabulary across product language, domain types,
  function names, persisted fields, and public interfaces;
- deep domain modules with small interfaces and internal complexity hidden;
- thin Next.js routes and UI views that do not own business workflows;
- explicit dependency direction between frontend, shared domain logic, and
  Convex;
- fewer tests, concentrated on durable business behavior at domain interfaces;
- a working, releasable application at the end of every phase.

This is an incremental migration. Do not do a big-bang directory move, broad
formatting pass, or simultaneous schema-and-UI rewrite.

## Decisions already made

1. Use **paired domain roots**, not a single mixed root and not a new package per
   domain.
2. Migrate one vertical domain slice at a time.
3. Remove low-value tests and rewrite valuable tests at the new domain
   interfaces.
4. Do not add test coverage during this refactor. A rewritten test replaces an
   existing test; it does not expand the suite.
5. Optimize for a smaller, higher-quality test suite that protects durable
   rules, important state transitions, authorization, data ownership, and
   failure recovery.
6. Treat ubiquitous-language alignment as architecture work, not cosmetic
   renaming.
7. Keep existing public behavior stable unless a phase explicitly includes and
   verifies a product-language change.
8. Do not commit unless the user explicitly asks for a commit in the current
   conversation.

## Current problems this plan addresses

### Domain ownership is obscured

Business knowledge is spread across `src/lib`, `src/types`, `src/constants`,
feature components, flat `convex/*.ts` files, and `convex/lib`. A change to one
concept often requires repository-wide searching before its owner is clear.

Examples include coach availability, guided learning, roleplay, readings,
mastery, onboarding/profile setup, and terms. Their types, validators, policy,
persistence, prompts, presentation, and UI orchestration live in different
layer buckets.

### Dependency direction leaks

Convex currently imports from frontend-oriented locations, including
`src/components`, broad `src/lib` modules, `src/types`, and `src/constants`.
`src/lib/convex-mappers.ts` is also a cross-domain mapping bucket. These
dependencies make runtime ownership and safe reuse unclear.

### Business names conflict

The code currently mixes or overloads terms such as:

- `user`, `profile`, `UserProfile`, and `learningProfile`;
- `language` and `targetLanguage`;
- learning `domains`, architectural domains, and detailed `interests`;
- `ContentItem`, `digestItem`, daily digest, imported reading, and Reading Lab
  piece;
- `chatSession`, `coachSession`, guided-learning session, and roleplay session;
- `learningGoals`, the deprecated `MISSIONS` alias, mastery missions, and
  learning actions;
- coach availability, access mode, schedule, window, appointment occurrence,
  and access claim.

These are domain-model conflicts, not merely inconsistent filenames.

### Important frontend modules own too much knowledge

`src/app/chat/page.tsx` coordinates general chat, conversation focus, Reading
Lab, roleplay, guided learning, audio, selection, optimistic state, persistence,
and rendering. Other large workflow components combine domain transitions,
Convex calls, browser effects, view state, and presentation. Examples include
Reading Lab, roleplay, the content reader, onboarding, settings, TTS, the home
dashboard, and term-library flows.

Splitting these files by line count is not the goal. Split them by knowledge:
domain policy, application workflow, persistence adapter, browser capability,
and view.

### The test suite mixes protection with churn

The baseline on 2026-07-20 is 43 passing test files and 184 passing tests. Some
tests protect authorization, persistence, idempotency, limits, state
transitions, deterministic policy, and recovery. Others freeze copy fragments,
catalog sizes, array order, CSS/config wiring, source-code strings, route lists,
or private helper shapes.

The latter tests add maintenance cost while the product is changing quickly and
often obstruct structural refactoring without protecting a user-visible
invariant.

## Target architecture

### Domain set

Confirm the final names during Phase 0, but begin with these candidate roots:

```text
identity/          # learner identity, account-wide settings, active profile
learning-profile/  # per-language setup, preferences, proficiency, commitment
vocabulary/        # terms, meanings, capture, archive, SRS state
practice/          # practice selection, session, tasks, outcomes
learning-plan/     # battery/readiness, daily plan, missions, evidence
reading/           # daily delivery, imports, reading state, playback contract
coaching/          # coach session, conversation focus, general conversation
guided-learning/   # guided-learning lifecycle and evidence
roleplay/          # scenario, simulation, turn lifecycle, review
coach-access/      # plans, grants, entitlements, schedules, appointments, limits
```

Do not force infrastructure or marketing into a business domain. Keep these as
explicit platform or route-local modules:

```text
src/platform/      # AI client, telemetry, TTS/audio, observability, storage
convex/platform/   # external AI/email/push adapters and backend observability
src/components/ui/ # domain-neutral visual primitives only
src/app/landing*/  # route-local marketing code unless genuine reuse emerges
```

Domain names are not final until the ubiquitous-language work is accepted. Do
not create both an old and a new root for synonymous concepts.

### Expected shape of a domain pair

Use only the files a domain needs. This is a shape, not a mandatory template:

```text
src/domains/reading/
  model.ts              # canonical domain values and states
  policy.ts             # pure durable decisions
  interface.ts          # small interface used by callers, when one is earned
  client/               # browser/Convex adapters that hide real orchestration
  ui/                   # reading-specific views and controllers

convex/domains/reading/
  model.ts              # Convex-specific persisted shapes, if needed
  policy.ts             # backend-only decisions
  queries.ts            # internal implementation
  mutations.ts          # internal implementation
  actions.ts            # external API orchestration
  repository.ts         # only when it hides meaningful persistence knowledge

convex/reading.ts        # stable registered Convex interface during migration
```

Do not create empty folders, generic barrels, one-function pass-through files,
or interfaces with only one adapter. A root `convex/<name>.ts` entrypoint may
remain thin when it is the required Convex registration seam and preserves
stable generated references; business rules must sit behind it.

### Dependency rules

1. `src/app/**` composes domain UI and platform capabilities. It owns routing,
   layout, and route parameters, not business policy.
2. `src/domains/<a>/**` may use its own public model and platform modules. It
   must not deep-import another domain's implementation.
3. Cross-domain work uses the other domain's small exported interface or is
   coordinated by a clearly named application module.
4. `src/components/ui/**` contains no L2 business language or Convex knowledge.
5. Convex registered functions derive identity from Clerk auth. Client code
   never supplies identity for authorization.
6. `convex/domains/<a>/**` owns transactions, authorization, persisted
   invariants, indexes, and backend orchestration for that domain.
7. Convex may import runtime-neutral values from a paired `src/domains/<a>`
   model or policy only when they are genuinely shared. Convex must never import
   from `src/app`, `src/components`, `src/hooks`, browser adapters, or a broad
   cross-domain utility bucket.
8. External AI, email, push, PostHog, filesystem, and browser capabilities sit
   behind platform adapters. Domain modules receive results or narrow ports;
   they do not learn vendor SDK details.
9. Validators live with their owning domain where Convex permits it. Keep
   `convex/validators.ts` only as a temporary compatibility export while it is
   being emptied.
10. `src/types`, `src/constants`, `src/lib`, `convex/lib`, and a global mapper
    file are migration sources, not desired destinations for new business
    knowledge.

### Interface standard

For each migrated domain, write down its interface before moving code:

- the operations callers need;
- inputs and returned outcomes;
- ownership and authorization invariants;
- state transitions;
- idempotency requirements;
- expected errors and which errors are deliberately hidden;
- transaction and external-effect boundaries;
- observability emitted on success and failure.

Prefer one operation that completes a business action over several methods that
expose its internal steps. Tests and callers should cross the same seam.

## Ubiquitous-language migration rules

`UBIQUITOUS_LANGUAGE.md` is the vocabulary source of truth during this work.
Phase 0 must review and accept or revise its provisional terms before production
renames begin.

For every concept, maintain a rename ledger with:

| Canonical term | Current aliases | Code symbols | Persisted names | UI copy | Analytics | Migration class |
| --- | --- | --- | --- | --- | --- | --- |

Classify each rename before editing:

1. **Source-only**: local types, variables, functions, files, and folders.
2. **Public interface**: Convex function references, component props, URLs, or
   exported types; requires a compatibility window or coordinated caller move.
3. **Persisted**: Convex tables, fields, discriminators, status values, and
   stored local/browser keys; use widen-migrate-narrow.
4. **Observed**: analytics event names and properties; preserve historical
   queryability through versioned compatibility or an explicit mapping.
5. **Product language**: visible labels and help text; coordinate with the code
   rename but do not rewrite unrelated copy.

No synonym aliases should remain indefinitely. Every compatibility alias must
have an owner, deletion condition, and target phase. Do not rename persisted
data merely for aesthetics; do rename it when the mismatch keeps two domain
models alive or makes correct use ambiguous.

## Testing policy for this refactor

### What to preserve and rewrite

Keep tests that protect behavior whose regression would be expensive or hard to
notice, then move them to the owning domain interface:

- authentication, authorization, and learning-profile ownership;
- access-plan, entitlement, scheduling, and coach-capability decisions;
- idempotent claims, retries, recovery, and duplicate-request handling;
- durable lifecycle transitions for practice, guided learning, roleplay,
  reading generation/import, and coach sessions;
- atomic completion and evidence application across missions and activities;
- deterministic policy with meaningful business outcomes;
- privacy/redaction and observability failure isolation;
- schema and import boundaries that prevent corrupt or lossy persisted data.

Where multiple unit tests cover private steps of one operation, replace them
with fewer tests through the new domain interface. Delete the old tests in the
same phase; do not layer a second suite on top.

### What to remove

Delete tests whose primary assertion is one of the following unless it encodes
an explicitly accepted business invariant:

- exact marketing, greeting, coach, commitment, or prompt prose;
- the presence of particular prompt fragments rather than a structured prompt
  contract;
- exact catalog counts, emoji presence, order, or incidental labels;
- exact arrays of onboarding steps when the real invariant is eligibility or
  completion;
- route allow/deny lists duplicated from implementation;
- source-file substring checks such as inspecting `proxy.ts` text;
- helper threshold tables used only to render an animation or marketing scroll;
- exact sound-pack function identity or other configuration wiring;
- snapshots or object equality for presentation-only phrasing;
- private mapper/helper shapes that disappear behind a domain interface.

Initial likely deletion or substantial-rewrite candidates include the landing
scroll, navigation visibility, commitment-content, home greeting,
PWA source-inspection, sensory configuration, presentation-copy, prompt-string,
catalog-size, and other view-shape tests under `src/`. Decide from the invariant,
not from the filename.

### Test budget

- The suite must not gain test cases during this refactor.
- A phase that adds a replacement test must delete at least as much obsolete
  test surface in that phase.
- Prefer fewer scenarios that exercise the public interface and its critical
  branches over exhaustive examples of private helpers.
- Do not set an arbitrary final count. Record why every surviving file earns
  its maintenance cost.
- Run the whole remaining suite at every checkpoint.

## Execution phases and stop points

Each phase below is independently releasable. At its checkpoint the application
must build, the retained tests must pass, and affected authenticated flows must
be smoke-tested. If work stops there, no half-migrated caller, dual write, or
temporary bypass may be required for normal operation.

### Phase 0 — Vocabulary and migration ledger

**Goal:** agree on the model before changing runtime code.

Work:

1. Review `UBIQUITOUS_LANGUAGE.md` against product behavior, schema, types,
   prompts, analytics, and visible UI.
2. Resolve flagged ambiguities with explicit canonical names.
3. Produce the rename ledger, including persisted and observed names.
4. Produce a domain ownership map: every current business file gets one target
   domain, one platform target, a route-local designation, or a deletion.
5. Produce a test disposition ledger: keep-and-rewrite, delete, or temporarily
   keep, with the protected invariant named.
6. Decide the migration order using change amplification and operational risk.
7. Capture the current checks: `npm test`, `npm run lint`, and `npm run build`.

**Checkpoint 0:** documentation and ledgers are accepted; runtime behavior and
the current test suite are unchanged. It is safe to stop.

### Phase 1 — Architecture rails and one thin pilot slice

**Goal:** prove the paired-root shape and dependency rules without touching a
large workflow.

Work:

1. Add only the roots required by the pilot domain.
2. Choose a small, well-understood vertical such as vocabulary capture/read or
   reading playback—not chat, coach access, or schema-wide identity.
3. Move its canonical model, pure policy, mapping, backend implementation, and
   domain UI/controller into the paired roots.
4. Preserve the existing route and Convex function references at the entry
   seams.
5. Replace its private/helper tests with fewer interface tests; remove its
   low-value tests.
6. Add narrow import restrictions only after the pilot establishes the valid
   paths. The rule should prevent known dependency inversions without forcing a
   repository-wide move.
7. Document the proven folder/interface pattern briefly in the plan ledger; do
   not turn `AGENTS.md` into a file inventory.

**Checkpoint 1:** the pilot domain is fully migrated, old files for that domain
are gone, all other domains still work in their old locations, and existing
public behavior is preserved. It is safe to stop.

### Phase 2 — Learner identity and learning profile

**Goal:** establish the cross-cutting language and ownership model used by all
later domains.

Work:

1. Separate authenticated identity/account-wide data from per-language learning
   profile data in names, types, and interfaces.
2. Replace the current composite `UserProfile` concept with canonical domain
   projections. Do not let UI types pretend to be persisted documents.
3. Consolidate language, proficiency, coach style/persona, learning goals,
   training rhythm, exposure channels, broad interest areas, and detailed
   interests under the learning-profile domain.
4. Move onboarding flow policy out of the route component. The route should
   compose steps; the domain module decides setup/edit eligibility and accepted
   transitions.
5. Move settings according to ownership: account-wide settings to identity,
   language-specific preferences to learning profile, and device-only settings
   to platform/browser storage.
6. Migrate persisted names only with additive fields/read fallback/backfill/
   write switch/removal. Do not combine unrelated data cleanup.
7. Rewrite only the profile ownership and transition tests worth retaining;
   remove exact step-array and presentation tests.

**Checkpoint 2:** sign-in, first-language onboarding, additional-language setup,
profile switching, profile editing, and settings work with one vocabulary and
clear ownership. Later domains can depend on stable learner/profile interfaces.
It is safe to stop.

### Phase 3 — Vocabulary, practice, and learning plan

**Goal:** make the learning loop explicit without coupling three domains'
internals.

Work:

1. Migrate vocabulary ownership: term/meaning model, capture, archive/favorite,
   SRS state, mapping, and mutations.
2. Migrate practice selection and session lifecycle. Keep authenticated Convex
   selection and cooldown logic as the durable source of truth.
3. Give the learning-plan domain ownership of battery/readiness, daily plan,
   mission/activity selection, availability, replacement, and evidence
   application.
4. Define narrow cross-domain outcomes: vocabulary and practice report completed
   evidence; the learning plan applies it. Do not let each activity edit plan
   internals directly.
5. Resolve `learningGoals` versus `missions`, `learningActions`, and
   `masteryMissions` in vocabulary and code. Preserve genuinely distinct
   concepts with distinct names.
6. Replace global mastery types and `convex/lib/mastery` imports with domain
   interfaces.
7. Rewrite deterministic planner, state transition, ownership, and atomic
   completion tests. Delete private catalog/shape tests.

**Checkpoint 3:** term library, capture, SRS review, practice sessions, home
learning plan, battery, mission launch/completion, and activity evidence work
end to end. It is safe to stop.

### Phase 4 — Reading

**Goal:** unify the reading model while keeping delivery, import, generation,
and consumption distinct.

Work:

1. Decide and implement the canonical relationship between a Reading, daily
   delivery, imported reading, and Reading Lab artifact.
2. Replace `ContentItem`/`digestItem`/reading aliases with the accepted model in
   types, mappers, Convex interfaces, and UI.
3. Move daily allocation/eligibility, interest rotation, generation claims,
   imports, reading progress, bookmarks, deletion, and playback contracts to
   the reading pair.
4. Keep external AI extraction/generation behind backend platform adapters.
5. Split reader workflow/state from rendering. Browser selection and TTS are
   platform capabilities supplied to reading UI, not reading entities.
6. Use a migration for persisted table/field renames only if the accepted model
   requires it; otherwise isolate legacy storage names in the repository
   adapter and remove them from the domain interface.
7. Retain tests for claim idempotency, lossy import rejection, ownership,
   progress/completion, and meaningful playback behavior. Remove catalog-size,
   exact prose, and private mapping tests.

**Checkpoint 4:** Feed/daily delivery, imported readings, reader progress,
bookmarks, selection, TTS playback, and Reading Lab handoff work with one reading
language. It is safe to stop.

### Phase 5 — Coach access, schedules, and appointments

**Goal:** hide policy, grants, entitlements, scheduling, appointments, claims,
usage, and reminders behind one coach-access interface.

Work:

1. Make precise distinctions among access plan, entitlement, grant, policy,
   schedule, appointment, availability window, capability decision, access
   claim, and usage budget.
2. Move duplicated validators, constants, types, and policy helpers into the
   paired domain roots.
3. Keep authorization and access decisions in Convex and identity-derived.
4. Provide small operations for availability presentation, schedule changes,
   appointment changes, capability acquisition, and reminder delivery. Do not
   expose the internal chain to frontend callers.
5. Separate durable policy decisions from presentation prose.
6. Preserve operational observability and reminder idempotency.
7. Rewrite the current high-value access/schedule tests at the new interfaces,
   consolidating overlapping fixtures and deleting exact copy/presentation
   assertions.

**Checkpoint 5:** access-plan resolution, limited/unrestricted access, coach
schedules, appointments, rescheduling, claims, budgets, upcoming appointments,
push, and email reminders work end to end. It is safe to stop.

### Phase 6 — Coaching sessions and focused conversation

**Goal:** establish one top-level interaction model and reduce the chat route to
composition.

Work:

1. Resolve the relationship among legacy chat session, coach session,
   conversation thread, general conversation, and specialized sessions.
2. Make one top-level coach-session interface responsible for start/resume,
   mode, active artifact, turn recording, history visibility, access lease, and
   completion.
3. Migrate conversation focus as a coaching subdomain/value with explicit
   attachment, availability, missing-material, and turn-budget rules.
4. Move quick-action semantics, prompt assembly, and message mapping into the
   coaching domain; keep model invocation in backend platform adapters.
5. Decompose `src/app/chat/page.tsx` by knowledge. The route should select and
   compose a workspace. Domain controllers own workflows; views render state;
   browser/media adapters own recording, storage, and selection.
6. Do not create a large global React context that merely relocates the same
   state. Prefer cohesive controllers with narrow returned state/actions.
7. Migrate `chatSessions`/`coachSessions` persisted data only through a staged
   compatibility plan. Remove legacy identity only after all readers, writers,
   resumes, links, and indexes use the new model.
8. Rewrite ownership, idempotent turn persistence, focus resolution, access,
   and lifecycle tests. Replace prompt-fragment tests with structured prompt
   input/output or policy tests only where they protect a durable constraint.

**Checkpoint 6:** general chat, history/resume, quick actions, conversation
focus, audio input, reading discussion, and mode switching work through the new
coach-session model. The legacy session path is either fully compatible or
fully removed. It is safe to stop.

### Phase 7 — Guided learning and roleplay

**Goal:** migrate the two specialized coaching workflows behind their own deep
interfaces.

Work:

1. Migrate guided-learning target, phase, support, evidence, difficulty,
   completion, message, and runtime policy.
2. Migrate roleplay request, scenario, scene, participant/NPC turn, pace,
   coaching help, lifecycle, and review policy.
3. Both domains integrate with coaching through the accepted coach-session
   interface and with learning plan through evidence outcomes. Neither reaches
   into those implementations.
4. Separate deterministic policy from AI prompt/runtime and from React views.
5. Break the large flow/sidebar components along these knowledge seams. Avoid
   prop-drilling a giant internal state model back into views.
6. Keep scenario/turn schema validation and external model work on the backend.
7. Rewrite lifecycle, evidence, bounds, ownership, idempotency, and review tests
   through the new interfaces. Remove tests of literal prompt copy and private
   helper topology where a domain outcome covers it.

**Checkpoint 7:** guided learning and roleplay can start, resume, advance,
complete/fail, produce learning-plan evidence, and render correctly through the
new architecture. It is safe to stop.

### Phase 8 — Platform extraction and frontend completion

**Goal:** remove remaining layer buckets and finish frontend modularity without
inventing business abstractions.

Work:

1. Move AI model creation, telemetry, observability, TTS/audio, push/email, and
   browser storage into explicit platform modules.
2. Split TTS context only where playback/cache/device capabilities form real
   seams. Keep one implementation direct rather than wrapping it in hypothetical
   interfaces.
3. Finish home dashboard, settings, onboarding, reader, term-library, and
   practice UI extraction into their owning domains.
4. Keep shared visual primitives domain-neutral. Move domain-specific
   components out of the global `src/components` bucket.
5. Delete emptied `src/types`, business portions of `src/constants`, business
   portions of `src/lib`, `convex/lib`, global mapper modules, and temporary
   compatibility exports.
6. Handle marketing pages separately. Do not mix an active landing-page redesign
   with this business architecture migration.
7. Tighten import restrictions to enforce the final dependency graph.

**Checkpoint 8:** no business concept requires searching generic layer buckets,
large screens are compositional, and backend/frontend dependencies follow the
paired-root rules. It is safe to stop.

### Phase 9 — Language and compatibility closeout

**Goal:** leave one architecture and one language, not a permanent migration
layer.

Work:

1. Search for every alias marked for removal in the rename ledger.
2. Complete remaining persisted backfills and remove old fields, indexes,
   discriminators, local-storage keys, and compatibility readers only after
   live/dev verification shows no remaining dependency.
3. Remove deprecated exports such as synonymous constants and old public types.
4. Verify analytics compatibility and update dashboards/queries if event names
   changed.
5. Reassess every surviving test file against the test policy and delete
   redundant coverage.
6. Update `AGENTS.md` only with durable conventions future agents need. Update
   `DESIGN.md` only if durable UI, motion, or sound conventions changed.
7. Replace this temporary plan with a concise durable architecture note, then
   delete this file when the user approves closeout.

**Checkpoint 9:** old vocabulary and compatibility paths are gone, documentation
matches code, and the application is operating solely on the paired-domain-root
architecture.

Completed 2026-07-20. Domain, registered-interface, URL, and product vocabulary
is canonical. The only historical names left are the persistence and analytics
contracts listed in `docs/architecture/paired-domain-roots.md`, plus the
production-only migration seam described there. Safe to stop. Signed: Codex.

## Verification at every checkpoint

Minimum automated verification:

```bash
npm test
npm run lint
npm run build
```

When Convex code changes:

- read `convex/_generated/ai/guidelines.md` before editing;
- let Convex regenerate `convex/_generated/**`; never hand-edit it;
- verify validators, generated references, indexes, and authenticated ownership;
- run the relevant Convex development/type generation command supported by the
  current environment;
- inspect migrations and data compatibility before removing old fields.

Browser smoke verification should cover only the flows affected by the phase,
plus sign-in/profile switching and one unaffected core flow as a regression
sentinel. Use the existing Clerk development test account and fixed code from
`AGENTS.md` when needed. If authentication prevents browser verification, report
that explicitly rather than claiming the flow works.

At each checkpoint record:

- files/domains migrated;
- compatibility paths introduced or removed;
- retained/deleted/rewritten test counts and the invariants they protect;
- lint/build/test result;
- browser flows verified;
- schema/data migration state;
- known issues that are safe to defer.

## Agent working rules

1. Start each phase by inspecting the current code and working tree. Existing
   edits belong to the user.
2. Work on one domain pair at a time. Do not prepare empty future roots.
3. Before a significant interface change, sketch two materially different
   interfaces and choose using depth, locality, change amplification, and
   operational risk. The paired-root choice itself is already settled.
4. Move and simplify; do not copy and layer. Delete obsolete files and tests in
   the same phase once callers have moved.
5. Preserve public Convex references until a coordinated migration is ready.
6. Do not combine schema renames, behavior changes, UI redesign, and test
   rewrites into one unreviewable step.
7. Never add auth bypasses, client-supplied ownership, hand-edited generated
   files, or frontend-only practice selection.
8. Keep external effects observable using existing infrastructure. Trace AI
   interactions with relevant learner and session context.
9. If a phase reveals that the accepted language or domain ownership is wrong,
   stop at the current checkpoint and revise the model before moving more code.
10. Do not proceed to the next phase merely because the current diff compiles.
    The checkpoint requires working behavior and removal of the superseded path.

## Definition of done

The refactor is complete when:

- each business concept has one canonical term and one owning domain;
- the same term is used in domain types, interfaces, code, and product language,
  with intentional adapter mappings for any unavoidable external names;
- `src/domains` and `convex/domains` mirror the actual business capabilities;
- routes and large views compose domain modules instead of implementing domain
  workflows;
- Convex does not depend on frontend implementation modules;
- cross-domain behavior uses small interfaces, not deep imports or shared
  mutable knowledge;
- legacy generic buckets and compatibility aliases are removed;
- the test suite is smaller and each surviving test protects a named, durable
  invariant through a domain interface;
- `npm test`, `npm run lint`, and `npm run build` pass without increasing the
  existing lint warning set;
- affected authenticated browser flows have been verified;
- schema and analytics migrations are complete and observable;
- the application remains releasable at every recorded checkpoint.
