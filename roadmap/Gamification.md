# L2 Daily Digest Gamification PRD

## 0. Product intent

L2’s Daily Digest is a Graded Realism pipeline that generates authentic, varied “real-world artifacts” (WhatsApp chats, work emails, news snippets, etc.) matched to the user’s current Proficiency Level and personal preferences.

This PRD defines a gamification layer that keeps the app feeling like a **dashboard for serious learners** rather than an arcade. The system avoids currencies and high-friction chores, rewards closure and skill growth, and respects the existing mechanics that prevent content debt.

## 1. Problem

Language enthusiasts and polyglots want momentum and measurable improvement without the fatigue, guilt, and compulsive loops of streak/XPs.

Constraints from the existing product:

* The digest **accumulates** content items; items are not auto-deleted.
* The system already prevents overload:

  * maxDailyItems = 10
  * maxUnreadBeforeBlock = 5 (generation blocked)
  * Stale content = unread items older than 1 day, triggers “Generate fresh content” prompt

The gamification layer must:

* Increase daily/weekly completion and depth of engagement.
* Increase perceived progress and mastery.
* Preserve calm, adult energy. No streak-shame. No grind.
* Work with accumulating inbox and backlog blocking.

## 2. Target user

Primary: language enthusiasts and polyglots who enjoy realism, stats, and deliberate practice.

User mindset: “treat me like an athlete/pilot.” They want a cockpit view, training load control, and controlled progression into harder terrain.

## 3. Success metrics

North-star: **Meaningful daily engagement without fatigue**.

Quantitative:

* D1, D7, D30 retention
* % of days with at least 1 item completed
* Daily “Inbox Zero” rate (inbox = 0 unread)
* Median unread backlog over time
* Weekly items completed
* Weekly “Thread” completion rate
* “Boss Fight” attempt rate and completion rate
* % users increasing Realism/Grime tier over 14/30 days
* Average time per item (guardrail for fatigue)

Qualitative:

* Users report feeling “in control” and “progressing toward real-world competence.”
* Users do not report guilt, pressure, or treadmill feeling.

Guardrails:

* Backlog size should not increase as a side effect.
* Session times should not inflate from compulsive mechanics.

## 4. Design principles

* **Dashboard, not arcade**: progress is a cockpit instrument, not fireworks.
* **Closure > Currency**: one clean payoff at completion beats constant micro-rewards.
* **Gentle persistence**: momentum decays smoothly, never “breaks.”
* **Skill realism as the prize**: leveling up unlocks authentic complexity.
* **Agency as motivation**: choices unlocks matter more than points.

## 5. Proposed gamification ecosystem (4 parts)

### 5.1 Momentum Ring (anti-streak)

**Goal:** encourage consistent practice without shame.

**Visual:** a viscous ring around profile or the “Generate” button.

**Mechanic:**

* Clearing the day’s digest workload increases Momentum to 100%.
* Momentum decays smoothly over 48–72 hours.
* Momentum never “breaks.” It cools.

**What counts as “clearing”:**

* “Digest cleared” occurs when unread count for the most recent generated day reaches 0.
* If user completes mixed-day items, we still compute “today cleared” by checking items generated today.

**Behavior with accumulating inbox:**

* Momentum should reward *current-day closure* rather than punishing old backlog.
* If user has old backlog, they can still earn full Momentum by clearing today’s slice.

**Banked Slack (earned rest) adjustment:**
Previous version assumed deletion; we adapt to accumulation.

* While Momentum > 50% (High Momentum state), the system becomes more forgiving:

  * Stale prompt threshold extends from 1 day to 2 days **for items generated in the last 48 hours**.
  * The UI copy shifts from “stale” to “cooling” (tone: neutral).

**Why:** users who have been consistent get breathing room, without letting backlog explode.

**Edge cases:**

* If maxUnreadBeforeBlock is hit (≥5 unread), generation remains blocked regardless of Momentum. Momentum is not a bypass.
* Momentum can still be maintained by completing items even when generation is blocked.

### 5.2 Proficiency Radar (dashboard progress visualization)

**Goal:** make progress visible and self-directed.

**Visual:** radar chart on profile showing “competence terrain.”

**Axes:** derived from onboarding selections:

* Missions (Social Ninja, Professional, Explorer, Intellectual, Resident)
* Optionally Domains (food_dining, tech_software, bureaucracy, etc.) as a secondary view.

**Mechanic:**

* Each ContentItem has a primary Mission axis and a primary Domain tag.
* Completing a ContentItem nudges the relevant axis outward (small).
* Completing a full digest day applies a small “closure multiplier” across all axes present that day.

**Gamification:**

* Users develop a “shape.”
* The system highlights “spiky vs round” profiles and suggests targeted feed tuning.

**UX note:**

* Keep it readable. Default shows Missions; Domains accessible via toggle.

### 5.3 Threads (asynchronous story arcs)

**Goal:** add narrative glue and anticipation without calendar pressure.

**Concept:** a Thread is a chain of 3–5 related artifacts that unfolds across days.

**Insertion:**

* At most 1 Thread item per day.
* Appears in a random slot in the digest.

**Reveal mechanic:**

* Thread identity is subtle until opened (small “thread” icon appears once the user opens it).

**Cliffhanger:**

* If user completes the thread item, they get a lightweight teaser: “A reply is likely tomorrow.”

**Agency:**

* When a new Thread is available, the user can opt in: “A workplace dispute scenario is available. Add to digest? Yes/No.”
* If they say No, the system waits and offers another thread later.

**Inbox accumulation handling:**

* Thread continuation should prefer the next day, but can fall back to “next generated digest day.”
* If user is blocked by unread count, the thread pauses. A banner can say “Thread paused until you clear 1–2 items.”

### 5.4 Noise Threshold (Realism as the level-up system)

**Goal:** make progression feel meaningful by evolving the world’s messiness.

**Metric:** a hidden Realism Bar filled by consistent completion and breadth of practice.

**Event:** when bar fills → “New Complexity Unlocked.”

**Unlock tiers (examples):**

1. Typos & self-corrections in chats (`*word`)
2. Fillers and hesitation (“boh”, “eh”, “tipo”) tied to grime matrix
3. Slang and contractions
4. Multi-speaker overlap and imperfect punctuation
5. Visual noise artifacts (receipts, handwritten note photos) where supported by medium
6. Audio ambience for voice notes

**Safety valve:**

* Users can temporarily reduce “noise” with a “Clean Mode” toggle per item (does not reduce their underlying level).

**Why it works:** leveling up changes the texture of the world, matching the lived experience of moving from classroom to street.

## 6. UX considerations and key flows

### 6.1 Feed / Inbox UX

Your feed is an inbox, and inboxes want clarity.

Required states:

* “Today’s slice” grouping: items generated today should be clearly separated from older items.
* Backlog awareness without shame: “Older items” section collapses by default.
* “Clear today” CTA: a subtle prompt that focuses users on today’s slice first.

Rationale: rewards closure without forcing perfectionism about backlog.

### 6.2 Generation UX under backlog block

When unread ≥5:

* Replace “Generate” with a calm unblock UI:

  * “Generation paused. Clear 1–2 items to unlock new content.”
  * Provide a one-tap filter: “Show easiest items” (sort by shortest / lower grime).

### 6.3 Completion moment

When today’s slice hits 0 unread:

* One completion stamp (minimal).
* A compact recap card:

  * “Stealables learned: 3”
  * “Recurring mistake improved: X” (optional)
  * “Domains trained: Social + Professional”
* Momentum ring fills.

### 6.4 Radar access

* Profile contains radar, with a toggle to switch Mission vs Domain view.
* A small weekly summary shows the shape change.

### 6.5 Thread discovery

* If a thread is active, show a tiny “Thread” indicator in the feed header.
* No spam notifications. Only 1 teaser per day max.

### 6.6 Clean Mode toggle

Per ContentItem, a “Simplify” control that:

* Removes some noise (typos, heavy slang) while keeping meaning.
* Provides an “Original” toggle back.

## 7. Content tagging requirements

To power radar, threads, and realism bar:

* Each ContentItem must store:

  * createdAt (day bucket)
  * Mission tag
  * Domain tag
  * Medium
  * Grime level used
  * ThreadId (optional)
  * Status: unread/in_progress/complete

## 8. Algorithms (product-facing definitions)

### 8.1 Momentum calculation (product spec)

* Momentum is a scalar 0–100.
* On “today cleared” event → set to 100.
* Decay curve: exponential or linear over 72h (choose based on feel; linear is easier to explain).
* High Momentum state: >50.

### 8.2 “Today cleared” condition

* Identify items with createdAt in local day bucket.
* Today cleared when count(status != complete) for today’s items == 0.
* If user generated fewer than maxDailyItems due to backlog constraints, today cleared still applies to what was generated.

### 8.3 Realism bar fill

* Base fill for each completed item.
* Bonus fill for “breadth” (unique Missions/Domains covered in last 7 days).
* Soft cap to prevent grinding one easy medium to level up too fast.

## 9. MVP scope

Ship in two phases.

### Phase 1 (MVP)

* Momentum Ring
* “Today’s slice” grouping in feed
* Completion stamp + recap card
* Backlog-block UX (“paused, clear 1–2 items”)

### Phase 2

* Proficiency Radar
* Threads (basic)
* Noise Threshold unlocks + Clean Mode

## 10. Open questions (resolved by product defaults)

* Should Momentum require full day completion or partial? Default: full completion of today’s slice.
* Should backlog contribute negative effects? Default: no punishment; only generation block already exists.
* Should Radar be Missions only or include Domains? Default: Missions primary, Domains secondary toggle.

## 11. Experimentation plan

* A/B Momentum decay window: 48h vs 72h.
* A/B completion recap card content: “stealables + mistakes” vs “domains + momentum.”
* Radar visibility: profile-only vs small feed header preview.
* Threads opt-in vs automatic insertion.

## 12. Copy tone guidelines

* No guilt language (“stale”, “failed”, “broke streak”).
* Use neutral, mechanical metaphors: “engine cooling”, “generation paused”, “warm back up”.
* Completion copy: calm pride, minimal.

## 13. Non-goals

* No leaderboards.
* No spammy notifications.
* No currency economies.
* No streak punishment.

## 14. Appendix: terminology alignment

* Proficiency Level controls complexity.
* Persona controls voice and register.
* Mission and Domain power personalization and radar axes.
* Graded Realism and Grime Level map to Noise Threshold unlocks.
* Content Status powers completion and momentum.
