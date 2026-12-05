# Paired domain roots

L2 organizes product knowledge by domain on both sides of the application:

- `convex/domains/<domain>/` owns authorization, persistence policy, lifecycle
  transitions, projections, backend orchestration, prompts and packs.
- `expo/src/domains/<domain>/` owns the screens and presentation logic for the
  same domain. It reads the backend through `@backend/_generated/*`.
- `expo/src/app/` and root Convex files compose domains; they do not own
  product policy.
- `expo/src/platform/` and `convex/platform/` own technical adapters whose
  behavior is independent of a product domain.
- `shared/` holds values both roots need and nothing that decides.

## Ownership rule

A domain is the only place that reads or mutates the implementation details of
its aggregate. Cross-domain callers use an owner-domain function or projection
whose name is expressed in the canonical language from `UBIQUITOUS_LANGUAGE.md`.
For example, Coach Access may report a missed **Coach Appointment**, but the
Learning Plan domain decides what happens to related **Learning Activities**.

Prefer an in-process owner-domain function when multiple state changes belong
in one Convex transaction. Do not create a registered pass-through function
solely to simulate a service boundary; that loses atomicity and adds a shallow
interface. Registered queries, mutations, and actions remain in the owning
domain's `*_interface.ts` composition files.

## Dependency test

Before adding a cross-domain import, ask:

1. Which domain knows the invariant being enforced?
2. Does the imported function hide that knowledge, or does it expose tables,
   legacy field names, time arithmetic, or provider mechanics to the caller?
3. Would another caller implement the same policy differently without this
   function?

If the import exposes mechanics, move the operation or projection behind the
owner. Keep the interface small, but make the implementation deep enough to
hide persistence and compatibility details.

## Compatibility boundaries

Historical table and observability names such as `masteryPlans` and
`masteryMissions` may remain inside Learning Plan persistence and analytics
adapters. They must not become product copy, public argument names, or shared
domain vocabulary. New code uses **Learning Plan**, **Learning Activity**, and
the other canonical terms in `UBIQUITOUS_LANGUAGE.md`.

Legacy cross-domain reads needed during a migration belong in one clearly
named owner-domain projection. Callers receive canonical values and do not
repeat fallback or de-duplication rules.
