# Learning Plan Recommendation System

This document is the durable product and engineering plan for L2's Learning
Plan. It records the defects found in the August 2026 audit, the agreed target
model, and the staged rollout. Code remains the source of truth for shipped
behavior.

Implementation status: the stability, Activity Evidence, capability-slot,
dynamic-shape, bounded-preference, and learner-recognition layers are
implemented behind policy version
`learning_plan_v5_capability_preferences`. Deployment status remains separate
from this code-level record.

## Product promise

The Learning Plan should make the next useful learning action obvious while
recognizing useful work the learner chooses elsewhere in L2.

The plan is a published commitment for one local date. It is not a live feed.
After publication it may change only because the learner completes or swaps
work, explicitly adds more work, or a real commitment such as a Journey or
Coach Appointment changes.

The engine should preserve the acquisition loop over time:

`input -> noticing -> retrieval -> production -> interaction -> feedback -> re-encounter`

Daily recommendations do not need to exercise every transition equally. Across
a rolling two-week window, however, the learner must receive sufficient
retrieval, input, production, and repair when an active Learning Focus exists.
Preference may select a valid format; it may not erase a needed capability.

## Product invariants

1. **Stable day:** background maintenance never silently re-ranks or appends to
   a plan the learner has already received.
2. **Fixed commitments first:** an active Journey contributes its exact required
   activity. Commitments are never ranked or swapped.
3. **Capabilities before formats:** policy chooses the learning capabilities the
   day needs before selecting Reading, Practice, Roleplay, Scene Description,
   or Guided Learning as the delivery format.
4. **Open credit:** every bounded completed learning experience produces
   Activity Evidence. Compatible unsuggested work may fulfill an open capability
   slot; other useful work remains visible as additional completed work.
5. **Preference is bounded:** preference changes the format inside a valid slot,
   never the required coverage, total workload, or commercial availability.
6. **Exploration is bounded:** at most one eligible recommendation per day may
   explore an uncertain format. Recovery days and fixed commitments do not
   explore.
7. **Adult recovery:** a smaller day is easy, useful, and satisfiable. It is not
   a punishment and does not use guilt.
8. **Depth matters:** low-frequency/high-depth learning is not treated like
   low-frequency/low-effort learning.
9. **Domain ownership:** learning domains emit Activity Evidence through the
   Learning Plan interface. They do not mutate plan state or preference state
   directly.
10. **Explainable policy:** deterministic policy owns counts, thresholds,
    coverage, availability, and safety. LLM output may supply a topic or
    scenario, never invisible ranking facts.

## Target model

### Fixed commitment

An exact activity that must be present. The first implementation is the active
Everyday 1000 Journey step. A fixed commitment can only be fulfilled by matching
evidence.

### Capability slot

A stable position in the day's plan representing a learning need such as
retrieval, input, production, or repair. A slot owns its reason, difficulty,
availability, and ordinal. Once published, its identity does not change.

### Recommendation binding

The concrete format and launch details attached to a capability slot. Preference
and bounded exploration act here. A production slot may bind to Roleplay or
Scene Description; changing that binding does not remove production from the
plan.

### Activity Evidence

An idempotent durable record of a completed bounded learning experience. It
records the source experience, Activity Family, format, local date, credits,
and whether it fulfilled a plan activity explicitly, was reconciled to a
compatible slot, or remained unplanned.

### Learner activity preference

A small, decayed per-profile and per-format history. Voluntary completion is the
strongest implicit positive signal. Suggested completion is positive. Swapping
away is negative. Opening without completing and merely ignoring a suggestion
remain weak or neutral until enough evidence exists.

## Dynamic daily shape

The daily shape uses Training Rhythm, Learner Momentum, Battery, proficiency,
recent activity depth, recency, availability, and rolling capability coverage.

- A genuinely returning or low-follow-through learner receives the smallest
  useful set, with simple difficulty and low starting friction.
- A learner active on fewer days but doing substantial work on those days keeps
  a normal plan rather than being incorrectly classified as disengaged.
- Stable learners receive the rhythm baseline.
- Strong, rising Momentum may add at most one activity within the global cap.
- Proficiency primarily increases task depth, scaffolding removal, and variety;
  it does not cause exponential growth in activity count.
- Coach-only formats remain governed by Coach Entitlement and Availability
  Windows. Coverage debt is scheduled when a valid format is available rather
  than recommending an unreachable activity.

Initial policy values are intentionally conservative and versioned. They are a
starting policy to observe, not claims about universal learning dosage.

## Preference and explore/exploit

The engine first chooses a capability slot, then ranks only formats that can
validly fill it.

Preference history decays toward neutral over time. Its ranking contribution is
hard-capped so pedagogical need, availability, and coverage remain dominant.
Low-data learners stay near neutral.

Exploration is deterministic for a profile and local date, frozen when the plan
is published, limited to one eligible slot, disabled during recovery, and never
applied to fixed commitments. Its score is versioned and hard-capped beneath
the capability and availability decisions.

## Today’s Activities experience

Keep the current visual structure. Improve its semantics:

- Suggested work stays in **Anytime** and **With L2**.
- A compatible activity completed elsewhere fulfills the slot and says what
  actually fulfilled it, for example “Completed with Scene Description.”
- Useful work without a compatible slot appears quietly under **Also completed
  today**. It does not expand the required denominator or create more work.
- An opened but abandoned activity has a clear return or swap path.
- Fixed commitments remain visibly non-swappable.

## Defects to remove

- [x] Hourly appointment maintenance can recompute and append new coach
  activities to an already-published plan.
- [x] Appointment reconciliation deduplicates by recommendation ID instead of a
  stable slot or quota.
- [x] Future-date appointments can create tomorrow's plan from today's state.
- [x] A plan stores only one appointment ID even when multiple appointments
  exist on the same date.
- [x] Coach candidates are inserted before required families and can starve a
  required family in a small plan.
- [x] Opening an activity creates an `in_progress` trap with no return or swap
  path.
- [x] Ordinals are sometimes derived from live row count and sometimes from the
  maximum ordinal.
- [x] Everyday Journey insertion can reopen a completed plan unexpectedly.
- [x] Evidence scans use inconsistent completion semantics across domains.
- [x] Unplanned completions affect Battery and ranking but usually cannot
  satisfy Today’s Activities.
- [x] Coach briefs count completed plan rows rather than all completed learning
  evidence.
- [x] Goal fit and level fit are constant within a candidate set and therefore
  do not meaningfully rank recommendations.
- [x] The current repetition penalty acts as an anti-preference mechanism.
- [x] Roleplay versus Scene Description is frequently decided only by the hash
  tie-break.
- [x] A displayed plan can remain unpublished and later receive background
  appointment work.
- [x] Swapping can replace a required capability with a different Activity
  Family.
- [x] Format novelty is modeled as capability coverage and can overpower a
  learned format preference.
- [x] Everyday Journey completion and its Practice Session can double-credit
  one experience.
- [x] Voluntary Term capture and Exposure Entries are missing from normalized
  Activity Evidence.
- [x] Preference strength decays only when another interaction is written.
- [x] Bounded evidence reads retain the oldest records instead of the newest.
- [x] A later Coach Appointment does not reopen activities blocked by an
  earlier missed appointment.

## Delivery stages

### Stage 0: stability

- Make appointment reconciliation quota/slot idempotent.
- Do not materialize recommendations for future local dates.
- Preserve ordinals using `max + 1`.
- Keep completed plans completed unless the learner explicitly adds work.
- Add a recoverable path from `in_progress`.
- Lock the observed 14:59 insertion into an integration regression test.

### Stage 1: Activity Evidence

- Add the normalized evidence table and one domain-owned recording interface.
- Dual-write evidence from every bounded completion flow.
- Reconcile unsuggested completions to compatible open slots.
- Prefer normalized evidence for sources that have it and retain legacy reads
  for older completions, avoiding double-counting during the cutover.

### Stage 2: capability slots

- Give new plan activities stable slot keys and kinds.
- Centralize plan reconciliation behind one module.
- Separate fixed commitments, capability choice, and format binding.
- Track all appointment commitments for a date.

### Stage 3: dynamic shape and preference

- Derive activity depth and low-follow-through posture.
- Enforce rolling two-week capability coverage.
- Persist decayed per-format preference evidence.
- Keep preference and exploration capped and versioned beneath capability and
  availability policy.

### Stage 4: learner-facing recognition

- Show the actual experience that fulfilled a slot.
- Add the quiet “Also completed today” group for unmatched evidence.
- Surface short human-written reason copy where it improves trust.

## Verification and guardrails

- Repeated appointment reconciliation produces an identical row set.
- A published plan never changes because scoring inputs drift.
- Every completion source is idempotent and produces at most one evidence row.
- Correcting or deleting a removable source removes its credit and reopens or
  re-reconciles the affected capability slot.
- Unscheduled Scene Description can fulfill an open production slot.
- Unmatched useful work is visible without increasing required activity count.
- A learner who prefers one production format still receives sufficient
  two-week input, retrieval, production, and repair coverage.
- Recovery plans remain reachable and easy.
- Preference never increases daily volume.
- Plan mutation rate after first publication approaches zero except for learner
  actions, evidence fulfillment, and real commitment changes.
- Learning signals and engagement diagnostics are measured separately.

## Explicitly out of scope

Email and push-notification triggers, adaptive reminder policy, reminder copy,
and reminder delivery are not part of this implementation. They continue using
the existing Learner State behavior until separately requested.
