# Paired Domain Roots

L2 organizes business behavior in matching frontend and backend domain roots:

```text
src/app route -> src/domains/<domain> -> platform adapter
Convex entrypoint -> convex/domains/<domain> -> platform adapter
```

Routes compose screens; they do not own business workflows. Frontend domains
own browser-side models, policy, controllers, projections, and domain UI.
Backend domains own authorization, persistence rules, lifecycle transitions,
and orchestration. `src/platform` and `convex/platform` isolate technical
capabilities. `src/shell` composes authenticated providers and cross-domain
navigation. Domains must not import routes or the shell.

## Canonical language

`UBIQUITOUS_LANGUAGE.md` is the vocabulary source of truth. Public Convex
interfaces, URL parameters, domain types, product copy, and observability
builder inputs use those terms. Important registered interfaces include:

- `learningProfiles`, `learningPlan`, and `learningFocus`
- `readings`, `readingActions`, and `readingScheduler`
- `coachSessions`, `coachActions`, and internal `generalConversations`
- `guidedLearning`, `guidedLearningActions`, `roleplay`, and
  `roleplayActions`

The schema registry is `convex/schemaValidators.ts`. It describes stored data;
it is not a domain API.

## Persistence and analytics adapters

Some physical Convex identifiers predate the canonical language. Renaming a
table changes Convex document-ID types and requires a cascading data migration,
so these names are stable storage-adapter contracts:

- `masteryPlans`, `masteryMissions`, and `learningActions`
- `digestItems`, `digestLogs`, and `readingLabPieces`
- `chatSessions`, `chatMessages`, and specialized `chatSessionId` relations
- `coachAccessClaims.generalChatSessionId` and its `general_chat` capability
  discriminator
- `coachAppointmentOccurrences` and occurrence-named relation fields
- `practiceSessions.difficultTermIds`
- learning-profile fields `language`, `proficiency`, `domains`, and `persona`

These identifiers may appear in `schema.ts`, `schemaValidators.ts`, migrations,
generated `Id` types, repositories, and explicit projection functions. They
must not be exposed as public argument names, product language, URL parameters,
or frontend domain fields. New code maps them at the persistence boundary.

Observed event names and properties such as `daily_digest_*`, `mastery_*`,
`chat.*`, `user.proficiency`, `user.persona`, and `user.domains` are stable
analytics contracts. Callers use canonical input names; the observability
adapter maps them to those established keys so existing dashboards remain
continuous.

`coachSessions.generalConversationId` is canonical. The development data was
backfilled on 2026-07-20 and runtime code no longer reads
`legacyChatSessionId`. The optional legacy schema field and its two migrations
remain only so production can run the same widen/migrate/narrow sequence; after
that deployment, remove the field and completed migration scaffolding.

## Tests

Prefer a small number of domain-interface tests for ownership, invariants,
state transitions, idempotency, bounds, and loss prevention. Do not test literal
prompt text, private helper structure, catalog size, snapshots, or framework
wiring unless that surface is itself a durable contract.
