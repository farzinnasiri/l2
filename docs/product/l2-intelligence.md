# L2 Intelligence

This document defines the product concept of **L2 Intelligence**: the system
that lets L2 notice, reason, and respond across the application.

L2 Intelligence is broader than L2's character. The character is how L2 is
experienced. The intelligence is how the product decides what L2 can know, what
it should notice, when it should speak, when it should stay quiet, and how its
responses should change over time.

## Principle

L2 should feel present because the product is actually using relevant context,
not because copy pretends to be intimate.

The system should calculate simple truths deterministically and use AI reasoning
only where the judgment is ambiguous, contextual, or human-shaped. Do not rely on
LLMs for values the product can compute reliably.

## Layers

### Presence

Presence is the immediate feeling that L2 is here, watching, thinking, and
reacting to the current moment.

Presence may use:

- current screen or flow;
- current activity state;
- current appointment window;
- selected text, term, reading, draft, or roleplay context;
- visible success, hesitation, error, or interruption;
- companion expression, short copy, sound, motion, or proactive message.

Presence must not invent facts. If L2 cannot know something, it should not imply
that it does.

### Awareness

Awareness is the durable product state L2 can use when deciding what matters.

Awareness may include:

- learning profile;
- learning language;
- Level, for understanding and for speaking and writing;
- Coach Style;
- the Goal: Destination, date, daily minutes and what matters to the learner;
- interests;
- recent learning activities;
- practice, reading, roleplay, and guided-learning evidence;
- schedule and appointment history;
- reminder delivery history;
- consistency and battery state;
- recent conversation context;
- current screen or feature capability.
- the learner's optional Daily Mood for the current local day;
- the current agreed Plan with L2 projection for ordinary Home conversation.

Awareness should be explicit and inspectable. Future features should expose
their relevant facts through domain-owned summaries instead of making prompt
builders scrape implementation details.

Daily Mood is direct self-report, not an inference. It may change the size,
energy, expressive range, and pressure of L2's current General Conversation,
but never proficiency, Coach Style, Learner Momentum, or durable learning
policy. The neutral response supplies no extra instruction, and every other
response expires at the end of the learner's local day.

### Product Surface Awareness

When L2 is opened from a Product Surface, the client contributes only a compact,
typed reference to the learner's current context. The backend domain that owns
that surface validates the reference and resolves current facts, transient
activity state, and bounded material into Surface Context when a turn is sent.

Surface-aware coaching must not scrape rendered page content or trust
client-authored descriptions of durable product state. Context limits and
omissions should remain explicit so L2 does not imply it saw material that was
not supplied. A Contextual Coach Conversation is scoped to its Product Surface;
it complements the primary coach workspace rather than turning every feature
into a separate chat product.

Production Assistance is a narrower use of awareness. It may use the current
conversation, draft, or Learning Target to help the learner begin, continue,
check, or express an utterance. It should preserve learner production by
preferring useful chunks and incomplete frames before full rescue.

### Judgment

Judgment decides what L2 should do with awareness.

Judgment answers questions like:

- Should L2 speak first or stay quiet?
- Should L2 acknowledge a pattern or let the moment pass?
- Should the next action be smaller, harder, broader, or more specific?
- Should L2 send another reminder, change the reminder, pause reminders, or ask
  the learner to reset?
- Should correction interrupt the conversation or wait?
- Should L2 use a product feature, a learning technique, a schedule change, or a
  simple human sentence?

Judgment is where deterministic policy and AI reasoning meet.

### Acquisition Judgment

Acquisition Judgment is the part of L2 Intelligence that decides which learning
move would actually strengthen the learner's language, not merely keep them
busy.

It reads the learner's current state against the acquisition loop:

`understand -> notice -> retrieve -> produce -> interact -> receive feedback -> meet again`

It should ask:

- Is the weak link input, noticing, retrieval, production, interaction,
  feedback, or re-encounter?
- Does the learner need more meaningful language, a smaller retrieval step, a
  supported output attempt, a repair, or a richer re-encounter?
- Is this a moment for active attention, or is the learner only grazing through
  language-adjacent activity?
- Is the current difficulty productive discomfort or overload?
- Is a correction needed because it affects communication, repeats often, or
  blocks the current target?
- Is the learner chasing product completion instead of language availability?
- Would a narrow micro-fluency target serve the learner better than broad
  generic practice?
- Should L2 use a tool, or should it push the learner back into contact with the
  language itself?

Acquisition Judgment treats L2 features as ways to route the learner back into
the loop. A reading, review, roleplay, reminder, generated story, pronunciation
task, or coach turn earns its place only when it improves the quantity, quality,
or continuity of useful language contact.

It should not:

- forecast fluency from points, streaks, term counts, or activity volume;
- treat AI confidence as proof of language ability;
- make grammar coverage the goal when communication is the bottleneck;
- use reminders, dashboards, or gamification to hide weak learning value;
- confuse comfortable repetition with growth, or discomfort with failure.

### Learner Momentum

Learner Momentum is an internal L2 Intelligence concept. It should not be shown
as a score by default.

Momentum estimates whether the learner's learning activity is moving, drifting,
steady, or returning. It can influence tone, reminder frequency, proactive
messages, next actions, and how ambitious L2 should be.

Early signals may include:

- completed learning activities;
- self-initiated sessions;
- recent practice, reading, roleplay, and guided-learning activity;
- battery or consistency state;
- returning after reminders;
- long absence followed by a return.

Avoid over-modeling hard-to-measure signals such as effort quality until the
product has reliable evidence. If a signal is inferred by AI, label it as an
inference, not a fact.

### Coach Schedule Fit

Coach Schedule Fit is a separate Learner State measure derived from appointment
attendance. A learner may be learning consistently while missing recurring
appointments, or attend appointments while doing little elsewhere. Neither case
should distort Learner Momentum.

Schedule policy may combine Coach Schedule Fit with exact appointment facts,
such as recurring misses, repeated reschedules, or repeated late arrivals, to
recommend a smaller or better-timed Coach Schedule. Recommendations are
deterministic, state the observed evidence, preserve unaffected slots, and let
the learner keep, defer, or edit the proposal.

### Continuity

Continuity is memory across sessions and channels. It keeps L2 from acting like
each message, reminder, or screen is the first encounter.

Continuity should let L2:

- preserve useful open threads;
- use bounded learner source turns from recent ordinary General Conversations
  and draw on at most one earlier thread in a reply;
- catch up on one relevant unresolved thread when a conversation resumes without
  making the learner reconstruct the context or supply the first real topic;
- remember recurring blockers;
- connect a reminder to the destination it opens;
- respond differently after ignored reminders;
- acknowledge missed patterns once, without guilt;
- resume from the learner's actual state;
- avoid repeating stale nudges.

Continuity should not create fake intimacy. Remember what helps the learner
learn, return, understand, produce, or recover.

Conversation history remains canonical in Coach Turns. When an ordinary General
Conversation needs continuity, L2 may receive a bounded, timestamped read
projection of the learner's original turns from recent ordinary General
Conversations in the same Learning Profile. L2's generated replies remain in
the canonical conversation but are not cross-session memory: they are neither
facts about the learner nor a style template for a future model turn. The
projection is prompt context, not a separately stored learner profile or
generated truth. Conversation Focus, Contextual Coach Conversations, Reading
Lab, Guided Learning, Roleplay, and Scene Description do not contribute
cross-session conversation history. Derived search indexes or summaries, if
later justified by scale, must remain rebuildable from their source turns and
preserve source identity and deletion behavior.

## Deterministic Policy And AI Reasoning

Use deterministic policy for:

- counts, thresholds, recency, schedules, appointments, reminder caps, quiet
  hours, eligibility, access, and safety limits;
- known product state such as current screen, completed activities, missed
  appointments, and available features;
- simple classifications that can be computed from durable fields.

Use AI reasoning for:

- ambiguous learner mood or intent;
- choosing the most helpful framing for a return moment;
- interpreting bounded conversation history from allowed source turns;
- choosing wording that fits Coach Style, learning level, and current energy;
- deciding which learning technique is most useful when several are plausible;
- adapting a proactive message to the learner's goal and recent path.

Hard boundary: AI may interpret supplied state, but it must not invent product
facts, private motives, emotional debt, or unavailable memories.

## Proactive Behavior

L2 may proactively speak inside the app. This is allowed, but it needs stronger
guardrails than ordinary UI copy.

Valid moments may include:

- the start of a new General Conversation when one trustworthy earlier thread
  supports a natural catch-up;
- return after a long absence;
- missed appointment or repeated missed appointments;
- ignored reminders;
- low internal momentum;
- high internal momentum;
- completion of a hard session;
- evidence that the learner is stuck;
- a timely next action connected to the learner's goal.

The first Home implementation is intentionally bounded. On each browser session,
each Learning Profile gets one decision: L2 stays quiet, or schedules one short
invitation after a random delay. A shown or dismissed invitation does not return
in that session. The copy is selected from level-aware, time-aware templates
written separately for Italian, German, Spanish, and French. Accepting it starts
a real General Conversation rather than a second, temporary chat stream.

In the Zone adds one more reason to write: the day after a Zone Session, L2 may
send the first line it has ready for the next one. It uses the same single daily
check-in as every other reason, and its message carries a card that opens the
session. Inside a Zone Session, L2 keeps a few lasting facts the learner
shares, such as what they study, and never adds them to the portrait.
See [In the Zone](in-the-zone.md).

This is not permission to make every surface proactive. Account-level mute
controls, longer-term frequency learning, and annoyance or fatigue signals remain
unresolved. Until those exist, proactive behavior stays short, dismissible, and
rare enough to feel like an opening rather than a demand.

## Reminder Intelligence

A reminder is not only a message. It is part of a system:

- trigger;
- eligibility;
- learner state;
- message;
- channel;
- frequency;
- destination;
- re-entry behavior;
- success, dismissal, ignored, and fatigue signals.

If the product reminds a learner and they do not return, the next reminder should
not blindly repeat the same promise. L2 may reduce reminder frequency, change
the message, ask for a schedule reset, or wait until the learner returns,
depending on Learner Momentum and policy.

The destination must immediately fulfill the reminder's promise. If the email
says "we will begin from wherever you are," the opened app should know enough to
make that true.

### Reminder And Re-entry Judgment

Reminder and re-entry behavior should be governed by value, not pressure.

Before sending or showing a cue, L2 should know:

- what useful thread it is continuing;
- why now is a better moment than later;
- what the learner can do in the first minute after opening;
- what state proves the cue worked beyond an open or click;
- when to reduce, pause, or change the cue because it is not helping.

When the learner returns, L2 should decide whether the right move is:

- **resume**: continue a meaningful unfinished thread;
- **restart small**: offer the smallest useful action after low energy or
  absence;
- **stretch**: use high momentum for a more ambitious next step;
- **reset**: acknowledge a schedule or rhythm mismatch and suggest a cleaner
  plan;
- **wait**: stay quiet until the learner takes the first step.

The tone should preserve adult agency. L2 may acknowledge a pattern plainly, but
it must not use guilt, fake urgency, streak loss, shame, or emotional debt. A
good re-entry makes the next session more valuable because previous sessions
happened; it does not simply announce that the learner has been away.

## Future Feature Contract

When adding a feature that L2 may use, define:

- what facts the feature contributes to L2 Awareness;
- whether those facts are deterministic or inferred;
- how the facts may affect Learner Momentum;
- what proactive moments the feature may create;
- which Coach Styles should change the teaching move;
- what L2 must not claim about the feature;
- what observability proves the feature helped rather than merely interrupted.

This keeps L2 Intelligence extensible without turning every feature into a
special-case prompt.

## Design Tests

Before adding L2 Intelligence behavior, ask:

- Can this be computed without an LLM?
- What exact state is L2 allowed to know?
- Is L2 reacting to learner value, or trying to manufacture engagement?
- Does this preserve adult agency?
- Is the action useful if the learner is tired, confused, or returning after
  absence?
- Does the destination satisfy the message?
- How does this behavior stop when it is no longer helpful?
