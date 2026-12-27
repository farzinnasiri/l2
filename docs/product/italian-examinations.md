# Italian examinations

This is an independent examination with one report and L2 feedback after
submission. The Italian level panel opens a compact setup dialog; beginning
opens the full-page examination. `/assessment` also opens setup. The feature
is behind `ITALIAN_EXAMINATIONS_ENABLED`.

## Current scope

Attempts, responses, speaking recordings, listening audio, transcripts, reports,
and decisions are saved in Convex. Answers autosave, and the active examination
resumes after leaving or refreshing. Submitted answers are frozen. Submission
starts the seven-day interval, including partial checks. Failed reviews can be
retried without starting another check or moving the eligibility date.

A completed report applies advancement and bounded progress changes atomically.
Moving down requires an explicit choice. Past reports stay available from the
setup dialog. Examination evidence is not fed into ongoing Coach memory,
Learning Focus, SRS, or Learning Activity Evidence; L2 gives feedback only in
the examination report.

## Proficiency

Shared definitions use stable IDs 0–6: A0, A1, A2, B1, B2, C1, C2. A0 means
Starting from zero and is informed by CEFR Pre-A1. It is not an official seventh
CEFR certificate band. Existing IDs 1–6 retain their numeric identity. Old
hybrid labels and personality names have been removed. The Level Check
in setup is an estimate; an Examination is the stronger measurement. Introductory A1 learning
content remains available to A0 learners with zero-level coaching instructions.

## Examination shape

One attempt samples the starting level and its immediate next level. C2 checks
within C2. The planned duration is 20–25 minutes, without a time limit. It has 14 task groups and 22 individual responses,
shown one question at a time. Reading passages remain beside the active question
on desktop and above it on mobile. Section navigation allows revisiting answers.

| Section             | Tasks                                    | Planned minutes | Overall weight |
| ------------------- | ---------------------------------------- | --------------- | -------------- |
| Language in context | Six choices or typed gaps                | 3               | 20%            |
| Reading             | Two original texts, three questions each | 4               | 20%            |
| Listening           | Two recordings, three questions each     | 4               | 20%            |
| Writing             | Two brief purposeful responses           | 6               | 20%            |
| Speaking            | Two recorded responses                   | 5               | 20%            |

Task selection rotates through 154 original task groups across A0–C2, preferring
tasks absent from the last four attempts. Each band contains 22 task groups. When a section
pool is exhausted, repeats are necessary. The current UI uses the curated bank. AI-authored one-off passages are deferred
until item validation can happen before an examination is admitted.

Listening allows two plays at normal speed. The same audio is saved for the attempt
for revisits; transcripts and answer keys stay hidden. Speaking recordings are
limited to two minutes and 1.5 MB each, with a live microphone waveform. There
is no typed speaking substitute. Results show skill scores, the saved level and progress change,
and brief L2 feedback; further feedback and task evidence expand on request.

## Scoring and decisions

The backend scores objective answers against private keys. Typed gaps use a
word bank so another equally valid expression does not receive a false zero.
Matching ignores case and outer whitespace. Production is
reviewed on task achievement, linguistic range, control, and coherence using
0–4 rubric ratings, weighted 40%, 20%, 25%, and 15%. The reviewer must cite an
actual excerpt from the submitted response. Speaking uses a transcription and
therefore assesses spoken content only. It does not assess pronunciation,
accent, live interaction, or delivery fluency.

Each section averages its task scores; the overall score averages the five
sections. Unanswered tasks, unplayed listening, or missing speaking evidence
make the report incomplete. A partial score describes available evidence and
cannot trigger progression.

Progression policy is `italian-1`:

- Advance one band when all tasks are assessable, every next-band section is
  at least 60%, and the next-band average is at least 70%.
- Offer moving down one band when at least two current-band
  sections are below 45%. Difficulty at the next band does not establish this. Acceptance sets the lower
  band and starts its progress at zero; declining retains the existing band.
- Otherwise retain the current band. The progress adjustment is
  `round((overall - 60) / 2)`, bounded to -5 through +20 percentage points and
  clamped to 0–100. After advancement, new-band progress is
  `round(next-band average - 70)`, clamped to 0–40.
- A submitted examination makes another eligible exactly seven days later.

These are reversible product thresholds, not established CEFR cut scores.
A short sitting samples capability near the starting point. It cannot certify
the full band, especially C1/C2, or infer a precise lower band from failure.
The lower-band option is a suggested starting point.

## Engineering boundary

The App Router entrypoint composes the assessment domain UI. Assessment owns
admission, private task snapshots, answer storage, recording storage, TTS,
transcription, review, reports, and level decisions. Public functions verify
profile ownership. Answer keys and listening scripts never reach the active
client. Listening plays are counted on the server, with at most two per group.

Submission freezes answers and queues a revision-bound review. Internal jobs
read the admitted attempt rather than relying on browser authentication.
Timeouts preserve evidence and enable retry; stale jobs cannot finalize twice.
Finalization reads the current server-derived readiness and checks that the
profile level still matches admission before applying any change. Lower-level
acceptance also checks that this report is the profile's latest applied report.

An examination progress anchor stores the displayed readiness and the practice
evidence baseline at application. Later practice changes add to that anchor.
Manual proficiency edits clear the anchor. Reports retain the policy version,
actual applied level and progress, and any lower-level choice. AI access checks,
usage limits, lifecycle events, and metadata-only provider traces remain active.

## Research

Language-specific scope and original examples are documented in:

- [A0 to A1](../research/italian-assessment-a0-a1.md)
- [A1 and A2](../research/italian-assessment-a1-a2.md)
- [B1 and B2](../research/italian-assessment-b1-b2.md)
- [C1 and C2](../research/italian-assessment-c1-c2.md)

The research uses official CEFR, CILS, CELI, and PLIDA material as references.
Published test questions have not been copied. The product thresholds are not certified cut scores; further item trials and
human calibration can improve their reliability.
