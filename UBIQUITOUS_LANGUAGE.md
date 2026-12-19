# Ubiquitous Language

> Accepted vocabulary for L2's paired-domain architecture.

## People and profiles

| Term                             | Definition                                                                                                                                                                                   | Aliases to avoid                                  |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Learner**                      | The person using L2 to develop one or more languages.                                                                                                                                        | User, account, profile                            |
| **User Identity**                | The authenticated Clerk identity used to establish who the learner is.                                                                                                                       | Learner, user profile                             |
| **Learning Profile**             | One learner's language-specific learning context and preferences.                                                                                                                            | UserProfile, profile, language workspace          |
| **Learning Profile Preparation** | The one-time backend process that prepares a completed learning profile's initial Terms, Daily Delivery, and first Learning Plan.                                                            | Welcome job, initialization, seeding flow         |
| **Active Learning Profile**      | The learning profile currently selected by the learner.                                                                                                                                      | Active language, current user profile             |
| **Learning Language**            | The language associated with a learning profile.                                                                                                                                             | Target language, L2 language, profile language    |
| **Proficiency Level**            | The learner's current self-reported ability in a learning language.                                                                                                                          | Level, proficiency, CEFR level                    |
| **Coach Style**                  | The learner-selected conversational tone and correction posture used by L2.                                                                                                                  | Persona, personality, tutor persona               |
| **Desired Language Self**        | The real-life contexts where a learner wants the Learning Language to matter, together with the personal qualities they want to express when using it.                                       | Goal, persona, learner type                       |
| **Language Archetype**           | An optional, learning-language-specific expression style the learner wants to develop. It shades direct coaching suggestions, not L2 Character or Coach Style.                               | Tutor persona, personality type                   |
| **L2 Character**                 | The stable AI character and teaching philosophy through which the product presents L2 across prompts, copy, notifications, and UI moments.                                                   | Persona, mascot, tutor personality                |
| **L2 Intelligence**              | The cross-product system of presence, awareness, judgment, momentum, and continuity that lets L2 notice state and respond appropriately.                                                     | AI persona, chatbot memory, notification logic    |
| **Learner State**                | The derived, inspectable L2 Intelligence snapshot used by product domains to adapt behavior without owning their decisions.                                                                  | Signals, engagement state, user score             |
| **Daily Mood**                   | The learner's optional, self-reported feeling and energy for one local day. It may modulate L2's expression and pressure, but it is not proficiency, momentum, or a mental-health inference. | Learner posture, motivation score, wellness score |
| **Learner Baseline**             | The separate learning-activity and appointment expectations derived from a learning profile's stated Training Rhythm and Coach Schedule.                                                     | Global target, average learner                    |
| **Learning Consistency**         | Recent learning-activity follow-through interpreted relative to the Training Rhythm portion of the Learner Baseline.                                                                         | Streak, compliance score                          |
| **Learner Momentum**             | An internal L2 Intelligence estimate of whether the learner's learning activity is moving, drifting, steady, or returning.                                                                   | Streak, score, motivation level                   |
| **Coach Schedule Fit**           | Recent Coach Appointment attendance interpreted against the recurring Coach Schedule, kept separate from general learning activity.                                                          | Attendance score, learner momentum, compliance    |
| **Training Rhythm**              | The learner's preferred intensity and cadence for learning activity.                                                                                                                         | Pace, schedule, frequency                         |
| **Exposure Channel**             | A real-life setting in which the learner encounters the learning language.                                                                                                                   | Environment, context, source                      |
| **Interest Area**                | A broad subject area used to personalize learning material.                                                                                                                                  | Domain, learning domain, category                 |
| **Interest**                     | A specific topic used to personalize readings and activities.                                                                                                                                | Content focus, precise interest, domain           |

Proficiency definitions live in `shared/learning-profile/proficiency.ts`.
Stable IDs are 0 for **A0 / Starting from zero**, then 1–6 for A1–C2. A0 is
an L2 entry label informed by CEFR Pre-A1, not an additional certified CEFR
level. An unset setup selection is distinct from zero. Plain capability
names and the standard band appear together across profile selection and
progress UI. Initial proficiency remains a learner estimate.

## Examinations

| Term | Definition | Aliases to avoid |
| --- | --- | --- |
| **Examination** | An independent, bounded assessment of language understanding and expression, with feedback after submission. | Coach Session, Practice Session, lesson |
| **Examination Report** | The saved evidence, skill scores, feedback, and applied level and progress decision from one submitted Examination. | Coach memory, Learning Activity Evidence |

## Challenges

See [Challenges](docs/product/lock-in-challenges.md).

| Term | Definition | Aliases to avoid |
| --- | --- | --- |
| **Challenge** | An outcome-shaped unit of learning: a real-life outcome, ordered steps, a number of days, daily minutes, a final test and a finale. Authored by L2's team or made with L2. | Course, mission, quest |
| **Made with L2** | A Challenge L2 wrote for the learner's own goal. A draft until they start it, then kept in their list. | Custom plan, generated course |
| **Finale** | The real-world thing a Challenge leads to, done outside L2 before the deadline. The learner marks it done. | Commitment, mission, homework |
| **Plan Agreement** | The learner's accepted terms for one attempt at a Challenge: start date, fixed end date, daily minutes and what verifies it. At most one runs per Learning Profile; it ends verified when the final test is met, when the deadline passes, or when the learner ends it. It may be extended once by three days. Changing the terms is a new proposal the learner accepts. | Lock-in, streak, enrollment, sprint |
| **Daily Block** | The running Challenge's share of today's plan: the current step's phrases, Learn part and roleplay, with estimated minutes. | Lesson, session |
| **Final Test** | The Challenge's last step: one roleplay of the whole outcome. Meeting it completes the Challenge. | Exam, Examination |
| **Light Day** | A Daily Block without its Learn part. A low mood makes one, or L2 does, with a Plan Change the learner can undo. | Skip day, rest day |
| **Plan Change** | A change L2 made to today's plan on its own, inside the terms: a swap for another activity or a Light Day. It shows in chat and on Plan with Undo until the learner starts what replaced it. | Silent edit, auto-adjustment |
| **Maintenance** | The day's plan when no Challenge is running: light practice that keeps the language warm. | Free mode, idle |

## Journeys

| Term | Definition | Aliases to avoid |
| --- | --- | --- |
| **Journey** | An optional, sustained learning path with an explicit target and saved progress for one Learning Profile. | Campaign, challenge, streak |
| **Catch-up Journey** | Retired. Replaced by the "Your Day, in Italian" Challenge. | Daily diary course, mandatory check-in |

## Vocabulary and practice

| Term                      | Definition                                                                                                                     | Aliases to avoid                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| **Term**                  | A word or phrase the learner has saved for later use and review.                                                               | Vocabulary item, word, card                           |
| **Term Catalog Entry**    | A shared, curated word or phrase that a learner may copy into their Term Library. It has no learner ownership or review state. | Global term, seed term, template term                 |
| **Everyday 1000 Journey** | An optional, paced path that introduces the shared Everyday 1000 catalog into one Learning Profile in ten-Term steps.          | Frequency deck, top-words course, vocabulary campaign |
| **Meaning**               | One translation and usage interpretation attached to a term.                                                                   | Definition, gloss, translation record                 |
| **Meaning Example**       | One learning-language sentence and its English translation demonstrating a Meaning in a specific situation.                    | Context phrase, sample sentence                       |
| **Review Outcome**        | The learner's demonstrated result for one term during review.                                                                  | Rating, answer, SRS result                            |
| **Practice Session**      | A bounded activity in which selected terms are exercised and outcomes recorded.                                                | Review session, drill, practice flow                  |
| **Practice Task**         | One learner action inside a practice session.                                                                                  | Exercise, question, challenge                         |

## Learning plan

| Term                           | Definition                                                                                                                                                                                            | Aliases to avoid                            |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **Learning Goal**              | A learner-owned real-world outcome, with its own priority, proof of success, and review point.                                                                                                        | Moonshot, mission                           |
| **Learning Plan**              | The coordinated goals, Real-world Commitments, and learning activities for one learning profile, within one agreed time budget. Dated activity selections remain delivery records in the same domain. | Mastery plan, curriculum                    |
| **Real-world Commitment**      | One dated, observable action in the learner’s life that advances one Learning Goal. Reporting what happened remains self-report rather than verified proficiency.                                     | Lesson, automatic completion                |
| **Goal Attempt**               | A learner-reported experience linked to one Learning Goal and the proof used at the time. It does not verify proficiency or complete a Learning Activity.                                             | Verified assessment, automatic progress     |
| **Learning Activity**          | One actionable item in a learning plan.                                                                                                                                                               | Mastery mission, mission, learning action   |
| **Learning Focus**             | A recurring language issue identified from evidence and worth revisiting in later activities.                                                                                                         | Learning action, recurring action, issue    |
| **Learning Focus Evidence**    | A session-specific observation supporting one learning focus. A focus becomes active only after evidence from at least two distinct sessions.                                                         | Learning action, focus item                 |
| **Activity Family**            | The learning capability an activity develops, such as retrieval or production.                                                                                                                        | Mastery family, category, mode              |
| **Activity Evidence**          | A durable outcome showing that a learning activity was attempted or completed.                                                                                                                        | Mastery evidence, progress event, result    |
| **Capability Memory**          | The durable, learning-profile-specific evidence accumulated for one Learn with L2 target across sessions.                                                                                             | Mastery, tutor memory, skill score          |
| **Coverage Estimate**          | The private, cumulative estimate of how much of one Learn with L2 target has been demonstrated across sessions. It may increase or stay unchanged, never decrease.                                    | Session completion, mastery percentage      |
| **Confidence Estimate**        | The private, revisable estimate of how reliably the learner can use the demonstrated portion of one Learn with L2 target. It may rise or fall with evidence.                                          | Learner confidence, mastery score           |
| **Session Score**              | A learner-facing 1-10 assessment of performance in one completed Learn with L2 session. It does not represent target coverage or mastery.                                                             | Coverage score, mastery score               |
| **Language Battery**           | The product's short-term readiness indicator derived from recent learning activity.                                                                                                                   | Mastery battery, energy, score              |
| **Level Readiness**            | Evidence that the learner is ready to advance beyond the current proficiency level.                                                                                                                   | Mastery, level progress, completion         |
| **Exposure Entry**             | A learner-reported encounter with audio or audiovisual material in the learning language outside L2.                                                                                                  | Side mission, immersion log, input activity |
| **Comprehension Estimate**     | The learner's coarse estimate of how much meaning they followed during an exposure entry.                                                                                                             | Comprehension score, understanding level    |
| **Exposure Attention**         | How deliberately the learner attended to an Exposure Entry: Focused, Casual, or Passive.                                                                                                              | Active listening, background listening      |
| **Subtitle Mode**              | The text support used during a Film / TV Exposure Entry: none, the Learning Language, English, or both.                                                                                               | Caption score, subtitle level               |
| **Effective Exposure Minutes** | Duration adjusted by the comprehension estimate for bounded Battery and planning credit.                                                                                                              | Input points, weighted minutes              |

## Readings

| Term                    | Definition                                                               | Aliases to avoid                                |
| ----------------------- | ------------------------------------------------------------------------ | ----------------------------------------------- |
| **Reading**             | A persisted readable artifact in the learner's learning language.        | ContentItem, digest item, piece, article        |
| **Daily Delivery**      | The scheduled allocation of personalized readings to a learning profile. | Daily digest, feed generation, digest item      |
| **Imported Reading**    | A reading created from text, images, or a PDF supplied by the learner.   | Import, uploaded content, digest item           |
| **Reading Lab Session** | A coached workflow that creates and works through a custom reading.      | Reading Lab piece, reading flow, lab artifact   |
| **Reading Progress**    | The learner's persisted position and completion state for a reading.     | Read progress, content status, reader state     |
| **Reading Selection**   | A bounded excerpt selected from a reading for lookup or discussion.      | Text selection, focus text, highlighted content |

## Coaching and learning experiences

| Term                              | Definition                                                                                                                                        | Aliases to avoid                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Coach Session**                 | The top-level bounded interaction between a learner and L2 in one learning profile.                                                               | Chat session, conversation session, thread      |
| **Partner**                       | A learner-created fictional person of one relationship type, attached to a learning language. A learner can have at most one of each type.        | L2 persona, character session                   |
| **Partner Conversation**          | The one permanent, timestamped message stream between a learner and a Partner. It is separate from bounded Coach Sessions.                        | Partner session, Partner thread                 |
| **General Conversation**          | A coach-session mode for open-ended conversation without a specialized activity.                                                                  | Chat, tutor mode, general chat                  |
| **Conversation Goal**           | A purpose attached to a General Conversation, with its own completion condition. It can be reached without closing the conversation; a Journey can supply a succession of these goals. | Chat mode, mission, session ending |
| **Conversation Focus**            | Terms or a reading deliberately attached as material for a general conversation.                                                                  | Context, attachment, selected content           |
| **Conversation Image**            | A learner-supplied image persisted with one learner message in a General Conversation and available to L2 as visual conversation material.        | File upload, photo context, image attachment    |
| **Coach Turn**                    | One learner message and L2 response recorded as an interaction unit.                                                                              | Chat turn, message pair, exchange               |
| **Product Surface**               | A bounded part of the product in which the learner is currently acting, such as Home, a Reading, a Practice Session, the Term Library, or a Term. | Screen, page context, feature context           |
| **Surface Context**               | The backend-resolved facts, transient activity state, and bounded material that L2 may use when responding on a product surface.                  | Page scrape, client context, prompt dump        |
| **Contextual Coach Conversation** | A general conversation opened from a product surface and scoped to that surface's current context.                                                | Embedded chat, page chatbot, surface thread     |
| **Production Assistance**         | Context-aware support that helps the learner begin, continue, check, or express an utterance while preserving meaningful learner production.      | Copilot, SOS, translator mode, answer generator |
| **Guided Learning Session**       | A coach-session mode that develops one learning target through adaptive evidence.                                                                 | Lesson, tutor session, guided flow              |
| **Learning Target**               | One observable language capability a guided-learning session aims to develop.                                                                     | Topic, goal, objective                          |
| **Roleplay Session**              | A coach-session mode in which the learner participates in a simulated situation.                                                                  | Scenario, simulation, roleplay flow             |
| **Roleplay Scenario**             | The setting, roles, stakes, objectives, and scene structure for a roleplay session.                                                               | Situation, prompt, simulation                   |
| **Roleplay Review**               | The evidence-based assessment produced after a roleplay session.                                                                                  | Score, feedback, summary                        |
| **Scene Description Session**     | A coach-session mode in which the learner describes one generated visual with L2's support.                                                       | Image mode, picture exercise, visual chat       |
| **Generated Scene**               | The persisted image and generation plan owned by a scene-description session.                                                                     | AI image, picture prompt, scene card            |
| **Scene Lesson**                  | The structures and words prepared once for a Generated Scene and opened from its composer.                                                        | Hints, glossary, cheat sheet                    |
| **Language Point**                | One reusable piece of language practised in a session, shown in **What you practised** as needing another go, used with help, or used alone. Scene tracks them live; Learn with L2 reads them from its requirement assessments; the Roleplay Review names them. | Mistake, error, skill                           |
| **Practice Help**                 | Private help above the writer in Scene, Learn with L2 and Roleplay: the hint ladder, Why?, and the mode's own look-back (Photo, Brief, Pattern). It never sends a message. | Copilot, SOS, cheat                             |
| **Scene Description Review**      | The evidence-based assessment produced after a completed Scene Description Session.                                                               | Picture score, scene summary, image feedback    |
| **Speaking Session**              | A timestamped, full-duplex coach-session mode in which the learner and L2 speak and may interrupt each other.                                     | Voice chat, call, audio chat                    |
| **In the Zone**                   | The practice where the learner has a short text conversation with L2 at their level and energy, replying with a tap, a missing word, or their own words. | Quick practice, night mode, story mode          |
| **Zone Session**                  | One sitting of In the Zone: prepared ahead, opened from Home or by L2, and ended by the learner, by a rest, or by going quiet. It is not a Coach Session. | Zone chat, Coach Session                        |
| **Zone Exchange**                 | One line from L2 in a Zone Session with three replies the learner could send, each with L2's reaction to it. Most are written ahead by a model. | Card, exercise, step, beat                      |
| **Zone Energy**                   | How much the learner can give right now, inferred from the hour and their answers. It decides what they are asked to do. The learner never sees it. | Difficulty, level, mood                         |

## Coach access and time

| Term                    | Definition                                                                                         | Aliases to avoid                    |
| ----------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **Access Plan**         | A versioned commercial or operational definition that selects coach access and AI model policy.    | Subscription, tier, policy          |
| **Coach Entitlement**   | The effective coach-access configuration resolved for a learner.                                   | Access, plan, permissions           |
| **Access Grant**        | A time-bounded or manual override to a learner's normal entitlement.                               | Exception, permission, admin access |
| **Coach Policy**        | The versioned rules and limits used to derive coach capabilities.                                  | Settings, plan, configuration       |
| **Coach Schedule**      | The learner's recurring chosen times for full coach availability.                                  | Availability, coach hours, calendar |
| **Coach Appointment**   | One materialized occurrence of the coach schedule.                                                 | Occurrence, slot, session, window   |
| **Availability Window** | The time interval during which an appointment makes full coach capability available.               | Appointment, occurrence, schedule   |
| **Coach Capability**    | One coach operation that may be allowed or denied at a particular moment.                          | Permission, feature, action         |
| **Capability Decision** | The current allow/deny result for one coach capability and its relevant timing.                    | Access check, availability, claim   |
| **Access Claim**        | A short-lived reservation authorizing a specific coach operation.                                  | Lease, lock, permission             |
| **Usage Budget**        | A period-bounded allowance for limited coach use.                                                  | Limit, quota, allowance             |
| **AI Workload**         | A stable product task that requires model inference, independent of its current provider or model. | Model alias, AI feature             |
| **AI Model Policy**     | A versioned mapping from AI workloads to model routes selected by an access plan.                  | Model config, AI settings           |
| **Model Route**         | The provider, model, and reasoning effort used for one AI workload.                                | Model name, endpoint                |

## Relationships

- A **Learner** has one **User Identity** and one or more **Learning Profiles**.
- A **Learning Profile** belongs to exactly one **Learner** and exactly one
  **Learning Language**.
- One **Learning Profile** is the learner's **Active Learning Profile** at a
  time.
- A completed **Learning Profile** has one **Desired Language Self** and may have
  zero or more **Interest Areas**, **Interests**, and **Exposure Channels**.
- **Learner State** derives **Learner Baseline**, **Language Battery**,
  **Learning Consistency**, **Learner Momentum**, and **Coach Schedule Fit**
  from domain-owned facts; consuming domains still own the decision to speak,
  wait, simplify, or reset.
- One **Learning Profile** may report one **Daily Mood** per local day. A neutral
  report preserves L2's standard behavior; non-neutral reports expire with that
  local day and never change the learner's **Proficiency Level**.
- **Learning Profile Preparation** runs after setup completes and persists
  initial **Terms**, then **Daily Delivery**, then the first **Learning Plan**.
- A **Term**, **Reading**, **Practice Session**, **Learning Plan**, and **Coach
  Session** belong to exactly one **Learning Profile**.
- A **Term** has one or more **Meanings**; a **Meaning** may have up to three
  **Meaning Examples**.
- A **Learning Plan** coordinates multiple **Learning Goals** through one shared
  weekly time budget. A proposed balance becomes active through a **Plan Agreement**.
  Waiting goals have no current commitments and retain a reason and review point.
- A **Real-world Commitment** gives an active Learning Goal one concrete title
  and date. That title is the action and remains identical across the plan,
  Today, reminders, and check-ins. Passing its date creates a check-in moment,
  not proof that the learner failed.
- A **Learning Activity** can support several goals while consuming time once.
  A dated app activity may be completed by a practice, reading, capture,
  guided-learning, or roleplay outcome. A **Goal Attempt** remains separate
  self-report and never grants completion or evidence to unrelated goals.
- A **Learning Focus** belongs to one **Learning Profile** and may influence
  later learning-activity selection; it is supported by **Learning Focus
  Evidence** from distinct sessions and is not itself an activity.
- An **Exposure Entry** belongs to one **Learning Profile** and produces
  **Effective Exposure Minutes** from its duration and **Comprehension
  Estimate**. **Exposure Attention** and **Subtitle Mode** preserve how the
  encounter happened without changing that calculation; the entry can influence
  the **Language Battery** and later plan selection but does not establish
  **Level Readiness**.
- A **Coach Session** has exactly one mode: **General Conversation**, **Reading
  Lab Session**, **Guided Learning Session**, **Roleplay Session**, or **Scene
  Description Session**, or **Speaking Session**.
- A **Guided Learning Session** develops exactly one **Learning Target** and
  emits **Activity Evidence** through the learning-plan interface; it does not
  own a learning activity.
- A **Roleplay Session** owns one generated **Roleplay Scenario** and may
  produce one **Roleplay Review** plus **Activity Evidence** through the
  learning-plan interface.
- A **Scene Description Session** owns exactly one **Generated Scene**, uses the
  Coach Session's shared conversation stream for learner and L2 turns, and may
  produce one **Scene Description Review** plus **Activity Evidence** through
  the learning-plan interface.
- A **Zone Session** belongs to one learning profile, never reads or writes a
  **Coach Session**, and produces one **Activity Evidence** entry that counts
  towards the **Language Battery** but never completes a planned activity.
- A learning profile has at most one unopened **Zone Session**.
- A **Speaking Session** owns its live-audio lifecycle, usage ledger, and
  timestamped transcript, and may produce **Activity Evidence** through the
  learning-plan interface after sufficient learner production.
- A **Conversation Focus** belongs to a **General Conversation** and refers to
  terms or one reading owned by the same learning profile.
- A **General Conversation** may begin in the primary coach workspace or as a
  **Contextual Coach Conversation** on a **Product Surface**.
- An ordinary **General Conversation** may receive a bounded read-time projection
  of learner-authored source Coach Turns from recent ordinary General
  Conversations in the same Learning Profile. Other Coach Session modes,
  Conversation Focus, and Product Surfaces do not contribute cross-session
  conversation history.
- A **Product Surface** contributes a typed reference; its owning backend domain
  resolves the **Surface Context** when L2 needs to respond.
- **Production Assistance** may use the current conversation or learning target
  to scaffold an utterance, but it does not complete a Coach Turn by itself.
- A **Coach Schedule** materializes zero or more **Coach Appointments**.
- A **Coach Appointment** opens one **Availability Window**; it is not a
  **Coach Session** and does not itself authorize a capability.
- A **Coach Entitlement**, active **Access Grants**, current **Coach Policy**,
  **Coach Appointment**, and **Usage Budget** determine a **Capability Decision**.
- An allowed **Capability Decision** may produce an **Access Claim** for one
  coach operation.
- An **Access Plan** selects one **AI Model Policy**. The policy resolves each
  **AI Workload** to a **Model Route**; learner and administrator roles do not
  select models.

## Example dialogue

> **Developer:** "When a **Learner** switches Italian to Spanish, are they
> changing the **Learning Language** on the same **Learning Profile**?"

> **Domain expert:** "No. They select a different **Learning Profile**. Terms,
> readings, learning plans, and coach sessions remain owned by their original
> profile."

> **Developer:** "If the Spanish profile starts a roleplay during a scheduled
> time, is the **Coach Appointment** also the **Roleplay Session**?"

> **Domain expert:** "No. The appointment creates an **Availability Window**.
> The **Capability Decision** may then allow a new **Roleplay Session** inside a
> **Coach Session**."

> **Developer:** "And finishing that roleplay can complete a **Learning
> Activity**?"

> **Domain expert:** "Yes. The roleplay produces **Activity Evidence**; the
> **Learning Plan** owns the activity transition."

## Compatibility decisions

- `Learner` and `LearningProfile` projections replace the ambiguous
  `UserProfile` type. Stored `users` and `learningProfiles` documents remain
  separate persistence records.
- Domain and registered interface code uses `learningLanguage`,
  `proficiencyLevel`, `interestAreas`, and `coachStyle`. The stored learning
  profile fields `language`, `proficiency`, `domains`, and `persona` are mapped
  at projection and repository boundaries.
- **Interest** and **Interest Area** remain distinct personalization inputs.
  The word “domain” is reserved for architectural ownership outside storage
  adapters and historical analytics keys.
- **Learning Goal** names learner intent. **Learning Activity** names an
  actionable plan item. Historical mastery table and analytics identifiers are
  persistence and observability contracts only.
- `digestItems` stores scheduled and imported **Readings**. **Daily Delivery**
  describes scheduling, not the entity; table and analytics identifiers remain
  adapter contracts.
- A **Reading Lab Session** owns its request, generation lifecycle, coached
  interaction, and resulting readable text. It is not a library **Reading**:
  promoting Lab output into the reading library would be an explicit operation.
  The legacy `readingLabPieces` table name remains isolated at persistence.
- A **Coach Session** is the top-level identity and a **General Conversation**
  is its general-mode child. The child remains persisted in `chatSessions` and
  linked through `generalConversationId`. `legacyChatSessionId` is retained
  only in the schema and migration module until production completes the same
  verified backfill already run in development.
- `availability`, `appointment occurrence`, and `coach session` are sometimes
  used as if interchangeable. They are respectively a time interval, a
  scheduled event, and an interaction.
- **Level Readiness** is reserved for advancement evidence; learning-plan code
  uses the more specific plan, activity, evidence, and battery terms. Historical
  `mastery_*` analytics keys remain stable in the observability adapter.
