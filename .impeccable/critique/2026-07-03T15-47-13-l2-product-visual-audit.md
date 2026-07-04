# L2 Product Visual Audit

## Context

Product register. No PRODUCT.md or DESIGN.md was present, so this audit uses the live app screenshots, source inspection, and the stated vision: L2 is a serious but engaging AI-centered language coach for adult learners with personalized goals.

Browser automation could not reach authenticated screens because Clerk required a new-device email code. Evidence came from provided screenshots and source inspection.

## Design Health Score

Total: 25/40. Promising foundation, strategically under-centered.

| # | Heuristic | Score | Key Issue |
|---|---:|---:|---|
| 1 | Visibility of system status | 3 | Chat turn counter and feed progress exist, but no global learning status. |
| 2 | Match with real world | 2 | Users think in goals and situations, but UI exposes Library, Chat, Digest, Practice. |
| 3 | User control and freedom | 3 | Good settings and modes, but content generation feedback is limited. |
| 4 | Consistency and standards | 2 | Route identities, radii, colors, and icon systems diverge. |
| 5 | Error prevention | 2 | Generation/read limits exist, but not enough preview or adjustment controls. |
| 6 | Recognition rather than recall | 2 | Practice modes require knowing SRS concepts, not situations. |
| 7 | Flexibility and efficiency | 3 | Search/sort/filter, chat, TTS, and reader controls are useful. |
| 8 | Aesthetic and minimalist design | 3 | Clean surfaces, but hierarchy is too flat around core actions. |
| 9 | Error recovery | 2 | Toasts exist, but failed AI/content flows lack guided recovery. |
| 10 | Help and documentation | 3 | Onboarding captures intent, but product does not explain how it uses it. |

## Anti-Patterns Verdict

It does not look like generic AI SaaS slop. The app is restrained, clean, and has real product depth. The bigger problem is not decoration. The interface is too neutral about what matters.

The app currently feels like a language toolkit: Library, Chat, Daily Digest, Practice. The vision wants a coach: goal, diagnosis, assignment, feedback, memory.

The deterministic impeccable scan could not complete because `npx` attempted to install the package and hung. No overlay was injected.

## What Works

- The feed/reader is the strongest product primitive. Reading modes, TTS, translation, bookmarking, progress, and contextual saving are valuable for serious learners.
- Chat has a calm conversational surface and useful message actions.
- The app avoids childish streak-first gamification and already collects high-signal onboarding data.
- The visual foundation is quiet enough to support an adult learning product.

## Priority Issues

### P0: The app has no coach spine

The primary IA says Library, Chat, Daily Digest. Practice is hidden as a small button. This contradicts the AI-coach vision.

Fix: make home a Coach screen: Today’s Mission, why this was chosen, one reading artifact, one speaking task, one review set, and a direct L2 coach prompt. Library becomes Memory or Phrase Bank.

### P1: Practice is structurally under-prioritized and tonally off

Practice is core learning behavior, but its entry is tiny on home. The practice page itself feels more like a mode carousel than an adult coaching session.

Fix: expose Practice in the dock or Coach home. Replace Smart/Newest/Hardest/Random as the main frame with situation-based practice: landlord call, work disagreement, dating reply, appointment booking, café complaint. Keep SRS under the hood.

### P1: Personalization is collected but not visibly spent

Onboarding asks for domains, missions, persona, and proficiency, but the UI rarely says “because you chose work and residency, today we are training this.”

Fix: create visible personalization receipts: “Chosen for your work-office + B1 profile,” “Using 4 phrases from yesterday,” “This helps with your Resident mission.”

### P1: Content strategy is too generic as “Daily Digest”

Daily Digest sounds like a feed, not a learning assignment. Adult learners need artifacts from real situations, not just generated stories.

Fix: evolve feed into “Assignments” or “Input.” Content types should be explicit: WhatsApp thread, bureaucratic email, doctor intake, work chat, news brief, dating-app reply, apartment listing, menu dispute.

### P2: Visual identity shifts across routes

Home is a sparse term list, chat is custom glass/chat chrome, feed uses digest tabs, practice uses a playful carousel. The user does not feel one coherent coach.

Fix: unify around a few app-level primitives: Coach header, mission card, artifact card, phrase card, practice card. Normalize radius, icon language, and action hierarchy.

### P2: Reader chrome competes with reading

The reader has excellent tools, but progress, mode switches, TTS, translation, navigation, bookmark, and panels compete with the text.

Fix: make text the primary visual object. Collapse secondary tools into a bottom reader bar or inline sentence actions. Show article metadata and difficulty rationale before the text, not as scattered controls.

## Big Product Moves

1. Coach Home: one daily plan, not a term database.
2. Goal Tracks: bureaucracy, dating/social, work, travel, news/media, residency.
3. Coach Memory: durable weaknesses, recent wins, target situations, next best action.
4. Read -> Save -> Speak -> Review: every content item should generate a follow-up roleplay and review set.
5. Real-Life Task Composer: paste a message, form, article, or situation and L2 turns it into explanation, phrase bank, reply draft, roleplay, and review cards.
6. Weekly Review: progress narrative for serious learners, not childish streaks.

## Persona Red Flags

Power learner: wants deliberate practice and progress. Current home gives sorting and filtering before recommendation.

Busy adult: wants a clear 5-minute next action. Current IA asks them to choose between tools.

Immersion learner: wants real input. Feed is promising, but “Generate Content” hides the artifact type, source style, level, and purpose.

Anxious real-world learner: wants to prepare for bureaucracy, dating, work, and awkward conversations. Current practice modes do not map to those anxieties.

## Suggested Next Decisions

1. Decide whether home becomes Coach or remains Library.
2. Decide whether Practice belongs in the dock.
3. Rename Daily Digest if it becomes artifact-based learning.
4. Add a `coachPlan` / `goalTrack` / `weaknessModel` concept before adding more surfaces.
