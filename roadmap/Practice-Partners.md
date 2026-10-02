# 📄 PRD: Practice Partners

> Design update, 24 September 2026: Buddy, Romantic, and Colleague are explicit choices in a progressive meeting flow. After type selection, one live L2-face Partner preview stays centered above every step. Learners choose female or male, a name from eight suggestions or an expandable custom field, type-specific traits and meeting context, one overall color, optional advanced colors for the outer ring, middle ring, and inner circle, and a visual detail. Trait choices have icons; there is no flirtation-intensity step. Advanced colors use compact swatch rows and keep a smaller preview visible during scrolling. All type cards begin happy with staggered eye motion; the large preview follows the pointer and reacts to actions. Gender changes its expression and default palette. Suggested details reflect type, Learning Language, and gender while the full set stays available. City, interests, and backstory belong to a later backend pass. Older Buddy-only and editable life-hook instructions below are historical where they conflict with this direction.

## 📝 Overview

Practice Partners are fictional people who live in the learner’s target language. Each has one forever **Partner Thread** — a WhatsApp-like chat with continuous memory and a life that continues when the learner is offline.

**The product secret:** adults don’t fail languages from lack of content; they fail from lack of social contact. Curriculum apps sell lessons. L2 sells someone to text. Partners are the proof of that secret — not a side mode and not a character roster.

Partners exist for **chat**, not for lessons. They are never tutors in costume. L2 remains the coach. Help in-thread stays with the enriched composer (and L2 elsewhere).

**Ovation bar:** a learner opens L2 because someone interesting might have texted — and what they find is so specific to their life and the hour that it could not be a generic chatbot skin.

## 🎯 Objectives & Success Metrics

- **Objective 1:** Make social contact in the target language feel inevitable inside L2 — one living thread before a cast.
- **Objective 2:** Over-invest in time-aware memory and async life until the thread feels like a person with a calendar, not a model with a persona prompt.
- **Objective 3:** Grow the circle only when life or the relationship earns it — never via cooldown timers or unlock theater.

**Success metrics (directional):**
- Learners who meet their first partner: ≥3 distinct learner-sent message days in the first 14 days (return without streak guilt).
- Partner-initiated messages do not raise mute/block/report above coach-chat baselines.
- Qualitative: “someone I text,” not “another bot lesson”; open L2 to check a thread, not to clear a queue.
- Second partner creation correlates with real thread depth or a clear register need — not with calendar eligibility alone.

## 🗣️ Ubiquitous language

| Term | Meaning |
|------|---------|
| **Practice Partner** | A fictional person in the target language. |
| **Partner Thread** | The single forever SMS/WhatsApp-like chat with that partner. |
| **Life hook** | One-line binding to the learner’s world (“into climbing,” “avvocato in Milano”). |
| **Circle** | The learner’s set of partners — grows slowly, by need and weight, not by loot. |

## ✨ The magical detail (over-invest here)

Time-aware asynchronous life is the jewel. Go deep before adding surface:

- Unfinished plans (“you never said about Saturday”).
- Morning vs night tone and timing.
- Quiet hours in the learner’s timezone.
- Memory of the one thing they cared about last week.
- Soft cool-off after ghosting; soft reopen later — human scale, no “I miss you” retention scripts.
- Occasional partner-initiated texts, capped and respectful.

If this layer is thin, no amount of cast or cosmetics will clap. If this layer is thick, one Buddy is enough to prove the feature.

## 🛠️ Functional Requirements

### Ship sequence (constraint is the craft)

- [ ] **First ship: one partner — Buddy.** Meet *one* person who feels right for this learner’s life in the language. Not a five-type picker. Not “choose your starter.”
- [ ] **Second lane (later):** add Peer, Older Local, or Professional when the learner’s goal clearly needs a new register (work, local life, shared scene) *or* the first thread has real weight.
- [ ] **Romantic: later, tasteful, opt-in.** Flirting romantic peer for dating-register practice — never the retention engine, never the first partner, never a surprise flirt from other types.

Full cast (eventual, not day-one UI):

| Type | Role |
|------|------|
| **Buddy** | Warm same-generation friend; plans, slang, low-stakes life. **Ships first.** |
| **Peer** | Shared scene (hobby / study / subculture from the life hook). |
| **Older Local** | Rooted adult in the culture; idioms, patience, local texture. |
| **Professional** | Workplace register tied to field or aspiration. |
| **Romantic** | Flirting romantic peer; adult; explicit choice only. **Ships after Buddy proves return.** |

At most one partner per type. Circle stays small on purpose.

### Partner Thread

- [ ] One continuous thread per partner (no scene menu as default entry).
- ** Persistent memory of plans, nicknames, inside jokes, prior beats — via context and prompting only. No XP, levels, or relationship meters. Growth is what they remember and how they talk over time.
- [ ] Time awareness + async life as specified in “magical detail.”
- [ ] Text only. **No** partner voice calls or partner-initiated speak sessions.
- [ ] Partners never teach mid-thread. Composer / L2 handle learning help.

### Meeting the first partner (Buddy)

- [ ] **Not in onboarding.** Discovery when the product judges the learner is actually here (see growth rules) — home signal + entry under the composer.
- [ ] Create is **not** a blank character workshop. System proposes: classic given name for the target language, city/region, life hook from profile, and **one authored look** from a tiny Buddy set.
- [ ] Learner confirms or edits the life hook in one line; may pick among a few authored looks (not a cosmetics dresser).
- [ ] First beat in-thread is a natural human opener — not a tutorial.

### How the circle grows (replace calendar unlock)

**Kill:** day-30 CRM gates, 30-day cooldowns, unlock slots as the primary metaphor.

**Use instead — life-based growth:**

- [ ] **First Buddy** becomes available when the learner has shown they use L2 as a habit, not a curiosity — e.g. several active days and a stable profile signal (language + goal). Exact thresholds stay simple and low; the *feeling* is “you’re settled enough to meet someone,” not “your trial timer ended.”
- [ ] **Next partner** becomes available when **either**:
  1. the current thread has real weight (sustained back-and-forth over time — depth, not a counter the learner sees), **or**
  2. the learner’s goal / plan clearly needs a new register (e.g. work → Professional; dating goal → Romantic opt-in; local life → Older Local).
- [ ] Home + composer entry light up when a new person can enter the circle. No expiry pressure; eligibility waits.
- [ ] Max one new introduction pending at a time. Circle growth should feel like life, not inventory.

### Looks (authored, not dress-up)

- [ ] Small set of **authored faces** per type (distinct silhouettes; Romantic later gets a slightly sexier eye treatment in its authored set).
- [ ] Learner picks a look + maybe a color way — **not** hats/mustache inventories as a system.
- [ ] User avatar can share the same art language so the thread feels two-sided — still authored, not a wardrobe game.

### Explicit non-goals

- Partners as education surface or residue pipeline into readings / practice / speak.
- Unlock theater, gacha, loot, girlfriend-as-retention.
- Needy escalation and streak-shame copy from partners.
- Infinite Character.AI-style spawn.
- Cosmetics dresser / deep customization.
- Partner voice notes, calls, photo-of-my-day in v1 (parked).
- Five-type roster UI on first ship.

## 🎨 UI/UX Requirements

- **First-run surface:** home signal + composer-adjacent entry when Buddy can be met — framed as meeting someone, not unlocking a feature.
- **Create:** short propose → confirm hook → pick authored look. Minutes, not a creator suite.
- **Partner Thread:** WhatsApp/SMS forever chat, visually distinct from L2 coach chat.
- **Later:** circle strip / 5th-box evolution only once more than one partner exists.
- **Tone:** adult, calm, socially real. Matches PRODUCT.md anti-references (no childish mascot theater, no manipulative urgency).

## 🧠 Logic & Edge Cases

**First Buddy**
1. Habit + profile readiness → eligibility.
2. Propose name, place, life hook, authored looks.
3. Confirm → persist → open thread with a natural first beat.

**Circle growth**
1. Weight signal on existing thread(s) **or** goal/register need → next type candidates (never types already owned).
2. Romantic only if learner opts into that type when offered.
3. Soft-archive on “remove”: stop initiations; keep history unless hard-delete is added later.

**Edge cases**
- Quiet hours: no partner-initiated pushes; replies to learner still ok.
- Ghosting: cool off → soft reopen; no guilt stack.
- Empty profile: honest generic hook + stronger edit prompt.
- Language binding: partner speaks the learning language they were created for.
- Offline: real send failure; never fake delivery.

## 🔗 Dependencies

- Clerk / profile (language, goals, interests, activity).
- Convex: partners, threads, messages, eligibility/weight signals.
- Existing chat + enriched composer (coach chat stays separate).
- LLM persona + long-horizon memory/context assembly (**primary craft investment**).
- Authored mascot set (small).
- Home + composer shell for “someone to meet” entry.

## 🛤️ Implementation Plan (Phases)

### Phase 1: Ovation MVP (one Buddy, magical thread)
- [ ] Data model: partner, Buddy-only create path, life hook, authored look, thread, messages.
- [ ] Habit/readiness eligibility for first Buddy (no CRM-day theater).
- [ ] Home + composer “meet someone” entry.
- [ ] Propose/confirm create sheet.
- [ ] Partner Thread with deep time-aware memory and bounded async initiation.
- [ ] Beachhead language name bank + Buddy persona + authored looks.
- [ ] Enriched composer in-thread; partner never teaches.

### Phase 2: Circle grows
- [ ] Life-based / goal-based introduction of Peer, Older Local, Professional.
- [ ] Circle UI once N>1.
- [ ] Stronger hook proposals from richer profile/plan signals.

### Phase 3: Romantic (opt-in)
- [ ] Romantic type, authored look set, dating-register posture.
- [ ] Only offered when goal/weight justifies; never as first partner; never as retention lever.

### Parked
- Voice notes, calls, photo beats, deep cosmetics, onboarding intro, residue into other learning surfaces.

## ✅ Product decisions (locked — elevation pass)

| Decision | Call |
|----------|------|
| Secret / positioning | Sell contact (“someone to text”); partners prove it; L2 remains coach |
| First ship | **One Buddy thread**, not a five-type roster |
| Magical detail | Time-aware async life + memory — over-invest here |
| Growth | Life / relationship weight / register need — **not** calendar unlock slots |
| Romance | Later, opt-in, tasteful; not first; not retention |
| Looks | Authored faces (+ light color); **no** cosmetics dresser |
| Education | Chat only; composer/L2 for help; no residue pipeline |
| Growth meters | None — prompting and memory only |
| Voice | No partner calls / speak initiation |
| Discovery | Not onboarding; home + composer when ready to meet someone |

## 📌 Anti-patterns (will lose the room)

- Five starters and a wardrobe on day one.
- Day-30 / every-30-days unlock CRM.
- Romance as the engagement engine.
- Thin time awareness with rich customization.
- Partners that correct grammar mid-flirt or mid-plan.
- Building the cast before one forever thread earns return visits.

---

*Elevation pass after Jobs / Sutherland / Cagan / Thiel / Systrom-style critique. Code wins on shipped behavior; update this PRD when product calls change.*
