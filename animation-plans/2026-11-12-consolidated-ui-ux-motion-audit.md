# L2 consolidated UI, UX and motion audit

Date: 2026-11-12. Canonical handoff combining the browser audit, independent Claude Opus 5.5 source review, complementary browser evidence, and Opus's evidence review. **No product fixes have been implemented.** This consolidation changes documentation only.

Jump to: [current conclusions](#current-conclusions), [corrections](#corrections-that-must-survive-implementation), [work checklist](#implementation-and-decision-checklist), [coverage](#coverage-and-account-state), [evidence index](#evidence-index), [complete source archive](#source-archive).

## How to use this file

Read the current conclusions and checklist first. The four complete source reports are preserved in appendices A–D, including the original observations, source references, reviewer reasoning and live-check requests. Those appendices are historical records: later corrections below supersede earlier statements. Evidence files remain alongside this report; another agent can assess the existing observations without repeating the whole browser audit.

The checklist is a proposed backlog, not blanket approval to implement every suggestion. **Observed** means reproduced in the audited environment; **Code** means supported by inspected source; **Design** means a judgment; **Decision** requires agreement on product behavior; **Verify** means more evidence is needed. P1 prioritizes access, lost data and central interactions; P2 covers consistency and flow; P3 covers polish. These priorities reconcile the reports rather than repeating each reviewer's original ranking. All unchecked items remain open.

Source references describe the audited checkout, initially `929283f`, and may move. Trace the current flow before editing. Follow `AGENTS.md`, `UBIQUITOUS_LANGUAGE.md`, `DESIGN.md`, the paired-domain architecture, and relevant skills. Preserve concurrent edits. Use existing domain ownership and shared primitives; do not turn this audit into a broad architectural replacement.

## Current conclusions

The highest-value work is to repair chat continuity and mobile writing, make keyboard and modal behavior reliable, protect destructive actions, and make onboarding feel like one coherent flow. The app already has useful, specific learning experiences: supportive practice feedback, contextual reading translation, roleplay scaffolding, scene imagery and concrete review suggestions. Preserve those strengths and the character's expressive identity.

Onboarding inconsistency is visible across page shells, progress, navigation, selection markers, counters and transitions. Different questions can justify different controls; they should still share navigation, selection semantics and pacing. Chat's reply arrival problem has a strong source explanation in unstable optimistic/persisted keys, rather than a demonstrated need for more decorative animation.

Add motion where it explains continuity: a reply replacing typing, a coherent forward/back step change, an anchored sheet, or meaningful outcome feedback. Reduce repeated entry/stagger, hover scaling and decorative loops where they interrupt scanning or repeat frequently. Keep established purposeful motion, and validate JS-driven reduced motion independently of CSS.

## Corrections that must survive implementation

1. **Rename:** Enter on the focused Reading-card Rename button opens the reader. Pointer activation followed by Enter inside the edit input saves normally. The original input-bubbling diagnosis was wrong; the parent card's key handler is the confirmed problem.
2. **Chat accessibility:** the installed `@shadcn/react/message-scroller` already supplies `role="log"` and `aria-relevant="additions"`. Do not add a duplicate log as the fix. Actual announcements, including possible repeats caused by remounting, remain untested.
3. **Deletion:** ordinary Terms are hard-deleted; Everyday 1000 Terms are archived. A toast cannot provide Undo for a hard delete without a real recovery operation. Confirmation is the smaller safe proposal unless recovery is deliberately implemented.
4. **Chat appearance:** no text stretching was seen. Recordings show disappearance/reappearance, overlap and scroll changes; unstable keys strongly explain remounting. Exact blank-frame timing and possible capture artifacts need better recording. Test layout stretching only after stable identity allows the intended animation path to run.
5. **Reduced motion:** global CSS does not establish JS-motion coverage. Some components already handle the preference. A global `MotionConfig reducedMotion="user"` is a useful baseline proposal, but raw transform strings and repeating effects still require explicit handling and runtime checks.
6. **Touch hover:** Tailwind's hover media behavior and Motion's touch filtering undermine the original stuck-hover claim. Repeated hover scaling remains a design concern, not a confirmed touch defect.
7. **Schedule saving:** initial onboarding's “Save these times” advances with a draft; editing an established profile calls the persistence path. The cancelled German setup is not evidence of a change to the Italian schedule. Earlier schedule changes were made intentionally in Italian settings to exercise gated features.
8. **Today palette:** red Today 0/3 has an explicit prior user-request comment. Reconcile the first-run framing and semantic-color conflict with Farzin; do not silently override that preference.
9. **Recording scope:** `chat-desktop-two-turns.mp4` captures the first reply arriving and ends with the second still loading, despite its name. The second response returned outside that capture; mobile records a third turn.
10. **Historical coverage:** statements such as “not tested yet,” “no video obtained,” “Term retained,” and “assessment paused” in early appendices reflect their time of writing. The current coverage and account-state sections below take precedence.

## Implementation and decision checklist

Each item includes a proposed solution and the evidence needed to close it. A design or policy item can close with an explicit decision to keep the current behavior and a recorded reason.

### P1 — Access, safety and central interactions

- [ ] **FIX-01 — Nested Reading/Term card keyboard controls. [Observed + Code]** Bookmark Enter/Space and Rename Enter open the reader; Space in Add label navigates to the Term. Scope parent activation to `event.target === event.currentTarget`; prefer a title link/button with sibling actions if restructuring is needed. Check all nested controls, label submission, Enter/Space and normal card activation. Source: appendix B, B1; appendix C, L1/L2. Delete/Restore/TTS/Talk paths still need individual verification.
- [ ] **FIX-02 — Ordinary Term swipe deletion has no recovery or confirmation. [Observed + Code + Decision]** A disposable ordinary Term disappeared after reload, with only a “Term deleted” toast. Confirm hard deletion, or deliberately implement recoverable deletion and Undo. Distinguish Everyday 1000 archive behavior and copy. Verify cancellation, accepted deletion, persistence and any genuine restore path. Source: B/B2, C/L3, D/S9. Do not promise Undo unsupported by persistence.
- [ ] **FIX-03 — Reader focus escapes to the covered feed. [Observed + Code]** Use an appropriate full-screen Radix Dialog or equivalent accessible screen pattern with deliberate entry focus, isolated background, Escape and focus return. Integrate reading URL/history state so Back closes the reader appropriately. Name bookmark and expose state. Verify Tab/Shift+Tab, Escape, browser Back, deep links, mobile and screen reader. Source: A/keyboard reproduction, B/reader addendum; `reader.tsx`, `feed-page.tsx`.
- [ ] **FIX-04 — Mobile active-chat composer collapses the writing area. [Observed + Code]** At 390px the textarea measured ~75px; when drafting and Send appears it can become about one character wide. Reuse the welcome composer's full-width writing row, put actions below, and give compact Speak an accessible name. Preserve readable input size and help behavior. Test multi-line drafts, reply visibility, characters, help and sending at 320/390/430px and desktop, including Italian's extra Speak action. Source: A/mobile chat, D/C3/S3.
- [ ] **FIX-05 — Sending disables the draft field and loses focus. [Observed in emulation + Code]** Keep drafting available while a reply is pending; gate Send and handle draft/session ownership explicitly. Verify focus and text preservation through success, failure and session changes; check actual iOS/Android keyboard behavior. Emulation confirmed focus moved to BODY and did not return, not that a phone keyboard closed. Source: B/B6, C/mobile chat.
- [ ] **FIX-06 — Reply arrival rebuilds existing chat messages. [Observed + Code]** Preserve stable render identity across optimistic creation, action success and subscription reconciliation. Investigate `clientTurnId` and role as identity; first establish that assistant records carry a reliable association. Do not infer pairing from adjacency without proving it safe. Retain render keys during replacement and merge persisted state into existing identities. Verify first and later replies, retries, failures, history reload, scroll position and no duplicate messages. Source: D/C1–C2/S1; `coach-workspace.tsx` ~957–985, 1302–1323, 1365–1379, 2929; `projections.ts` ~49–66.
- [ ] **FIX-07 — Chat entrance choreography should follow stable identity. [Code + Design; depends on FIX-06]** Remove unnecessary replayed zoom/slide wrappers and inspect ineffective `AnimatePresence` around non-motion primitives. Keep concise arrival feedback and a continuous typing-to-reply transition. After keys are fixed, test whether the bubble's full layout animation distorts text; use position-only layout if demonstrated. Verify with better capture and screen-reader announcements. Source: D/S1, recommendations 1–2. Existing normal send feedback was judged acceptable.
- [ ] **FIX-08 — Birth-year selection lacks usable control semantics. [Observed + Code]** Replace the span-based wheel with a labeled native select or comparably accessible selection with explicit value and keyboard operation. Derive year bounds from the actual product rule rather than the observed fixed 2026-based range. Verify saved value, bounds, default behavior, keyboard and screen reader. If retaining the wheel, investigate iOS momentum separately and disable its pulse/spatial effects for reduced motion. Source: A/onboarding, B/B19; `age-step.tsx`.
- [ ] **FIX-09 — Mandatory narration controls onboarding progress. [Observed + Code + Decision]** Let learners read and continue at their own pace, with optional audio/replay and a visible path past loading or stalled media. Preserve the rare character/signature moment. Verify blocked/slow playback, silent use, Back/Next, signature and no overlapping playback. Source: A/promise; `commitment-experience.tsx` ~250–266, `use-commitment-narration.ts` ~120–140.
- [ ] **FIX-10 — Paused examination counts paused wall time. [Observed + Code + Decision]** If Pause means stopping the clock, persist accumulated active time and account for resume correctly; otherwise clearly label elapsed wall time. Verify known pause intervals, repeated pauses and reload. Source: A/examination continuation; `examination.tsx` ~159–164. Observed ~0:26 before pause, ~43:26 after resume.

### P2 — Onboarding and first value

- [ ] **FIX-11 — Shared onboarding shell and progress. [Observed + Code + Design]** Use the existing owning domain to unify standard, desired-self, schedule and summary top/bottom navigation. Keep schedule's expressive header while preserving Cancel/Exit placement, global progress and primary-action placement. Avoid disappearing/reappearing navigation. Verify every step and cancellation, including schedule and summary. Source: D/O1/S4, recommendation 7; `src/domains/learning-profile/ui/onboarding-page.tsx`.
- [ ] **FIX-12 — Onboarding direction and transition gaps. [Observed + Code]** Pass current direction through `AnimatePresence custom` and variant functions; use `x` instead of raw transform strings where suitable. Include schedule in coherent transition handling. Trial ~120ms exit + ~180ms entry or a bounded crossfade, avoiding blank gaps. Verify forward/back reversal, rapid input, reduced motion and total transition time. Source: D/O2–O3/S5. Recorded timings are approximate, not a performance benchmark.
- [ ] **FIX-13 — Floating onboarding actions cover lower content. [Observed; translucency unresolved]** Reserve footer height plus safe area in scroll content and keep final choices/notification copy fully reachable. Use a readable solid or backed footer; review disabled-state contrast. Retake with pointer away before diagnosing hover translucency. Verify bottom of every long step, schedule grid/review, short screens and mobile keyboard. Source: D/O7; screenshots 01, 02, 05, 07, 08, 10, 11.
- [ ] **FIX-14 — Selection indicators, counters and wording drift. [Observed + Design]** Establish consistent radio semantics for single choice and checkbox semantics for multiple choice, with comparable tint/marker treatment and one counter vocabulary/location. Preserve distinct controls when the question needs them. Reconcile coach style versus “AI content sound,” name usage and punctuation. Record durable rules in DESIGN.md. Verify names, selected state, limits and keyboard operation. Source: D/O4–O5 and design judgments.
- [ ] **FIX-15 — Coach carousel and uneven defaults need an explicit choice. [Observed + Decision]** Only one large coach card is initially visible while Continue is disabled. Add a clear selection/browse cue or show alternatives more directly. Decide which questions should require explicit choice and which can safely accept defaults. Verify discovery without instructions; do not standardize defaults merely for visual symmetry. Source: C/onboarding, D/O6.
- [ ] **FIX-16 — Onboarding summary omits choices and edit path. [Observed + Code + Design]** Fix “1 topics,” display interest names rather than emoji alone, improve schedule wrapping, and include meaningful missing choices such as level/rhythm/desired self/voice. Provide Back or edit and consistent primary placement. Distinguish reviewing a draft from saving it. Verify summary against actual selections, plural forms and edits. Source: D/O8/S7–S8; `summary-step.tsx`.
- [ ] **FIX-17 — First Home starts with pressure and competing invitations. [Observed + Decision]** Test a neutral newcomer battery/progress state and prioritize one first useful action before optional mood/Journey invitations. Replace opaque task jargon with concrete learner actions. Keep Today and personalization useful; respect the explicit red-palette preference until reconciled. Verify actual battery policy and first-run state, then assess learner comprehension/activation. Source: A/first Home; B/B21.
- [ ] **FIX-18 — Automatic mood prompt may interrupt deep-linked tasks. [Code + Verify + Decision]** Confirm behavior on first daily entry to practice, reader and Term detail. If reproduced, scope automatic prompting to a suitable Home moment and leave manual access available. Review decorative loops. Verify without resetting real learner data. Source: B/B8; L10 remains open.
- [ ] **FIX-19 — Setup paths repeatedly delay starting an activity. [Observed + Design + Decision]** Evaluate Smart as a default with optional modes, direct lesson launch, and a reusable/default roleplay setup while retaining detailed controls. Review the below-fold preparation CTA and generation cancellation/recovery. Measure whether choices help learners before removing them. Verify selected options survive simplified starts and failures remain recoverable. Source: A/preparation, practice, roleplay and guided lesson.

### P2 — Accessibility, components and design-system consistency

- [ ] **FIX-20 — Establish and verify JS reduced-motion coverage. [Code + Verify]** Add an app-appropriate `MotionConfig reducedMotion="user"` baseline if compatible with existing providers; explicitly branch raw transform strings, layout effects and indefinite loops. Audit character keyboard, action dock, navigation dock, list layout, onboarding, age pulse and preparation caret. Preserve working local branches. Close only after runtime preference checks, not CSS inspection. Source: A/motion review, B/B7, D/S5. Inventory counts in B are a dated snapshot.
- [ ] **FIX-21 — Send/recording colors bypass the accent system. [Observed Italian + Code; other contrast unmeasured]** Use semantic primary/foreground roles for normal actions. Check remaining consumers before removing language palette fields. Measure actual German/Spanish icon contrast across themes. Source: B/B3, D/C4; `learning-profile/languages.ts`, `coach-workspace.tsx` ~3543/3565.
- [ ] **FIX-22 — Known target-language content lacks language semantics. [Code + Verify]** Reuse the existing `languageTag` approach for known single-language reading text, Terms, practice text and applicable inputs. Keep mixed-language AI output scoped by actual language; do not label an entire mixed response Italian. Verify screen-reader pronunciation, spellcheck and mixed content. Source: B/B4; no actual pronunciation failure has been tested.
- [ ] **FIX-23 — Accessible names and states are incomplete. [Observed + Code]** Label Term/notes/meaning inputs and icon actions, standard onboarding Back, reader bookmark and other demonstrated omissions. Review typing status announcements without adding a second transcript log. Verify the rendered accessibility tree and real assistive technology. Source: A/Term management, D/S6, B/B5 correction.
- [ ] **FIX-24 — Hit areas lack a consistent mobile rule. [Observed + Code + Design]** Reconcile shared `ICON_BUTTON` (40px), Button icon (36px), smaller character/dock controls and measured reader actions with the documented touch-target convention. Expand effective areas at shared boundaries where practical, preserving spacing and avoiding overlap. Verify computed hit areas and actual touch. Source: A/reader geometry, B/A5 and B18; do not equate every sub-44px target with a measured usability failure.
- [ ] **FIX-25 — Companion remains interactive above a modal. [Observed + Code]** Use a small documented layer policy and suppress or correctly isolate the companion while modal interaction is active. Ensure hidden content is also noninteractive, not merely `aria-hidden`. Verify Add Term, Settings, nested sheets and restored companion interaction after close. Source: C/L9, B/B9. Clicking the face opened its panel; it did not dismiss Add Term in this test.
- [ ] **FIX-26 — Mobile sheets diverge in composition and motion. [Observed Capture + Code elsewhere]** Reuse or introduce one shared Radix/shadcn sheet variant within `src/components/ui/`, preserving dialog semantics, focus, safe areas and reduced motion. Use anchored bottom entry where appropriate instead of inherited centered zoom/fade classes. Verify Capture, Add reading, Settings, mood and schedule review individually, including nested surfaces. Source: B/B10, D/O9. Only Capture's fade-only motion was recorded.
- [ ] **FIX-27 — Voice/transcription failures use inconsistent feedback. [Code + Verify]** Replace demonstrated blocking `alert()` paths with actionable inline/toast feedback consistent with the existing sensory roles. Keep denied-permission explanation and test a direct retry after permissions change. Verify denial, empty/error response, retry and no lost draft. Source: B/B11; A/speaking continuation. Some live permission feedback was already clear.
- [ ] **FIX-28 — Practice task focus transition needs verification. [Code + Verify]** Check `document.activeElement` through tasks and completion. If focus is lost, reuse the examination's deliberate heading/task focus pattern without stealing focus while typing or replaying media. Verify keyboard-only operation and announcements across meaningful task transitions. Source: B/B15, L17 open.
- [ ] **FIX-29 — Navigation dock semantics and active state. [Code + Design]** Use links for navigation in a named nav where appropriate, include unread counts in accessible names, and define active state for Term detail/practice. Replace ad hoc unread palette escalation with agreed semantic roles. Verify keyboard, open-in-new-tab, route state and count announcements. Source: B/B12; verify contrast rather than copying approximate ratios.
- [ ] **FIX-30 — Term status has duplicate colors and confusing feedback. [Observed + Code + Decision]** Consolidate status styling into one semantic map with dark-mode track and readable text. Fix singular “1 reviews.” Reconcile “Moved forward” versus “Struggling” after successful first reviews without casually changing SRS policy. Verify state meaning, light/dark contrast and one/many counts. Source: A/practice completion; B/B13; `level-progress-ring.tsx`, `level-badge.tsx`.
- [ ] **FIX-31 — Writing-help warning colors bypass existing tokens. [Code]** Reuse `learning-warning` semantic roles in production assistance. Verify actual text/icon/background contrast and meaning in light/dark. Source: B/B14; `production-assistance-view.tsx` ~95, 115, 239, 330, 335.
- [ ] **FIX-32 — Reading removal/recovery and toast consistency. [Observed + Code + Decision]** Reading deletion is soft deletion, unlike ordinary Term deletion. Make its recoverability discoverable through existing restore or a genuinely backed Undo action, and choose feedback/sound deliberately. Review Add time Undo duration and toast placement above dock/composer; ~8–10 seconds is a proposal, not a settled rule. Verify restore and persistence, keyboard reachability and overlap. Source: A/imports/Add time, B/B2; L12 remains open.
- [ ] **FIX-33 — Character panel needs predictable keyboard behavior. [Code + partial live checks]** Add language-appropriate capitals where required and verify Escape closes only the intended surface, including nested dialogs. Retain working insertion and reduced-motion behavior while fixing gaps. Verify cursor insertion, selection, focus return and mobile hit areas in practice, examination and chat. Source: B/B18; A confirms one `à` insertion and ordinary Escape closure, not nested-dialog behavior.
- [ ] **FIX-34 — Settings identity and mobile usable space. [Observed + Design]** Display the learner's name and email distinctly, review icon-tab discoverability, and reduce fixed-footer competition with scroll content. Preserve immediate theme preview and cancel/save semantics. Verify long names/emails, short screens and unsaved changes. Source: A/settings; `settings-dialog.tsx` ~274 onward.
- [ ] **FIX-35 — Product vocabulary and localization details drift. [Observed + Code + Decision]** Reconcile Library/Phrase bank/Terms with UBIQUITOUS_LANGUAGE.md; localize or neutralize the Italian profile's “Bonjour” placeholder. Fix “1 paragraphs,” “1 photos,” topic/review plurals and ambiguous help wording where warranted. Verify singular/plural and language context, without writing copy-only tests. Source: A/Library/imports, D/C8/O8.

### P2 — Learning-flow clarity and policy decisions

- [ ] **FIX-36 — Examination options look clickable but require typing. [Observed + Code + Decision]** Align the interaction with the assessment contract: accessible answer buttons if choosing is intended, or explicit typing instructions and non-button word-bank styling. Distinguish saved navigation from a recorded speaking response. Verify keyboard operation, answer persistence and blank responses. Source: A/examination; `exam-task.tsx` ~425.
- [ ] **FIX-37 — Partial examination's large aggregate overstates evidence. [Observed + Decision]** Lead with partial status and assessed count, or suppress composite scoring below an agreed evidence threshold. Preserve truthful unassessed sections, unchanged level and cooldown explanation. Verify scoring policy before changing it. Source: A/partial result: 91/100 from two scored items; other sections unassessed.
- [ ] **FIX-38 — Scene review minimum and roleplay outcomes need clarity. [Observed + Code + Decision]** Explain the ten-coach-turn scene commitment before starting; consider an honestly labeled partial review if pedagogically appropriate. Make roleplay partial goal completion consistent between headline and details. Ensure the reason for disabled Finish is accessible beyond a tooltip. Verify short exit, full completion and outcome copy against actual evidence. Source: A/scene and roleplay reviews; `scene-description/policy.ts`, `coach-workspace.tsx` ~3232–3255.
- [ ] **FIX-39 — Schedule availability messaging needs one interpretation. [Observed + Decision]** Explain limited versus full activity access before schedule commitment, include the day when availability is not today, and distinguish draft review from persisted edits. Review reminder defaults/consent and time-zone display with the product owner. Verify outside/inside window, initial setup, edit, cancel and second-language isolation. Source: A/speaking/schedule; C/setup conditions; D/S8 correction.
- [ ] **FIX-40 — Quick activity logging may over-specify the task. [Observed + Design + Decision]** Evaluate a faster useful default for Add time and clarify the listening assumption versus other real-world activities. Preserve distinctions between attention and comprehension. Verify saved activity, editable details, Undo and accurate progress. Source: A/mobile Add time. This is a usability proposal, not proof that four steps are wrong.

### P3 — Motion restraint and durable system cleanup

- [ ] **FIX-41 — Repeated list entry and broad transitions. [Code + Design]** Compare static scanning against current Term/Reading entry stagger and hover movement; keep helpful state/removal continuity. Disable list layout movement under reduced motion. Replace `transition-all` with intentional properties, especially progress rings and repeated controls. Reconcile DESIGN's explicit Library “settle” moment before removing it. Verify actual replay on mount/filter and interaction availability, not hypothetical frame drops. Source: A/prioritized motion findings; B/A6.
- [ ] **FIX-42 — Repeated hover, loop and companion movement. [Observed + Code + Design]** Prefer quiet color/press feedback for frequent composer/picker controls; reserve expressive travel/waves for meaningful occasions. Evaluate mood, age and preparation loops with the frequency rule. Preserve purposeful character moments and current hover-device filtering. Verify repeat navigation, keyboard use and content obstruction; profile only if there is evidence of jank. Source: A/companion and motion notes; B/B8/B22.
- [ ] **FIX-43 — Shared motion values have drifted. [Code + Design]** Reuse existing duration/easing tokens and consider promoting the existing practice motion constants only when shared consumers justify it. Avoid a parallel motion framework. Resolve exceptions such as companion flight and practice springs explicitly. Verify durations reflect agreed rules and preserve purposeful feedback holds. Source: B/B16/B22.
- [ ] **FIX-44 — Typography, loading and theme chrome are inconsistent. [Code + Verify + Design]** Correct unloaded Geist variable references or load the intended fonts through the existing approach; make theme-color metadata match supported themes. Review competing spinner glyphs and sub-12px text against real readability needs. Verify rendered fonts, Markdown monospace, browser chrome and narrow layouts. Source: B/B17. Source inventory counts are not a current full-codebase guarantee.
- [ ] **FIX-45 — DESIGN.md contains conflicting durable rules. [Code + Decision]** Reconcile first render versus Home stagger; Library settle versus routine motion removal; desktop-only versus mobile action strip; Quiet Ink versus blue default; timing limits versus exceptions; frequency versus repeating wave. Keep durable system rules in DESIGN.md and move feature-specific detail only where existing docs can own it. Update alongside agreed changes, not as a speculative documentation reorganization. Source: B/A6/B22.
- [ ] **FIX-46 — Sound and motion preferences are coupled. [Code + Decision]** Decide whether reduced motion should also mute all UI sound when a separate sound control already exists. Preserve current behavior until that choice is made; verify preference persistence and sound roles if changed. Source: B/B20; `sensory-ui/config/provider.tsx` ~132.
- [ ] **FIX-47 — Landing and authentication handoff. [Observed + Design + Decision]** Consider supported Clerk appearance tokens and restrained L2 context so the small monochrome sign-up card feels continuous with the expressive landing. Evaluate whether the immediate language dialog helps first-time visitors before changing its timing. Preserve familiar authentication, provider affordances and visible focus. Verify validation, focus and challenge recovery before changing the experience. Source: A/landing and sign-up. The original CAPTCHA blockage and automation hangs do not establish an app defect.
- [ ] **FIX-48 — Library card density may impede scanning. [Observed + Design + Decision]** Only ~3–4 large cards fit above the desktop dock. Compare the current layout with a more compact presentation that retains meaning, status, full hit areas and accessible actions. Choose based on real scanning/review tasks, long content and mobile use rather than density alone. Source: A/Library and practice; `term-card.tsx`, `term-list.tsx`.

## Targeted evidence checklist — do these instead of repeating the entire audit

These retain Opus's L1–L18 identifiers and add the remaining gaps. They distinguish what was settled from what still needs a new pass. Checkmarks below mean the stated evidence was gathered, not that the defect was fixed.

- [x] **L1 — Rename cause isolated:** keyboard Enter on Rename opens reader; pointer-open input Enter saves and leaves reader closed; original title restored. Browser automation keys, not a physical keyboard. Remaining controls are in FIX-01.
- [x] **L2 — Nested activation demonstrated:** Bookmark Enter/Space opens reader and does not bookmark; Add label Space navigates to Term. Delete/Restore/TTS/Talk still untested individually.
- [x] **L3 — Ordinary Term swipe deletion:** created/deleted `auditparola`; no confirmation or Undo; absent after reload. Desktop-emulated drag, not touch. No conclusion about physical swipe quality.
- [ ] **L4 — Real iOS and Android composer/keyboard:** focus loss confirmed only in 390px emulation. Record keyboard visibility, draft retention and recovery across reply/failure.
- [ ] **L5 — Screen-reader chat announcements:** log exists; test new replies, typing status, repeated user announcement, and history restoration. Repeat after FIX-06.
- [ ] **L6 — Learning-language pronunciation/spellcheck:** VoiceOver/NVDA reading and mixed-language output, composer spellcheck. Missing attributes are source evidence; actual mispronunciation is not verified.
- [ ] **L7 — Runtime OS reduced motion:** character keyboard, coach action dock, dock, onboarding, Library/filter, Feed and indefinite loops. Record actual remaining spatial motion.
- [x] **L8 — Onboarding direction inconsistency captured:** forward/back sample shows stale outgoing direction; exact timing remains approximate. Use higher-rate capture when validating FIX-12.
- [x] **L9 — Companion above modal:** hit-testing and click opened companion panel while Add Term stayed open. Modal dismissal was not reproduced.
- [ ] **L10 — First daily entry directly into practice:** investigate automatic mood interruption without deleting real account data or adding an auth bypass.
- [ ] **L11 — Remaining mobile sheets:** Capture fade-only behavior recorded; record Add reading and Settings and compare all sheet consumers when implementing FIX-26.
- [ ] **L12 — Toast/dock overlap and Undo duration:** inspect favorite/Add time at mobile width, measure duration and complete Undo before expiry. The previous Undo attempt was too late.
- [ ] **L13 — Dark Library status contrast:** measure actual text and track colors. Existing dark screenshots are a visual sample, not contrast results.
- [ ] **L14 — German/Spanish Send and microphone contrast:** create/complete separate test profiles if necessary; measure rendered foreground/background, not nominal palette values.
- [ ] **L15 — Focus-ring contrast:** keyboard through Home/composer and key controls in light/dark and supported accents, including partially transparent ring colors.
- [ ] **L16 — Chat arrival and capture fidelity:** no stretching seen; remount evidence exists. Use a 60fps device recording or trace to exclude blank/double-exposure capture artifacts, then retest layout after stable keys.
- [ ] **L17 — Practice focus:** inspect active element and announcements after each meaningful task transition, including completion and error.
- [ ] **L18 — Physical iOS age-wheel momentum:** only needed if the wheel is retained; accessible selection is the primary requirement.
- [ ] **EXTRA-01 — Missing visual onboarding coverage:** capture first-run mobile name/year/language/appearance/promise and desktop stages after interests. The complementary mobile pass was second-language setup, not first sign-up.
- [ ] **EXTRA-02 — Unobscured onboarding chrome:** retake with dev badge removed and pointer away from buttons; scroll to last row on each long page. Separate confirmed overlap from unresolved translucency.
- [ ] **EXTRA-03 — Guided-lesson handoff:** reproduce the return-to-Home after Start lesson in one fresh tab; history recovery worked, but multiple tabs may have affected the original observation.
- [ ] **EXTRA-04 — Voice/audio:** actual playback quality, microphone capture, interruption, reconnect, permissions granted/revoked, cached pronunciation clearing and external-AI handoff. Denied permission is the only completed live voice path.
- [ ] **EXTRA-05 — Remaining learning/persistence boundaries:** full Everyday 1000 20-task practice, next-day unlock, daily-conversation cadence/completion, additional practice modes and task permutations. Do not extrapolate from the completed Smart short session.
- [ ] **EXTRA-06 — Import boundaries:** camera permission, real/poor photographs, multi-image ordering, scanned/multipage/limit PDFs, difficult extraction and failure recovery. One simple text PDF and one synthetic image succeeded.
- [ ] **EXTRA-07 — Responsive and state stress:** long content/names, mobile keyboard with overlays, reader companion/toolbar/dock overlap, loading flicker on Home, roleplay setup lower controls, all settings states and completed language switching.
- [ ] **EXTRA-08 — Learner research and performance:** test whether setup variety, defaults, density and first-day framing confuse or help learners. Measure performance only with an appropriate trace/device; development-server hangs and repaint recordings do not establish app frame rate or conversion effects.

## Coverage and account state

| Surface | What the existing evidence establishes | Material limit |
| --- | --- | --- |
| Landing / Clerk | Landing, sign-up form and human challenge inspected; user completed login | No independent successful challenge comparison or auth reliability diagnosis |
| First onboarding | Name, year, Italian, A2, preferences, schedule, audio/theme, summary, promise/signature and preparation traversed | Many initial observations used DOM interaction after snapshot failures; first-run mobile visuals incomplete |
| Second-language onboarding | German setup captured at 390×844 through summary; 13 screenshots; desktop first two pages and back/forward | Cancelled; no completed German profile; initial identity/appearance/promise absent |
| Home / chat | Suggested prompt, multiple replies, phrase gathering, help, conversation recovery, mobile composer, desktop/mobile reply captures | Real phone keyboard, screen readers, full voice and arrival capture fidelity pending |
| Library / Term | Generated Terms, create/search, detail, note/save/favorite, confirmed detail delete; disposable swipe delete and label keyboard test | All filters/status rules and all nested actions not exhausted |
| Practice | Full Smart short session: 5 Terms / 10 tasks, wrong/right feedback, reconstruction, recall, reveal/skip, completion | Other modes/permutations; one Journey session stopped at 1/20; no audible-quality proof |
| Reading | Generated reading completion, paragraph translation, text import/rename/bookmark/delete, reader focus leak | Physical touch/reading audio and full recovery semantics pending |
| PDF / photo import | One simple one-page text PDF and one clean synthetic image processed, opened and were deleted | Camera, scanned/multipage/difficult material and ordering untested |
| Reading Lab | Dialogue → Travel & Navigation → Short → Adaptive, generated reading and comprehension reflection | Other configurations and audio quality untested |
| Roleplay / scene / lesson | One roleplay plus review; ten-turn scene plus review; lesson recovered from history and answered | Lesson start handoff unresolved; review consistency/pedagogical policy not broadly validated |
| Examination | Start/save, pause/resume defect, section navigation, denied mic, partial submission and review/cooldown | Not a complete scored assessment; audible media and speaking capture unverified |
| Journeys | Everyday 1000 enrollment, ten introduced Terms, first task; daily conversation enrollment and one contextual exchange | Full practice, next-day unlock and long-term cadence/completion untested |
| Settings / schedule / Add time | Schedule edited to open gated paths, reminder switch, language setup/cancel, theme preview/save/cancel, dark sample, outside activity saved | All settings states, notifications, actual voice/cache clearing, Undo and real-device behavior incomplete |

Test account: `audit20261112b+clerk_test@example.com`, learner Alex, birth year 2000, Italian A2. Tested profile choices included travel/navigation, cultural travel, Tourguide, new friendships, curious/playful and Flow/media. Use repository development-auth guidance; do not add a bypass or reset the learner.

Persistent state includes initial 40 prepared Terms/readings plus subsequent learning records; a completed short practice, reading/Reading Lab/roleplay/scene activity and reviews; a partial examination with next check Nov 19; Everyday 1000 enrollment with ten introduced Terms and practice unfinished at 1/20; daily-conversation Journey enrolled with a started conversation. Italian coach schedule was intentionally edited to Monday/Wednesday evenings and Thursday noon/afternoon, reminders off, to test gated flows. A synthetic 20-minute outside activity may remain because Undo was not established. Light theme was restored. Audit-created `passeggiata`, `auditparola`, pasted-text, PDF and photo imports were deleted; the reading title used in rename tests was restored. Cancelled German setup did not create a completed German profile or establish an Italian schedule change.

The canonical browser origin was `https://l2.localhost`; desktop mostly 1280×800, selected initial views 1440×900, mobile emulation 390×844. This was a local development environment. Repeated T3 snapshot/recording timeouts and a stalled Next dev server required recovery with prescribed `make dev`/Portless. These are evidence limitations, not demonstrated production or product-performance defects. No real-device, screen-reader, runtime reduced-motion or instrumented performance pass was completed.

## Evidence index

Paths are relative to this file. Keep the evidence folders when sharing the report; the Markdown preserves the observations but cannot replace the screenshots/videos for independent visual judgment.

| Evidence | Contents / interpretation |
| --- | --- |
| [Initial screenshots](audit-evidence/) | `01-profile-preparation.png`, `02-home.png`, `03-ready.png`, `04-library.png`, `05-practice-choice.png`, `06-mobile-chat.png`, `07-mobile-home.png`, `08-practice-completion.png`, `09-mobile-dark-settings.png`, `10-mobile-dark-library.png` |
| [Mobile onboarding screenshots](opus-evidence/onboarding-mobile/) | `01-level.png`, `02-domains.png`, `03-reading.png`, `04-coach.png`, `05-context.png`, `06-quality.png`, `07-expression.png`, `08-rhythm.png`, `09-schedule.png`, `10-times.png`, `11-review-times.png`, `12-audio.png`, `13-summary.png` |
| [Desktop onboarding screenshots](opus-evidence/onboarding-desktop/) | `01-level.png`, `02-domains.png` |
| [Mobile onboarding video](opus-evidence/onboarding-mobile-walkthrough.mp4) | Full second-language sequence, with long tool pauses; judge transitions rather than total task duration. See D/O1–O8 for frame references |
| [Desktop back/forward video](opus-evidence/onboarding-desktop-back-forward.mp4) | Direction sample; dev badge obscures Back appearance |
| [Desktop chat video](opus-evidence/chat-desktop-two-turns.mp4) | ~21.9s; first reply arrives at ~8.285–8.344s; second reply still loading at end |
| [Mobile chat video](opus-evidence/chat-mobile-one-turn.mp4) | Third turn; narrow typed input ~23.96s, reply overlap/scroll frame ~32.18s |
| [Mobile composer screenshot](opus-evidence/chat-mobile-composer.png) | Narrow placeholder after earlier replies |
| [Mobile Capture sheet video](opus-evidence/mobile-capture-sheet.mp4) | Fade-only entry/exit sample, not all sheet consumers |

Opus reviewed 16 complementary screenshots and five videos. Videos capture repaints at roughly 20–30fps with gaps up to ~225ms; timestamps and estimates are approximate. Extracted scratch frames referenced by the reviewer were temporary and are not a durable handoff dependency; the original videos are retained here.

## What to preserve

- Shared Dialog's bounded entry/exit and Dropdown's anchored origin; Button press feedback and existing reduced-motion branches.
- TriggerMorph's deliberate geometry behavior: DESIGN.md documents why it differs from content scaling. Profile a demonstrated issue before replacing it.
- Practice's useful resolved-state hold (650/450ms), supportive feedback and concrete completion outcomes.
- Reading's paragraph-aligned translation, roleplay's bilingual suggestions that populate rather than immediately send, scene's persistent image reference, and review retry phrases.
- Expressive occasional onboarding/preparation/completion character moments, while separating learner progress from mandatory playback.
- Existing reduced-motion handling in landing, activity island and companion; CSS duration/easing tokens and Sensory roles.
- Examination's focus-to-heading and language-tagging examples, the adaptive-text language helper, existing chat log and companion live region, saved conversation recovery, and theme preview with `disableTransitionOnChange`.

## Suggested implementation order and closure

Start with FIX-01/02/03 and the mobile chat/identity cluster FIX-04–07: these have concrete reproduction paths and affect central interactions or data. Birth-year access, narration gating and timer semantics follow. Build onboarding consistency incrementally through FIX-11–16, then address shared motion, layers, sheets and tokens with their consumers. Resolve product decisions explicitly rather than bundling them into visual cleanup.

For each implemented item, record changed files, final behavior, focused verification, remaining limits and any product decision in this checklist. Use meaningful regression tests for keyboard routing, persistence, identity or timing invariants where warranted; do not write tests for copy or token inventories alone. Follow required repository checks for code changes. No code checks are claimed by this documentation consolidation.

## Source archive

The following four reports are included in full, with heading levels adjusted to fit the combined document. Their observations and opinions are retained, including superseded claims; the correction ledger and checklist above are the current interpretation. Original separate files remain as provenance copies, but this report is self-contained for their Markdown content. Relative evidence links still refer to the preserved sibling folders.


## Appendix A — Primary browser and motion audit

Source: `2026-11-12-ui-motion-audit.md`. **Reading note:** Chronological field notes. Later sections supersede earlier blockers, incomplete-flow statements and account state. Use the consolidated correction ledger for the final rename diagnosis.

<!-- BEGIN SOURCE 2026-11-12-ui-motion-audit.md -->

### L2 UI and motion audit

#### Current readout — 2026-11-12

This is a broad, evidence-led audit of a new development learner, with remaining gaps explicitly listed below. The later continuation sections supersede the initial blocked session and historical test-account notes. It is not a claim that every permutation, device, or feature passed. No product code was changed.

**Highest-priority verified issues**

1. **Reader keyboard focus escapes behind the visible reader.** Open a feed article and press Tab: focus moves to the underlying card's Rename action. The covered feed is neither inert nor hidden. Move focus into the reading surface, contain it appropriately and restore it on exit. See “Keyboard reproduction” below.
2. **Mobile active-chat composer is squeezed.** At 390px the editable area measured about 75px wide with a 233px action group. Give typing a full-width row and check input, send, help, special characters and keyboard behavior. See `audit-evidence/06-mobile-chat.png`.
3. **Birth-year picker is not exposed as a usable selection control.** The wheel renders generic spans with no named, keyboard-operable value. Use an accessible labeled selection and verify actual keyboard/screen-reader operation. See `src/domains/learning-profile/ui/onboarding/age-step.tsx`.
4. **Assessment pause includes paused time on resume.** An examination paused at 0:26 resumed around 43:26; the timer derives from original start time. Correct active-time accounting if pause is meant to stop the clock. See `src/domains/assessment/ui/examination.tsx:159`.
5. **Mandatory onboarding narration blocks progress until playback ends.** Offer user-paced reading and optional audio, including a path through stalled media, while retaining the character moment. See `src/domains/learning-profile/ui/onboarding/commitment-experience.tsx:250`.
6. **Reading-card keyboard activation needs retesting.** I observed the reader open during a rename interaction, but my original bubbling explanation was incorrect: `saveTitle` stops propagation and the card ignores keydown while editing. Opus found a separate source-level risk: the card handles Enter/Space from nested controls when not editing. Reproduce both paths with a physical keyboard before diagnosing the observed rename behavior. See `src/domains/reading/ui/reading-card.tsx:86` and `:101`.

**Product and motion judgment.** Keep the clear practice feedback, concrete roleplay scaffolds, image reference, contextual reading translation, and occasional expressive character moments. Reduce routine list-entry/stagger and repeated spatial motion where it delays scanning; avoid gating progress on audio or decorative motion. Add motion only where it communicates a change of place, progress or outcome. Test reduced motion for JS-driven transitions, not just CSS. New users need a neutral initial battery/mood state and quicker access to first value. Simplify repeated setup only after testing learner preferences. The long ten-turn minimum before scene review needs advance explanation or a partial exit. These are recommendations, not measured drop-off or frame-rate claims.

**Coverage.** Exercised onboarding, preparation, Home/chat, scheduling, reading and text import, Reading Lab, a full short practice, term create/edit/favorite/delete, roleplay and review, scene description and review, a guided lesson, partial examination and results, both Journeys' starts, inbox, Add time and selected settings, with desktop and selected 390px/light/dark checks. Screenshots are in `animation-plans/audit-evidence/`; detailed steps and source references follow. Not fully verified: voice/audio quality and recording (microphone permission denied), screen readers, actual device touch/performance, runtime reduced motion, recorded frame timing, every practice mode or task permutation, full 20-task Journey and next-day unlock, all language combinations, camera capture, multi-image ordering and every settings state. Do not extrapolate from a single run.

**Test data.** Account `audit20261112b+clerk_test@example.com` has generated terms/readings, completed practice and reviews, a partial level check with next check Nov 19, enrolled Everyday 1000 and daily conversation Journeys, and altered coach schedule (Mon/Wed evenings, Thu noon/afternoon; reminders off). The imported reading and manually added audit Term were deleted. A 20-minute synthetic outside-activity entry may remain; Undo was not confirmed. Light theme was restored. Earlier statements of incomplete or different state are historical.


Date: 2026-11-12. Checkout: `929283f`, with pre-existing unrelated modifications/deletions in `.agents/skills` and `skills-lock.json`. This is an observation and review document, not an implementation plan or a claim of complete coverage. The follow-up below records the authenticated pass and supersedes the initial access blocker. No product code was changed.


#### Opus follow-up after complementary evidence

Opus reviewed the subsequent recordings and screenshots and returned [a detailed follow-up](2026-11-12-opus-evidence-review.md). The [evidence notes](2026-11-12-opus-followup-evidence.md) describe the conditions and limits. Opus reports one desktop captured frame where the existing user bubble and typing indicator disappear before the user bubble and AI reply reappear, and a mobile frame with overlap and a scroll jump. Its source investigation points to optimistic messages receiving temporary render keys and persisted messages replacing those keys (`coach-workspace.tsx:1286-1323,1360-1380,957-966,2925`); this is a strong explanation to verify during implementation. Its recordings are repaint-based and have gaps, so a higher-frame-rate capture would help exclude recording artifacts and establish timing. The previous claim that text stretches is not supported by these recordings.

The mobile onboarding captures show divergent selection indicators, counters, navigation and page shells. Opus observed hard cuts into/out of schedule and backwards transitions with inconsistent direction in the recorded sample. Whether users find this confusing is a design judgment; the recordings and page-by-page screenshots enable independent assessment. The schedule's “Save these times” advances with a draft during initial onboarding; it is not evidence that the already-completed Italian profile's schedule was changed during the cancelled German setup (`src/domains/learning-profile/ui/onboarding-page.tsx:418-451`).

The follow-up confirms keyboard activation of nested Reading-card controls opens the reader; a focused Term label input navigated on Space; and deleting a disposable ordinary Term via the swipe action gave no confirmation or Undo and persisted after reload. The companion remained clickable above the Add Term modal. Mobile emulation showed composer focus falling to BODY during send and not returning; real-device keyboard behavior remains unverified. Recommendations in the Opus review are proposals, not implemented changes; consider accessibility/data loss and chat interaction together with product decisions before adopting specific abstractions or timings.

#### Independent review and evidence requests

Claude Opus 5.5 independently reviewed the source and this report without browser access. Its full findings and 18 requested live checks are preserved in [the independent review](2026-11-12-opus-independent-review.md), especially section D. Treat its proposed fixes and priorities as recommendations, and its runtime claims as hypotheses until tested. No follow-up browser pass has been performed yet.

The review identified source-backed risks in nested Reading/Term card keyboard handlers, Term swipe deletion, motion-reduction coverage, target-language semantics, and the composer disabling while processing. It also proposed a systematic comparison of onboarding transitions, overlays, control sizes, tokens, and motion rules. Several proposed changes require product decisions and should not be applied wholesale. In particular, the Term delete mutation hard-deletes ordinary Terms but archives Everyday 1000 Terms; review the appropriate recovery policy for each.

**Corrections and caveats to Opus's review:** the main chat's `MessageScrollerContent` delegates to `@shadcn/react/message-scroller`, whose installed implementation supplies `role="log"` and `aria-relevant="additions"`; the earlier live accessibility snapshot also exposed a log. Thus Opus's assertion that the main chat has no log is incorrect. Whether particular streamed or replaced replies are actually announced still needs assistive-technology testing. The global MotionConfig proposal does not establish that every existing animation fails reduced motion: components may implement their own branches, and raw transform strings and repeating animations need separate verification. Approximate contrast figures require measurement against actual rendered colors and sizes.

**Correction to this audit:** the original explanation for the rename/Enter observation was wrong, as noted above. Keep the observation as provisional and follow Opus check L1 to reproduce and determine its actual cause.

#### Scope and evidence

- Browser: `https://l2.localhost`, 1280 × 800, clean incognito profile, development server already running. Landing initial viewport and Clerk sign-up were visually inspected. A new test identity `audit20261112+clerk_test@example.com` was submitted, but Clerk presented a Cloudflare human verification checkbox; after selecting it the challenge did not complete during the observation. Account creation and email verification were **not confirmed**.
- The shared T3 browser subsequently returned `Preview automation snapshot timed out after 15000ms` repeatedly. A separate `agent-browser` session reached sign-in for `test1+clerk_test@example.com`, submitted the supplied password, and timed out waiting for the app. Cause is unconfirmed. Do not interpret the browser automation failure itself as a proven product regression.
- Existing test data and the development backend may have been affected by the attempted sign-up. No other content was deliberately created or deleted.
- Reviewed motion tokens, selected shared primitives, Library, reading, composer and coaching code. This is a targeted code review, **not** a completed codebase-wide inventory or a live evaluation of these screens. `DESIGN.md` defines deliberate exceptions, including bounded trigger and card geometry changes; do not report those merely because they animate dimensions.
- In the initial blocked pass, no mobile, dark mode, screen reader, keyboard navigation, physical-device performance, sound, slow-motion recording, or runtime reduced-motion verification was completed; those initial screenshots were not retained. Later evidence and its limits are recorded below.
- The public skills catalog at `https://aiforui.dev/skills` opened, but the browser snapshot timed out; its contents were not verified. Local Emil skills supplied the review criteria, including the opportunity and performance lenses.

#### Direct observations

1. **Landing:** the desktop initial screen has a distinctive voice and character, large expressive type, clear primary action, and an interactive language choice. The initial language dialog presents four languages with their native names. It foregrounds a meaningful decision, though its immediate appearance interrupts the landing before the visitor has explored; evaluate whether the choice should be immediate with actual first-time learners before changing it. The screenshot showed a pronounced blue focus outline on the first option; this is visible focus, not a defect by itself.
2. **Sign-up:** the Clerk form is clear and familiar, with explicit email/password labels, a show-password control, Google sign-in and a sign-in link. Its generic small, monochrome Clerk card and 32px controls look substantially different from the much larger, character-led landing. The abrupt visual change makes the product feel less continuous; consider theming supported Clerk appearance tokens and adding restrained L2 context while preserving accessibility and provider affordances. This is an aesthetic judgment based on desktop only, not evidence of conversion impact.
3. **Sign-up handoff:** after submitting, the card changed to a human-verification challenge; no subsequent state was reached. A blocked or slow challenge should leave a clear route to retry or get help, but whether this is a product issue cannot be determined without a successful human-operated comparison and network diagnosis.

#### Prioritized findings — source evidence, not live feel tests

| Priority | Before | After | Why / verification |
| --- | --- | --- | --- |
| P1 | `src/components/ui/language-character-keyboard.tsx:75-84` always animates translate and scale, including Escape closure; no local reduced-motion branch. Used by practice and examination as well as composer. Global CSS reduction at `src/app/globals.css:354-362` only sets CSS animation/transition durations and cannot be assumed to stop Motion's JS/WAAPI animation. | Respect `useReducedMotion()` for entry/exit: remove translation/scale and keep a brief opacity change or immediate state; make keyboard-triggered closure immediate. | Learners requesting reduced motion can still see spatial movement. Reproduce with OS/browser preference, open and Escape-close the character panel in each usage. Confirm actual runtime behavior before implementing. |
| P1 | `src/domains/coaching/ui/coach-action-dock.tsx:33-76` uses nested Motion `layout`, x/y entrance/exit and stagger without a reduced-motion branch. Called from `src/domains/coaching/ui/coach-workspace.tsx:4470`. | Branch on reduced motion: disable layout and position changes, preserving immediate controls and optional opacity feedback. Consider removing the per-item stagger on this recurring composer surface. | The global CSS rule does not establish coverage for Motion's JS layout/springs. The code shows a plausible accessibility gap; reproduce it with reduced motion enabled and verify interaction frequency/visibility before assigning a runtime severity. |
| P2 | Term rows in `src/domains/vocabulary/ui/term-list.tsx:408-438` animate initial translate/scale plus stagger up to 150ms, and use layout-position animation. The reduced-motion branch changes entry/exit but leaves `layout="position"` enabled. | Remove routine entry stagger and movement on Library mount/filter changes; keep any genuinely helpful removal transition only if it does not delay interaction. Disable layout motion in reduced-motion mode. | A frequently revisited data list should be immediately scannable; the last entry can finish around 330ms after the first begins. This is a code-grounded recommendation, not an observed delay. Confirm whether remount/filter operations actually replay it and whether layout smoothing is needed before removing it. |
| P2 | `src/domains/vocabulary/ui/level-progress-ring.tsx:10-15,41,59` uses hard-coded status colors and a `transition-all duration-500`, on each Term card (`term-card.tsx:267`). | Use existing semantic/status color roles where they preserve meaning and contrast; limit any transition to a deliberate changed value, or make the status instant. | A 500ms broad transition on repeated functional data conflicts with L2's 120/160/220/280ms system. Check whether updates actually animate: first insertion of the circle is conditional, so do not assume it visibly draws on initial load. Check light/dark contrast before changing status colors. |
| P2 | Reading cards and controls use `transition-all` (`src/domains/reading/ui/reading-card.tsx:139`, `reading-lab-session-card.tsx:49`, `reader.tsx:168,450,460`, `feed-page.tsx:236`); additional instances exist in `meanings-editor.tsx:99` and `magic-wand-picker.tsx:136`. | Specify only the properties that change, using existing duration/easing tokens; remove transitions that add no feedback. | Prevent unrelated future property changes from animating, and converge on the documented system. This is a maintainability and consistency risk; no frame drops have been measured. |
| P2 | Shared composer and character triggers scale on hover (`src/domains/coaching/ui/composer-parts.tsx:21-23,47-48`, `src/components/ui/language-character-keyboard.tsx:18-20`); several onboarding and picker controls also scale. | For recurrent composer controls, prefer color/background hover and existing 120ms press feedback; gate any retained hover transform to fine hover pointers. | Frequent cursor movement should not create a restless surface, and hover should not stick on touch. This is a design recommendation; compare real interactions and preserve clear focus/press feedback. |
| P2 | The character panel uses 36px character targets and a 24px close control (`language-character-keyboard.tsx:94-109`); coaching dock has 28–32px targets (`coach-action-dock.tsx:39-46,69-80`). | Expand hit areas without necessarily enlarging visual marks; check actual spacing and overlays at narrow widths. | Small interactive targets make a touch-based learning task harder. Verify computed bounding boxes and effective hit areas on a phone before changing layout. |

#### Deliberately kept / do not flatten

- Shared dialog (`src/components/ui/dialog.tsx:75-105`) has bounded 200ms entry / 150ms exit and a centered modal origin. The distinction from anchored surfaces is appropriate.
- Dropdown (`src/components/ui/dropdown-menu.tsx:83-103`) uses Radix's actual transform origin and shorter exit; retain the spatial relationship, checking keyboard-triggered responsiveness separately.
- `src/components/ui/trigger-morph.tsx` explicitly checks reduced motion. `DESIGN.md` explains why the trigger morph animates geometry rather than scaling its contents. Treat this as an intentional tradeoff and profile before proposing replacement.
- Practice's documented resolved-state hold helps learners connect answer and feedback (`DESIGN.md`, Practice Feedback); it is not merely ornamental delay and should not be deleted solely for speed.
- Landing motion has more latitude than recurring task UI. Its decorative loops are candidates for a human feel/performance review, not an automatic deletion based on their duration alone.

#### Opportunities for additional motion

No additive recommendation is sufficiently supported by direct observation yet. During the authenticated pass, look for actual disorienting state changes in practice feedback, saved-term confirmation, reader selection and first completion. Add motion only if it clarifies a state or spatial relationship, does not block the next action, and has a reduced-motion equivalent. Avoid introducing page-wide entrance animations or gratuitous list stagger.

#### Continuation checklist for another agent

1. Recover interactive browser access without bypassing authentication. Complete a new Clerk test sign-up and document the result of the challenge; use fixed development verification code `424242` when requested. Record account name and any data created. Do not reset the existing learner's data.
2. At desktop 1280 × 800, document every onboarding page in order: screenshot, selected answer, content hierarchy, back/forward behavior, validation, loading, transition timing/interruptibility, perceived progress, and first value. Repeat key steps with reduced motion and keyboard. Capture unambiguous screenshots in an audit-specific folder.
3. Map and exercise Home/chat, composer help, language selection, special characters, history/inbox, settings, Library add/edit/filter/review, reading delivery/import/reader, practice modes/feedback/completion, coaching/voice, progress and examinations where available. Include empty, loading, error and return states; avoid real-world side effects. Record exact reproduction steps, expected vs actual, URL, viewport, screenshots and supporting source lines.
4. Repeat representative flows at narrow mobile width, dark mode, keyboard-only, and reduced motion. Check focus visibility, touch targets, overflow, contrast, scroll containment and audio controls. A desktop emulation does not establish real-device touch feel or performance.
5. Inspect animation behavior under repeat/rapid toggles, back navigation, and loading. Record/slow down transitions where feel is uncertain; profile before claiming jank. Compare actual behavior with tokens in `src/app/globals.css:75-83` and the motion rules in `DESIGN.md:336-386`.
6. Review consistency across common buttons, inputs, menus, overlays, empty states, type, spacing, colors and icons against `DESIGN.md` and shared primitives. Distinguish deliberate exceptions and product-specific meaning from unnecessary divergence.
7. Update this document with evidence and prioritized Before/After/Why findings, what works, what to keep/remove/fix/add, confidence and explicit coverage. Do not invent an overall score from unvisited surfaces. After the audit, select findings before making self-contained implementation plans; do not implement fixes as part of this audit.

#### Follow-up live session — 2026-11-12

Farzin completed sign-up in the shared T3 browser for `audit20261112b+clerk_test@example.com`. I took over `/onboarding`, 1440 × 900 CSS pixels. Used test name Alex, birth year 2000, Italian, A2, Travel & Navigation, Cultural Travel, Tourguide, New friendships, Curious, Playful, Flow, Media and a default Mon/Wed/Fri evening schedule. The test profile is real development data. Rapid scripted clicks on multiple options only left the last option selected, so the profile summary correctly records one interest and one quality; do not treat that as a product bug without reproducing it with normal clicks.

##### Journey observed so far

1. **Name:** a sparse screen with a blue progress line and a fixed bottom-right Continue. The input was initially populated with the test email address; its visible text showed the local part. I replaced it with Alex. Suggest starting blank if no genuine first name is available, rather than turning an email into a person's name. This is directly observed, while the source of the fallback needs tracing.
2. **Birth year:** a centered wheel defaults to 2000. In the accessibility snapshot it exposed all years as generic text, with no named select/slider or selected value. `src/domains/learning-profile/ui/onboarding/age-step.tsx:14-15,62-90` confirms a scroll-only `div` containing spans; no focusable selection semantics or keyboard handler are present. This is a strong accessibility concern, pending a keyboard/screen-reader test. The static `2026 - 1950` range only includes 1950–2025 and will age; verify product age requirements before replacing it with an accessible control. Defaulting to 2000 also permits continuing without an explicit choice, making the personal detail potentially wrong.
3. **Language and level:** chose Italian and A2. Seven level choices combine standard bands with understandable capability descriptions and explicitly call the choice a starting estimate. This is strong instructional framing. The language, level and later choices were inspected primarily through rendered DOM text because repeated screenshot/ARIA snapshot attempts timed out; do not infer their visual quality from text.
4. **Interest areas / daily reading interests:** separate steps ask where language appears (up to five) and what to read (up to fifteen). The second has categories that reveal topics. This distinction serves two different personalization uses, but the difference should be made more explicit and the large number of choices is a potential setup burden. Selected Travel & Navigation and Cultural Travel.
5. **Coach style / desired self / expression:** selected Tourguide, New friendships, Curious and Playful. The two-step desired-self question explicitly connects identity to real-life participation, which fits the product thesis. There are several similar-sounding style choices in succession (AI content style, qualities, and expression voice); test with learners whether they understand the distinctions and whether later output reflects each one. Expression includes concrete bilingual examples and is optional, both helpful.
6. **Training rhythm / exposure:** selected Flow and Media and reading. The rhythm descriptions explain qualitative differences but do not give a time commitment at this point; check whether someone can reasonably predict the resulting workload.
7. **Coach schedule:** a separate three-part flow starts with three days, opens a day/time grid with a prefilled schedule, and summarizes Monday/Wednesday/Friday, 5–8pm. The default can be saved. A reminder section says email reminders will be sent; browser notifications were shown as blocked, with no permission requested during this pass. Whether that was already blocked by browser environment is unknown. The phrase “fully available” and fixed times create a strong expectation; test whether the restriction is understood before presenting it as a promise. Verify email reminder defaults and consent with the product owner before changing them.
8. **Appearance and audio:** system/light/dark and color preview, then voice/speed. Both can be configured before the learner experiences a first activity. No voice samples or theme interactions were tested in this pass.
9. **Summary:** correctly showed Alex, 2000, Italian, one interest, the chosen coach and schedule. It rendered “1 topics” and represented daily interests as an emoji without the topic name in the extracted visible text; review the visual and accessible label. Back/changes were not tested.
10. **Promise:** after the summary, the learner enters an intro and six narrated beats, then must type their name again to sign. Each forward action was disabled during its audio (“L2 is speaking…”); it became available after playback and the next step worked. `src/domains/learning-profile/ui/onboarding/commitment-experience.tsx:250-266` gates Next on narration completion; `use-commitment-narration.ts:120-140` permits continuation on playback error, but a stalled media load has no visible skip or timeout. The sequence puts a considerable, mandatory listening/signing commitment between profile setup and first value; recommend letting learners read and continue at their own pace, with optional replay/audio, then measure comprehension and activation. The first five beats were completed; the sixth was signed Alex. Exact elapsed time was not measured. This is a UX judgment and an observed gate, not proof of user drop-off.
11. **Profile preparation:** reached `/welcome`. The large L2 character and plain-language explanation make background work legible. The first desktop screenshot is `audit-evidence/01-profile-preparation.png`. The view lists five stages and says generated terms will be saved. At observation time the second stage showed “Your first words 0 of 40 / still thinking…”. Preparation was still running.

##### Motion and interaction notes

- Page advance uses a noticeable transition: immediately after Continue on the name step, old content faded almost completely before the next screen arrived. The intermediate screenshot was transient; measure actual duration and interruptibility before recommending a value. The persistent bottom navigation and progress bar help orientation, although the bar has no visible step count on these screens.
- The birth-year wheel uses spring scale/opacity on every year and an indefinitely repeating blurred pulse in `age-step.tsx:75-100`; no local reduced-motion branch is visible. The global CSS override does not guarantee that Motion's JS animations stop. Prefer an accessible selection first; if retaining a wheel, disable spatial/pulsing motion for reduced-motion and verify on a real device. Do not claim measured jank.
- The promise sequence uses visual expression transitions and narration, appropriate to a rare first-run moment, but its gating currently makes pacing mandatory. Preserve character and optional audio while decoupling progression from listening.

##### Updated coverage and caveats

Onboarding was progressed through all listed steps and signature, but most later screens were only inspected through DOM text and controls after T3 snapshots repeatedly failed. Interactions executed via DOM click after normal preview actions timed out; those clicks confirm application state changes but do not prove pointer, focus, gesture, sound, or animation quality. No mobile, reduced-motion or full keyboard pass has yet been performed. The authentication blocker in the original scope is resolved; the browser snapshot reliability issue remains intermittent. Do not treat the original partial findings as live-verified.

##### Preparation and first Home

Preparation completed: 40 Terms, two readings and today's plan were visibly generated; the final page offered a review disclosure and an opt-in Everyday 1000 switch. The final primary “Let's get started” button sat below the fold in the 1440 × 900 CSS viewport (the page was scrollable). See `audit-evidence/03-ready.png`. The generated content had concrete subjects and source attributions, and the progress screen showed useful intermediate work rather than only an indefinite spinner. The elapsed time was multiple minutes but not measured precisely.

On arrival, a dismissible mood check-in modal immediately covered the first Home view. I closed it without choosing. The desktop Home headline initially said “Your language battery looks a little sleepy today. Relatable.” and showed 34% before any completed learning activity; `src/domains/coaching/chat-home-greeting-copy.ts:268` contains this copy. On a clean account, a low metric and red 0/3 Today state risk making a new learner feel behind before beginning. Treat this as a first-run framing concern, not a claim about how the battery is calculated. Consider a neutral initial state until sufficient learner history exists, explain the metric on demand, and let the learner experience a first useful action before optional mood collection. The colorful suggestions offer concrete entry points and the page has a recognizable visual identity (`audit-evidence/02-home.png`).

The 390 × 844 mobile Home has a separate, legible header, tappable primary targets, a horizontal suggestion strip, and a floating dock (`audit-evidence/07-mobile-home.png`). During initial loading I briefly saw four practice mode cards which disappeared when authenticated state loaded and the existing conversation restored; this was a visible layout shift, not yet a diagnosed state bug. First-run Home contains a lot of competing invitations (mood, Everyday 1000, coach invitation, suggested prompts, Today and practice). Prioritize the action that delivers initial value, then reveal optional paths in context.

##### Library and practice

Library displayed the 40 prepared terms with meaning, pronunciation, status, search and sort (`audit-evidence/04-library.png`). On desktop only ~3–4 large cards fit above the dock; investigate whether the card density supports scanning and review, keeping full touch targets. A Term detail opened and offered meanings, examples, notes, status slider, save and delete. The Library card accessibility tree exposes a link containing buttons and a textbox (`src/domains/vocabulary/ui/term-card.tsx`); test keyboard focus/activation and screen readers and separate card navigation from nested controls if needed. A scripted click on the hidden favorite area was inconclusive; favorite behavior remains unverified.

Practice setup offered Smart/Newest/Hardest/Random through a carousel and short/long session choice (`audit-evidence/05-practice-choice.png`). The descriptions are useful, but four modes are not comparable at a glance, and a short session has two consecutive start screens plus a preparation spinner. Consider defaulting to Smart with a concise alternate-mode control, if learner testing confirms the extra choice is rarely useful. A Smart short session prepared 5 terms and 10 tasks. I intentionally answered the first sentence completion incorrectly; the selected answer briefly changed to warning and the next screen showed the correct term, translation and example with a nonpunitive “We'll keep this one close.” The second multiple-choice answer was correct and received “You had it.” This is clear, supportive feedback. I left at 2/10 to inspect reading; completion, other task types, persistence and re-entry were not tested.

##### Reading

For You listed the two generated A2 readings, with summaries, durations and source names. I opened “Un giro tra i bacari di Venezia,” saw source links and the choice between reading and a listen-first preview that explicitly says it does not affect progress. In paragraph mode Start Reading loaded a readable passage; Toggle translation showed a full English translation. Audio playback and completion were not tested. The reader's feed remains represented in the accessibility snapshot behind the visually covering reader (`src/domains/reading/ui/reader.tsx`, `feed-page.tsx`); verify keyboard Tab traversal and screen-reader navigation before deciding whether the background should be inert/hidden. Reading cards use an outer keyboard-operable `role=button` with nested rename, bookmark and delete buttons (`src/domains/reading/ui/reading-card.tsx:121-140,168-179`); test semantics and propagation with a screen reader.

At 390 × 844 the reader reflows to a single column. With translation open, the floating companion bounds (x=77–135) intersected the audio toolbar (x=128–262); the next paragraph control was below the 844px viewport (y=831–879), while the navigation dock occupied y=746–824. Confirm with real touch and scrolling whether controls are occluded; this is geometry from a resized desktop browser, not a physical phone test. The screenshot was transient and was not retained.

##### Chat and settings

At 390 × 844, tapping “Prepare me for checking into a hotel” sent the visible suggestion and returned a relevant Italian question, with explicit suggested replies and translation/listen controls. The response itself worked. However, after the conversation loaded, the composer placed the text field alongside a nonshrinking 233px action group; its computed box was 74.6px wide × 150px high, and “Say anything in Italian…” wrapped into fragments (`audit-evidence/06-mobile-chat.png`). The same DOM has a responsive welcome-only writing layout (`src/domains/coaching/ui/coach-workspace.tsx:3401-3407,3492-3517`); inspect the non-welcome state and put the input on a full-width row with actions below at narrow widths. Reproduce with a fresh account, tap the suggested hotel prompt, wait for the reply, and inspect at 390px. I attempted to type but did not confirm text entry; the rendered geometry and screenshot alone support the layout finding.

Mobile profile menu opened a bottom sheet, then Settings opened a second sheet. In Settings, the summary header displayed the email twice rather than the chosen name Alex; the NAME row below was correct (`src/domains/learning-profile/ui/settings-dialog.tsx:274` onward). Four icon-only tabs have accessible names in the snapshot but no visible labels, increasing discovery cost. The fixed footer includes Cancel, Save Preferences, Log Out, and a large maker logo, leaving a relatively short scrolling region for the long profile. Dark mode preview visibly changed immediately, and Cancel returned to light; that interaction worked in this session. This is not a complete dark-mode audit.

Today opened as a mobile sheet and showed 0/3, three suggested activities, 34% battery/consistency and next full session time. The red 0/3 capsule, “memory trace cools,” “stabilize your newest terms” and “close an open reading loop” (`convex/domains/learning_plan/activity_catalog.ts:215,244,261`) make the first day feel more like a system dashboard than a newcomer learning a language. Prefer concrete descriptions of the actual learning task and neutral first-day progress; retain meaningful effort and do not remove the plan itself. Activity choices, time logging, settings save, audio/microphone permission, imported content, assessments, full coaching and keyboard accessibility are still untested.

##### Follow-up: reading completion and chat handoff

After reopening the partially read article on mobile, I used Next twice. The reader advanced to 50%, then 100% and showed “Completed!” with Discuss with L2 and Done; Done returned to the feed, and the Home Today count later read 1/3. This establishes the basic reading-completion loop for this one generated article. I opened Add reading and switched to Text; its form showed a 50,000-character limit, but no import was submitted. Clicking the chat's suggested “Yes, gather the phrases” sent it and produced an explicit three-stage gathering state. It briefly appeared twice in the rendered DOM immediately after sending, then resolved to one; inspect optimistic-to-persisted handoff and confirm whether the duplicate is visible to a person before calling it a bug. No generated phrase pack result was verified yet.

##### Findings to prioritize after this pass

| Priority | Before | After | Why and acceptance evidence |
| --- | --- | --- | --- |
| P1 | Active chat on a 390px viewport gives the textarea 74.6px while the action group keeps 233px; the placeholder breaks words over several lines (`coach-workspace.tsx:3492-3517`, `audit-evidence/06-mobile-chat.png`). | On narrow screens, reserve a full-width writing row and put actions in a separate row; preserve 16px input type and existing composer/help behavior. | The central task becomes difficult to read and type. Verify a typed multi-line draft, send, keyboard open/close, help dock, microphone and suggestions at 320/390/430px and desktop. |
| P1 | Birth-year selection is a scroll-only list of generic spans, with no selected value exposed as a control (`age-step.tsx:14-15,62-90`). | Use an accessible, labeled year selection with an explicit value and keyboard operation; derive allowed years from a current product rule. | A learner relying on keyboard or assistive technology may be unable to choose or understand the selection. Verify accessible name/value, arrow or native select behavior, boundaries and whether a default should count as consent. |
| P1 | Six promise beats disable advancing while each narration plays (`commitment-experience.tsx:250-266`); no skip for a stuck loading/playing state is visible. | Allow a learner to continue after reading, with playback and replay optional; keep the copy and rare character moment. | First value depends on audio duration and recovery from stalled playback. Reproduce with slow/blocked media and silent mode, and check Back/Next, replay and signature without duplicated audio. |
| P2 | First Home opens with a modal mood prompt and a 34% “sleepy” battery, while Today is red at 0/3. | Consider a neutral new-learner state and defer optional check-in until after a first useful activity. | The initial impression suggests failure or debt before the learner has had an opportunity to act. Validate against actual battery policy and user research. |
| P2 | A reader visually covers its feed while the snapshot still reports feed controls; its card acts as a button containing other buttons (`reading-card.tsx:121-140`). | Verify focus and screen reader behavior; if the feed is inaccessible visually while reading, make it inert and use a clear, nonnested interactive structure for cards. | The visual and accessibility hierarchies may disagree. Acceptance requires real keyboard Tab/Shift-Tab and screen-reader checks, not just DOM inspection. |
| P2 | Settings shows the test email twice in its summary, while the selected name Alex is below, and its fixed mobile footer consumes significant space (`settings-dialog.tsx:274`, mobile observation). | Display the learner's chosen name once and email once; prioritize the settings content and reserve less fixed height where possible. | Preserve context and usable space without changing account identity or save semantics. Verify long names, email truncation, scrolling and unsaved changes. |
| P2 | Reading cards animate entry y=20, exit x=-100 and hover scale with springs (`reading-card.tsx:121-128`), despite being frequent functional navigation. | Trial static entries and color-only hover; retain only transition that explains a removal, with reduced-motion handling. | A frequent reading list should be immediately scannable. No runtime frame-rate claim has been established; compare repeated navigation, hover and deletion before finalizing. |

No product files were modified in this follow-up. No tests, performance profiling, real-device or assistive-technology tests were run. Remaining flows include full practice completion and all task types, term create/edit/delete/favorite, imported readings, Reading Lab, roleplay, coaching/voice, examinations, schedule editing, notifications, responsive dark mode and systematic reduced-motion behavior. They are not represented as passed.

The hotel phrase-gathering operation subsequently returned eight bilingual words and phrases, with explicit choices to save or practice without saving. Choosing practice without saving led to a receptionist prompt; I typed “Sì, ho una prenotazione a nome di Alex.” on desktop and received “Per quante notti?” This verifies one generated conversation and roleplay handoff, not all coaching modes. The special-character panel opened and displayed Italian characters; insertion, Escape and reduced-motion behavior were not verified. This test created conversation and reading-completion data for the test learner; it did not enroll the Everyday 1000 Journey or save the generated hotel phrase set.

##### Additional term and examination checks

In Library I opened Add Term, entered `passeggiata`, added the manual meaning `walk`, submitted, received “Term added!”, and searched to find it. This created a Term in the test Learning Profile; it was not deleted. The modal's example is “Bonjour” even in the Italian Learning Profile (`src/domains/vocabulary/ui/add-term-modal.tsx:190`); use a learning-language-appropriate example or a neutral placeholder. The manual path worked, but editing, favoriting and deletion remain unverified.

At `/assessment`, the introduction clearly states 20–25 minutes, sound/microphone and the five skills. I began an examination, typed and saved `ho comprato` for question 1, advanced to question 2, and paused it. The examination remains **paused and unsubmitted** in this test account; do not treat it as a completed assessment. Question 1 says “Choose the verb phrase,” and four blue pill-shaped options look like interactive chips, but clicking `ho comprato` did not enter a value. The accessibility tree exposes them as list items (`src/domains/assessment/ui/exam-task.tsx:425`); typing was required. Either make the choices keyboard-accessible buttons that fill the answer or clearly say “Type the correct phrase” and visually distinguish the word bank. Confirm intent with the assessment contract before changing interaction.

##### Speaking preflight

The desktop “Speak with L2” action opened a dedicated preflight. “Start in L2” was disabled with “Speaking opens Fri 5:00 PM”; “Use my own AI” and a separate information control remained available. The information control explained the copy/talk/return handoff. No microphone permission was requested and no live voice session was started. The earlier Today sheet, on Thu Nov 12, said “Next full session 5:00 PM” without the day; the preflight said Friday. Confirm schedule/time-zone policy and show the day whenever the next session is not today. This is a consistency concern based on two observed labels, not proof that scheduling was incorrect.

#### Continued audit — practice and Term management

A new Smart short session ran through all 10 tasks: free sentence reconstruction (including an explicit Check), multiple-choice recall, audio reveal, audio skip and guided sentence placement. The special-character picker inserted `à` into the audio input; Escape set `aria-expanded=false` after the exit transition. The audio play control changed to Stop audio, but actual audible playback could not be heard or evaluated through this automation. Reveal and skip both advanced. The final screen showed four Terms “Moved forward” and `appena` “Keeping close”; it clearly linked outcomes to what will return sooner (`audit-evidence/08-practice-completion.png`). Returning to Library showed the reviewed `passeggiata` as “Struggling · 1 reviews” despite two correct recall responses and the completion screen's “Moved forward” L0→1. This is consistent with its level label in code, but is a confusing learner-facing classification: a first successful review should not appear to diagnose struggle without context. Also fix singular “1 reviews”. Verify product policy before relabeling status.

For the manually created test Term `passeggiata`, I opened details, marked it favorite, added a note, saved, returned to Library, and confirmed it appeared under Favorites. I then deleted this test-created Term using the confirmation; the browser returned to Library. Thus it no longer remains as test data (the previous note that it was retained is historical). In the detail accessibility tree, the term and notes textboxes, the top-right delete icon and the two meaning icons had no accessible names; visible nearby headings do not automatically label inputs. Source: inspect `src/domains/vocabulary/ui/term-detail-page.tsx` and its meaning editor; verify actual rendered labels and name destructive controls. The Delete confirmation named the operation and warned it cannot be undone. The previously observed initial seeded Terms and review outcomes remain in the test profile.

#### Continuation — November 12, later session

T3 snapshot calls initially timed out. The existing Next dev server then stopped serving requests (direct `curl` timed out); it was consuming CPU and ignored SIGTERM, so I stopped that process and restarted the repo's prescribed `make dev` with Portless. This was a development-server recovery, not a product-code change. The test session persisted. To access coach-only paths I edited the test profile's coach schedule to Monday and Wednesday evening plus Thursday noon and afternoon, and turned appointment reminders off. This is persistent test-account state; it replaces the earlier Friday appointment.

The pasted text import created “Una domenica al mercato,” opened automatically, and persisted under My Imports. I renamed it “Una mattina al mercato,” bookmarked it, confirmed it under Bookmarks, opened and completed it, and used Delete; it disappeared from My Imports. Delete did not show a confirmation during this pass. In the source, `src/domains/reading/ui/reading-card.tsx:62-69` calls a soft-delete mutation directly; verify actual recovery and discoverability before prescribing a confirmation. The reader's intro said “1 paragraphs.” I observed the reader open after a rename interaction. My earlier diagnosis that the input keydown bubbled to the card was incorrect: `reading-card.tsx:87,101-103,153-155` guards editing and stops propagation. The exact cause is unresolved. Separately, the card keyboard handler may intercept Enter/Space from nested controls when not editing; reproduce with a physical keyboard and scope activation appropriately if confirmed. I deleted only this audit-created import. The earlier generated reading remains completed and archived.

Editing the schedule provided labeled grid buttons, a review of all selections, and an explicit reminder switch. Once current Thursday slots were saved, the header's New chat and the practice mode cards appeared. This confirms the schedule gate's practical effect; a learner who is not in a scheduled window may not see those choices at all. The distinction between limited chat and full activity availability should be clear before the learner commits to times.

##### Reading Lab, roleplay, and examination continuation

Reading Lab: chose Dialogue → Travel & Navigation → Short → Adaptive. It generated “La strada per l’hotel” after a visible multi-stage wait of roughly a minute (not instrumented). The bilingual orientation made the purpose clear, and Start reading opened the generated piece in the conversation. Show translation displayed paragraph-aligned English text. Mark as read opened an optional comprehension reflection with four named choices; selecting “A few gaps” and Done returned Home. The generated dialogue and reflection now remain in the test profile. Audio playback quality and all configuration combinations were not checked.

Roleplay: chose situation → Food → “Not My Dish” → Adaptive → auto people → review → start. The five-step progress indicator and final summary make the choices legible, but five setup screens plus generation delay is considerable friction for a frequent activity; retain the detailed path for those who want it while testing a useful one-action default/previous setup. The Food screen extends to the bottom of a 1280×800 viewport, where the persistent dock overlaps the lower region; inspect other heights and keyboard scrolling before proposing a layout fix. “Building your moment” provided the selected summary but disabled Back while waiting; the Home dock remained available. Generation produced a specific cold-pasta restaurant scene and a relevant opening turn. “Help me start” generated four bilingual, action-labeled alternatives; choosing one populated the composer rather than sending immediately, preserving learner control. I sent the first phrase; the conversation proceeded. This is a useful example of motion/loading serving state and helpful scaffolding; the long wait should remain interruptible and explain recovery if it fails.

Examination: the paused assessment resumed with the previously saved answer. After pausing at 0:26 in the earlier session and resuming after approximately 43 minutes, the displayed timer jumped to about 43:26, then reached 46:58; `src/domains/assessment/ui/examination.tsx:159-164` computes from the original wall-clock start without subtracting the pause. Reproduce by starting, pausing for a known interval and resuming. Either freeze accumulated active time during pauses or label it as elapsed wall time if that is intentional; test reload and multiple pauses. Language, reading, listening, writing and speaking sections opened; listening playback count advanced, but audible output was not verified. A written response saved. Record response returned a microphone permission denied error in this environment, so actual speaking capture was not verified. The interface said “Saved” on a blank speaking item, which can read as though an answer exists; distinguish saved navigation from recorded response.

I advanced to the final task and intentionally submitted a partial test. The confirmation explicitly warned that 12 tasks were incomplete, that level and progress would not change, and that the next check was in seven days. The returned result showed 91/100 based only on one Language item and one Writing item, with the three other sections unassessed, and explicitly said the level remained unchanged. Review answers correctly listed unassessed items. The partial result is honest in supporting text, but the large overall 91 may overstate confidence when only two items were scored; consider leading with “Partial result” and assessed count, or hiding the overall composite below a minimum evidence threshold. The test account now has a partial assessment and cannot take another until November 19; the earlier paused/unsubmitted description above is historical.

The roleplay character replied coherently to the selected phrase. Finish after one turn produced an eventual 7/10 review with separate understanding, outcome, naturalness, conversation pace, and reusable phrases; it noted the learner had not answered the final question. The explicit assessment dimensions and concrete retry phrase are helpful. Its headline said “The goal was met” even while the detailed feedback said the waiting-time part was missing; consider making partial completion unmistakable. Generated roleplay and review remain in the test profile.

Learn with L2 → Language essentials → Everyday needs → Completed events → Lesson → Start lesson showed “Starting completed events”, then returned to the Home welcome instead of visibly opening the lesson. Session history contained the newly created Guided Learning session, and opening it showed a clear initial diagnostic question; I sent “Ieri ho visitato un museo.” This may be a session handoff race or a consequence of the second browser tab sharing state; reproduce in a single fresh tab before calling it a confirmed defect. Separately, the four-stage setup repeats a review screen even for the preselected lesson; evaluate a direct launch from the chapter and keep detail available as needed. Starting the lesson created a Guided Learning session in the test profile.

Motion system code inspection: `src/app/globals.css:354-363` suppresses CSS animation and transition durations for reduced motion, while JS-driven Framer Motion has component-by-component branches. Examples with explicit handling include practice mode selection and the persistent companion; `src/shell/navigation-dock.tsx:56-60,97-103,125-129` still defines JS-driven entry, badge scale and shared active-indicator layout motion without a local reduced-motion branch. This is a source-level coverage concern, not proof of an observed violation: exercise OS reduced-motion in a browser and inspect these specific transitions. The dock's active marker can communicate navigation continuity, while entry/badge motion is a low-value candidate for removal. Do not assume CSS duration overrides disable Web Animations or JS animation.

Describe a Scene → Surprise me generated an illustrated “Museum Courtyard Meeting” with an image-specific alt description, then asked in Italian what two people were doing. At 1280×800, a thumbnail stays visible alongside the conversation and can be expanded; this is a strong spatial aid. A response about the map led to a relevant question about the third person, then one about the bicycle. The Finish button is disabled at 0/10 and 1/10; `src/domains/scene-description/policy.ts:1-9` requires ten coach turns, and `coach-workspace.tsx:3232-3255` puts the explanation in a tooltip on that disabled button. This is a long mandatory commitment before a review and the reason may be inaccessible to keyboard/touch users. Make the minimum explicit before starting and consider allowing a shorter, honestly labeled partial review. Continue testing the flow before deciding whether the ten-turn threshold has pedagogical justification.

Completed Describe a Scene through ten turns. The coach followed the learner's actual statements, moved from concrete objects to a plausible hypothesis and connected language, and Finish then became available. The generated 8.3/10 review gave specific observations, a next step, and five bilingual phrases, with retry/new scene/chat actions. These parts worked in this single run. The ten-turn requirement was not stated during setup; after ten turns the numeric counter disappeared. In a 390×844 CSS viewport the document width was 390px with no page-level horizontal overflow in the review; this alone is not a complete mobile interaction or device test. The scene and review persist on the test account. Mobile Home inbox showed the three unread personalized reading titles with summaries and View all navigated to `/feed`.

Keyboard reproduction of the reader layering concern, at 390×844: in `/feed`, opened “Una passeggiata verso San Luca”; its intro covered the feed. Focus remained on the underlying card (`role=button`), and one Tab moved to the card's underlying “Rename” button at x=273,y=216. The feed was neither inert nor `aria-hidden`, and the reader exposed no dialog role. This is a confirmed keyboard focus leak, not just an accessibility-tree suspicion. Reproduce with pointer open then Tab; fix by making the covered feed inert and deliberately moving/restoring focus to the reader, or by using an appropriate dialog/screen pattern. Verify Tab and Shift+Tab, Escape/back and screen readers. Visible mobile card controls measured 32×32 for rename and 40×40 for bookmark/delete, below the 44px touch target used elsewhere; increase the hit area without forcing larger icons, and check overlaps.

Mobile Add time: the four-step sheet exposed duration (20 minutes suggested), listening attention, comprehension, and optional source/topics/note. I chose 20 minutes, Casual, The gist and saved. A “20 min of Italian added” confirmation with Undo appeared; an attempted Undo occurred after the transient confirmation had disappeared, so its effect is not established. The test account may retain this synthetic outside activity; check history before drawing conclusions from its progress. The steps clearly distinguish attention and comprehension, but the workflow implicitly assumes listening without first asking what activity is being logged, and a four-step commitment for a quick log deserves usability testing. Reader Escape did not close the intro during the focus-leak test; the visible back/title button did return to the feed. Its top-right bookmark control had no accessible name in the inspected DOM; name it and expose saved state.

Dark-mode settings were saved and inspected at 390×844; the theme selector, blue selected controls and mobile Library were legible in this brief visual pass (`audit-evidence/09-mobile-dark-settings.png`, `audit-evidence/10-mobile-dark-library.png`). Light mode was then selected and saved again. These are visual observations, not measured contrast compliance or complete dark-mode coverage. The mobile Library screen uses “Phrase bank” as its header, “Library” for the dock, “Search terms…” for its field and a Term detail elsewhere; “phrase bank” may imply phrases only, whereas the catalog contains individual words as well. Pick and consistently use the canonical product name, retaining descriptive help where useful. The animated companion visibly travels across the Home content during dock navigation; it has expressive character, but on repeat navigation can cross text and extend the transition. Compare keeping it for a first/occasional meaningful moment against a quiet immediate navigation on frequent repeat and keyboard use; do not claim timing or performance without measuring.

Settings' Voice tab exposes the semantic sound palette preview, voice selection, speed and cached pronunciation count/size; Language Workspace explains that each language has separate profile, history and settings. Neither actual sound quality nor cache clearing was tested. Capture opens a concise choice between capturing a term and adding a reading; the separate term and text import flows were exercised earlier.

Everyday 1000: opened the invitation from Learning progress. It explains ten useful words daily and unlocking the next set after practice. Starting it created an enrollment, introduced ten terms and added a fourth Today activity, then offered Practice my first 10 or start later. Practice opened a 20-task session for `la, di, e, che, il, in, a, non, per, un`; I assembled “Che cosa vuoi mangiare?” correctly and saw supportive feedback. The longer Journey practice remains in progress after task 1/20; this is not evidence of full Journey completion or next-day unlocking. Profile now has the Everyday 1000 enrollment and ten introduced terms. After partial examination submission, its setup displayed “Next check: Nov 19” with Begin disabled once data loaded, matching the seven-day cooldown.

“Your day, in Italian” invitation described a 5–10 minute conversation once or twice daily and a 30-day goal over 90 days, with time off permitted. Starting it added a fifth Today activity and opened Catch-up. I sent “Oggi sto studiando italiano e poi vado al mercato”; L2 responded in context asking what I wanted to buy. The test account is now enrolled in this Journey and has a started conversation; its long-term cadence and completion are not tested. This later test changes the historical statement above that the Everyday 1000 Journey had not been enrolled.

The browser's video recording host reported “No preview automation host is available for recordingStop”; after status showed available, a retry hung and was terminated. Intermittent snapshot timeouts continued, though in-page DOM evaluation and the second T3 tab still worked. No video, frame timing, frame rate, or runtime reduced-motion trace was obtained. The companion flight and page transitions were visually observed, but animation performance and interruptibility remain unmeasured.

With the schedule gate open, Speak with L2 → Start in L2 requested microphone access and showed “Couldn’t start speaking. Microphone access is off. Allow it in your browser settings, then try again.” Back to Chat was available. This is a clear denied-permission state; actual microphone capture, conversational audio, interruption and reconnect remain untested because the browser denied permission. Consider offering a direct retry after permissions are changed rather than requiring a return and re-entry, after testing browser behavior.

The language switcher showed the active Italian profile and German, Spanish and French as “Set up.” Selecting German opened a separate, clearly labeled German-level onboarding with Cancel setup. Cancel returned Home to Italian without completing another profile. This verifies the setup/cancel path only, not a completed second-language profile or switching between established profiles.


PDF import: generated a one-page, two-sentence disposable Italian PDF at `/tmp/l2-audit-reading.pdf`, selected PDF → Choose PDF → Prepare reading. The app displayed stages and an estimated 1–2 minute wait, then automatically opened “Una giornata al mercato” with two paragraphs. Start Reading showed the original first sentence. I returned and deleted the audit-created import; My Imports again displayed its empty state. This proves one simple text-based PDF path, not scanned PDFs, multi-page order, 20-page boundaries or photo import. The staged loading copy provides a useful explanation for a potentially long wait.

#### Consolidated next actions for a future agent

These are audit recommendations, not implemented changes. Investigate product intent before changing pedagogical or scoring policy.

| Priority | Observed issue and evidence | Recommended result and check |
| --- | --- | --- |
| P1 | Reader focus remains on the underlying card and Tab focuses its Rename action while the reading intro covers the feed. | Give the reading surface an appropriate accessible screen/dialog model, isolate the background and return focus to the initiating card. Test keyboard and screen reader in both desktop and mobile layouts. |
| P1 | Mobile active chat's composer allocates ~75px to the textarea at 390px. | Full-width writing row with reachable actions; test editing, sending, virtual keyboard, special characters and help. |
| P1 | Onboarding birth-year wheel has no usable accessible value; promise progression waits for narration. | Provide an accessible explicit year choice and let learners continue independently of narration playback. Test blocked audio, keyboard and saved values. |
| P1 | Paused examination resumes with wall time counted; source computes time from original start. | Define and show active versus elapsed time consistently, then test repeated pauses and reloads. |
| P2 | Reading and Term card keyboard handlers can receive Enter/Space from nested controls; the observed rename-to-reader transition has not been explained. | Reproduce each nested action and the rename flow with a physical keyboard. Scope parent activation and separate controls if confirmed. |
| P2 | Scene Finish stays disabled until ten coach turns, without advance explanation; partial assessment leads with a 91/100 aggregate based on two answers. | Make the commitment and evidence limits understandable before action; consider partial review without implying mastery. Confirm pedagogical rules with the product owner. |
| P2 | First Home shows low battery/negative progress and requests mood immediately; promise, multi-screen setup and repeated pre-start reviews add delay. | Test a neutral newcomer state and a fast default path that reveals detail when useful; measure activation before removing personalization. |
| P2 | Term detail inputs and several icon controls have no accessible names; mobile reading controls measured 32–40px. | Connect labels, name and expose state of icon controls, expand effective hit areas, and verify with assistive technology. |
| P2 | Settings header repeats email, while navigation says Library, header says Phrase bank and data is named Terms. | Use the learner name and email distinctly and reconcile names with product vocabulary. Verify long names and narrow layouts. |
| P2 | CSS reduced-motion suppression coexists with JS-driven motion that lacks local handling (character keyboard, action dock, navigation dock, some list layout). | Run with the OS preference and remove unnecessary movement/layout animation; retain state changes and concise feedback. Add targeted regression checks at shared boundaries. |
| P3 | Recurrent lists, hover scale and companion flight may add movement without communicating a new state; several controls use broad `transition-all`. | Compare frequent, repeated actions with static/color feedback and reserve spatial animation for meaningful transitions. Profile only if there is evidence of jank. |
| P3 | Roleplay feedback said the goal was met despite an identified unfinished part; the guided lesson initially returned to Home until opened from history. | Make partial outcomes clear and reproduce lesson handoff in a fresh single tab before diagnosing it. |

**Keep:** understandable practice feedback; explicit assessment partial-result and cooldown messaging; context-sensitive roleplay and scene help; paragraph-aligned reading translation; saved conversation recovery in history; reduced-motion handling already present in some shared setup and companion components; theme preview and intentional mobile-specific composer on the welcome state. Preserve the expressive visual identity while fixing access and repetitive friction.


Photo import: created a clean 1000×400 PNG containing the same Italian sample, chose Photos, uploaded it, and prepared a reading. The selected state said “1 photo selected” but also “1 photos · 346 KB” (pluralization inconsistency). The generated “Una giornata al mercato” opened with the original first sentence. I deleted the audit-created import and confirmed My Imports returned to its empty state. This tests one clean synthetic image, not camera permission, photographs, poor lighting, multiple-image order or extraction accuracy on difficult material.

<!-- END SOURCE 2026-11-12-ui-motion-audit.md -->


## Appendix B — Independent Claude Opus 5.5 source review

Source: `2026-11-12-opus-independent-review.md`. **Reading note:** Original source-only review. B5 is retracted; B2 applies to ordinary Terms; B16 stretching was not observed. Reduced-motion coverage and approximate contrast require the qualifications above.

<!-- BEGIN SOURCE 2026-11-12-opus-independent-review.md -->

### Independent code review — Claude Opus 5.5

**Parent review note:** This is the reviewer’s unedited result, including hypotheses and proposed changes. Its B5 assertion that the main chat lacks a log is contradicted by the installed `@shadcn/react/message-scroller` primitive, which supplies `role="log"`; actual announcements still need testing. Its B2 description of deletion applies to ordinary Terms; Everyday 1000 Terms are archived. Refer to the main audit for current caveats. The evidence requests in section D have not yet been performed.

I've finished the independent review. I read the source and the existing audit only: no browser, no live app, no code or audit files changed.

**Overall:** the audit holds up and most of its findings check out against the source. I found two places where it misdiagnoses the cause, and it misses several issues that are more serious than some it ranks P1. These are mainly keyboard bugs in nested controls, deleting Terms without confirmation, raw per-language colours on the main Send button, missing `lang` tags in a language-learning app, and the reason reduced motion fails across the app.

Labels: **[Fact]** = shown by source · **[Hyp]** = likely from source, needs runtime confirmation · **[Opinion]** = design judgement.

---

#### A. Corrections to the audit

1. **Reading rename + Enter (audit P1 #6): the stated cause doesn't match the source.** In `reading-card.tsx:101-103`, `saveTitle` calls `e.stopPropagation()` before its first `await`. The card handler also returns early while editing (`:87`). So the input's Enter can't reach the card. The reader opening after Enter needs another explanation; see live check L1. The real bug is broader (finding B1).
2. **Reduced motion is now confirmed, not suspected.** The installed `framer-motion` sets `reducedMotion: "never"` by default (`node_modules/framer-motion/dist/es/context/MotionConfigContext.mjs:10`). Nothing in `src` uses `MotionConfig`. So `globals.css:354-363` does nothing to JS animations. 36 of the 89 files that use framer-motion have no reduced-motion handling at all.
3. **"Hover should not stick on touch" is mostly already handled.** Tailwind 4.3 only applies `hover:` on devices that support hover, and Motion's `whileHover` ignores touch. Drop it as a touch issue. The "restless surface" opinion still stands.
4. **Onboarding "old content faded almost completely" has a source cause.** `onboarding-page.tsx:494` uses `AnimatePresence mode="wait"`: a 220ms exit followed by a 220ms entry is about 440ms, over DESIGN's 300ms limit. Also, `exit` reads `direction` from an inline closure (`:498-500`). `custom` is set on the child but not on `AnimatePresence`, so the exiting step keeps the old direction. Backward steps can therefore exit as if moving forward, which DESIGN.md:361 forbids. **[Fact; how visible it is: Hyp]**
5. **The 40px mobile targets are system-wide, not one component.** `ICON_BUTTON` in `src/constants/ui.ts:9` is `size-10` (40px), and the shared `Button` `icon` size is 36px (`button.tsx:31`). Fix the constant, not each screen.
6. **Some of the audit's motion advice conflicts with DESIGN.md.** DESIGN.md:360 names "Library changes: term rows settle" as a signature moment, which conflicts with the audit's advice to remove Library layout motion. DESIGN.md:358 (Home arrival stagger) conflicts with DESIGN.md:246 (no motion on first render). Decide which wins and update DESIGN.md first.

---

#### B. New or under-ranked findings, in priority order

##### P1

**B1. Enter/Space on buttons inside Reading and Term cards opens the card instead. [Fact; Hyp only for exact browser behaviour]**
- `reading-card.tsx:86-93,133`: the card's `onKeyDown` calls `preventDefault()` and opens the reading for any Enter/Space that bubbles up from inside it. Bookmark (`:216`), Delete (`:278`), Restore (`:269`) and Rename (`:170`) only stop *click* propagation, not keydown. For keyboard users, those keys open the reader and the action never runs.
- `term-card.tsx:157-166` has the same bug, and it's worse:
  - The Library's "Add label" input (`:219-238`) sits inside `role="link"`. Typing a space is blocked and opens the Term.
  - Enter navigates away instead of submitting the label form.
  - The TTS and "Talk with L2" buttons (`:241-252`) are affected too.
- **Fix:** handle the key only when `e.target === e.currentTarget`. Better: stop nesting controls inside the card. Make the title the link or button, and put the other controls next to it rather than inside.

**B2. Swiping a Term in the Library permanently deletes it, with no confirmation and no Undo. [Fact]**
- `term-card.tsx:82-87` → `term-list.tsx:196-206` → `convex/domains/vocabulary/interface.ts:359-369`, which calls `ctx.db.delete`. The Term's review history goes with it.
- Term detail asks for confirmation ("cannot be undone"). Reading delete is a soft delete with no confirmation and no Undo, yet plays the *success* sound (`reading-card.tsx:60-67`). The only Undo in the app is Add time (`outside-l2-activity.tsx:343`), on Sonner's default ~4s toast.
- **Fix:** one rule for destructive actions:
  - Soft-deletable items: act immediately, show an Undo toast for about 8–10s.
  - Hard deletes: confirm first.
  - Either way: give the Library swipe a confirmation or an Undo toast.

**B3. The main Send and recording buttons use per-language raw colours, not the learner's chosen accent. [Fact; contrast figures are approximate]**
- `coach-workspace.tsx:3543,3565` use `langConfig.primaryColor` from `learning-profile/languages.ts:19-44`:
  - Italian = `bg-red-500` (red is the destructive role).
  - German = `bg-amber-500 text-white`, about 2.2:1 contrast.
  - Spanish = `bg-orange-500`, about 2.8:1.
- That breaks the One Accent Rule and "Never use raw palette colour utilities" (DESIGN.md:148,156). The amber and orange icons fall below the 3:1 non-text contrast minimum.
- **Fix:** use `bg-primary text-primary-foreground`, and delete `primaryColor`, `voiceColor` and `gradient` if nothing else uses them.

**B4. Target-language text has no `lang` attribute in the core surfaces. [Fact; screen-reader and spellcheck effects: Hyp]**
- `lang` appears only in assessment, `adaptive-text.tsx`, onboarding archetypes, chat greeting and landing. It's missing from:
  - reader paragraphs (`reader.tsx`)
  - term cards and Term detail inputs
  - practice task text
  - the composer textarea (`coach-workspace.tsx:3488`)
  - roleplay and scene text
- With `<html lang="en">`, VoiceOver and NVDA read Italian with English pronunciation, and browser spellcheck and hyphenation treat it as English.
- **Fix:** reuse the `adaptive-text.tsx` `languageTag` pattern on content that is entirely in the learning language: reading body, terms, practice prompts, and the composer textarea when replying in the learning language. Don't tag mixed-language AI messages as a whole.

**B5. L2's replies in the main chat are not announced to screen readers. [Fact; runtime: Hyp]**
- `coach-workspace.tsx` and `message-scroller.tsx` have no `role="log"` or `aria-live`. The floating coach does (`omnipresent-coach.tsx:603`).
- The typing indicator's `aria-label="Thinking"` is on a plain `div` with no role (`coach-message.tsx:268`), so screen readers ignore it.
- **Fix:** put `role="log" aria-live="polite"` on the transcript, matching the floating coach.

**B6. The composer textarea is disabled during every send. [Fact; keyboard effect: Hyp]**
- `coach-workspace.tsx:3507`: `disabled={isProcessing || isSending || isLoadingSession}`. Disabling a focused field blurs it, which probably closes the phone keyboard after every message.
- DESIGN.md:393 says the composer "remains available for drafting while L2 responds."
- **Fix:** keep the textarea enabled and gate only Send.

**Add to the audit's P1 list:** the reader fix should go further. The reader is a plain `fixed inset-0 z-50` overlay (`reader.tsx:97-101`) with:
- no Escape handling,
- no history entry, so phone Back leaves `/feed` instead of closing the reading,
- an unnamed bookmark button (`:181`).

Rendering it as a full-screen Radix `Dialog` fixes focus trapping, hiding the background, Escape and focus return in one change. `feed-page.tsx:173` already reads `?reading=`, so pushing that param when a reading opens would make Back work.

##### P2

- **B7. One app-wide reduced-motion fix.** Add `<MotionConfig reducedMotion="user">` in `layout.tsx`. It makes x/y/scale/rotate/width/height and layout animations instant and keeps opacity (`motion-dom/.../visual-element-target.mjs:84-85`, `create-projection-node.mjs:329`). **Caveat [Fact]:** it doesn't cover animations of a raw `transform` string (90 places in 25 files, e.g. `term-list.tsx:419`, `navigation-dock.tsx:100`, `language-character-keyboard.tsx:80`, `onboarding-page.tsx:498`). Branch those explicitly. Endless JS loops without reduced-motion handling: the age-step pulse (`age-step.tsx:101`) and the getting-ready caret blink.
- **B8. Mood check-in can interrupt a task.** It opens on any signed-in route except the public ones and `/assessment` (`daily-mood-check-in.tsx:50-57,253`), so `/practice`, the `/feed` reader and `/term/:id` qualify. It also runs endless decorative loops (`:135-145`), against DESIGN's Frequency Rule. Limit the automatic open to Home. **[Fact; Hyp for deep-link entry]**
- **B9. The floating companion sits above shared dialogs.** The draggable companion is `z-[60]` with `pointer-events-auto` (`draggable-l2-companion.tsx:217,242`); the flight layer is `z-[70]`. Shared Dialogs are `z-50`. On non-Home routes the face probably shows above modal backdrops and stays clickable, and tapping it may dismiss the dialog. The z-index scale is also ad hoc: 60 → 260, with `settings-dialog.tsx:237` at 151–153 to beat the header sheet. **[Hyp]**
  - **Fix:** a small documented layer scale, and hide the companion while a modal is open.
- **B10. Mobile bottom sheets are copy-pasted and animate the wrong way.** Five dialogs restyle `DialogContent` into bottom sheets with nearly identical long class strings: daily-mood, quick-capture, import-reading, settings, schedule-review. They keep the centred `zoom-in-95` animation instead of DESIGN.md:214's "rise with translateY + `--ease-drawer` 280ms". Only `chat-home-header.tsx` does it properly.
  - **Fix:** one `Sheet` variant in `src/components/ui/` (shadcn `sheet`).
- **B11. Blocking `alert()` for microphone and transcription errors** (`coach-workspace.tsx:1609,1639,1651`). Every other error uses a toast and the gentle-warning sound. Replace these to match.
- **B12. Navigation dock.**
  - [Fact] It uses `<button onClick={router.push}>` rather than links inside a `<nav>`: no prefetch, no open-in-new-tab (`navigation-dock.tsx:109-119`).
  - [Fact] `aria-label` replaces the unread count, so screen readers never hear it.
  - [Fact] The badge escalates to `bg-amber-500 text-white` (about 2.2:1 at 10px) and then destructive red with an orange ring (`:44-53`). That's raw colour, and pressure the "no streak pressure / shame" rule (DESIGN.md:385) forbids.
  - [Fact] There's no active item on `/term/:id` or `/practice`.
- **B13. Term status colours.**
  - [Fact] The same status scale is defined twice, as hex in `level-progress-ring.tsx:10-16` and Tailwind classes in `level-badge.tsx:12-18`.
  - [Fact] The status text in `term-card.tsx:259` uses the ring hex as text colour. "Practice" `#eab308` is about 2:1 and "New", "Struggling" and "Confident" are about 2.5–2.8:1, at 12px.
  - [Fact; dark-mode appearance: Hyp] The ring track is hard-coded `#e2e8f0` (`:41`), which won't adapt to dark mode.
  - [Fact] `{n} reviews` doesn't handle the singular (`:264`).
  - **Fix:** semantic tokens and one status map.
- **B14. Writing help uses raw amber instead of the existing tokens** (`production-assistance-view.tsx:95,115,239,330,335`). The `learning-warning` tokens exist for exactly this.
- **B15. Practice and the examination behave differently.** After each Practice task, focus isn't moved (only `audio-recall-task.tsx:115` focuses anything), so keyboard users probably fall back to the top of the page. The examination already moves focus to the heading on each question (`examination.tsx:165-167`); reuse that pattern. **[Fact; runtime: Hyp]**

##### P3

- **B16.**
  - **No shared JS motion constants.** The easing curve is pasted inline 75 times, and durations have drifted (0.13, 0.36, 0.45, 0.48, …). `practice/ui/practice-motion.ts` is already a local version; promoting it beats adding a new abstraction. **[Fact]**
  - **Chat bubbles use full `layout`, not `"position"`** (`coach-message.tsx:255`). The loading-to-message size change probably stretches the text for 280ms, the effect DESIGN.md avoids for trigger morphs. **[Hyp]**
- **B17.**
  - **Font variables point at Geist, which is never loaded.** `--font-sans`/`--font-mono` use `--font-geist-*` (`globals.css:27-28`); `font-mono` code in Markdown falls back to Inter.
  - **Theme colour meta is fixed light** `#f4f8fc` (`layout.tsx:56`).
  - **Two spinner glyphs:** `Spinner` (LoaderIcon, used once) vs `Loader2` in 31 files.
  - **Sub-token text sizes:** 88 uses of `text-[10px]`/`text-[11px]`, below DESIGN's 12px label token.
- **B18. Character keyboard** (`language-character-keyboard.tsx`):
  - [Fact] No capitals, so no Ä/Ö/Ü/À/É/Ñ for German nouns or sentence starts.
  - [Fact; nested-dialog effect: Hyp] Escape is caught at document level without stopping propagation (`:44-46`), so inside a Radix dialog it probably closes both.
- **B19. Age wheel fights scrolling.** `age-step.tsx:21-28` sets `scrollTop` on every `value` change, and `value` changes during scroll (`:30-41`). That probably cancels momentum scrolling on iOS. Supports replacing it with a native `<select>` or number input. **[Hyp]**
- **B20. Reduced motion also mutes all UI sound** (`sensory-ui/config/provider.tsx:132`). It's documented, but motion sensitivity isn't a sound preference, and there's already a global sound control. Product decision. **[Opinion]**
- **B21. The red 0/3 Today capsule is your explicit request** (`activity-island.tsx:79-84`, comment "Explicit user-requested status palette"). It still conflicts with DESIGN's semantic-colour rules and the audit's first-run concern. I'm flagging the conflict, not overriding your call. **[Fact + Opinion]**
- **B22. DESIGN.md has drifted.** At 440 lines, much of it feature specs (Partners, Planning), when AGENTS.md says to keep feature inventories out. It also contradicts itself:
  - :280 (desktop strip; no strip on phones) vs :212/:406 and `chat-learning-actions.tsx` (row shown on mobile).
  - :130 "Quiet Ink default primary" vs :106 "Blue is the default accent".
  - :374 "<300ms" vs the 420ms companion flight (`companion-flight.ts:10`) and the 0.5s practice spring.
  - :122 Frequency Rule vs :417's 7-second repeating invitation wave.

  Split it into system rules and feature specs before these get worse. **[Fact + Opinion]**

---

#### C. Keep

- Shared `Dialog`/`Dropdown` timing and anchoring.
- Button press feedback (`button.tsx:10`, with reduced-motion handling).
- `ICON_BUTTON`'s `motion-reduce` handling.
- `TriggerMorph`.
- Practice's resolved-state hold (650/450ms).
- The landing page's thorough reduced-motion branches.
- Activity island and companion flight reduced-motion handling.
- The examination's focus-to-heading pattern and its `lang` tagging.
- The `adaptive-text` `languageTag` helper.
- The live region in `omnipresent-coach`.
- `ThemeProvider disableTransitionOnChange`.
- The CSS duration/easing tokens.
- The Sensory roles system.

Keep the expressive moments (onboarding promise, getting-ready, first practice completion), but remove the gating.

---

#### D. Live checks needed

| # | Question | How to reproduce / what to record |
|---|---|---|
| L1 | Why did rename + Enter open the reader? | `/feed`, real keyboard: Tab to Rename, press Enter, type a new title, press Enter. Then try clicking Rename instead and pressing Enter in the input. Log `event.target` of the keydown reaching the card. |
| L2 | B1 effect | Tab to a reading card's Bookmark and press Enter, then Space. Does it bookmark, or open the reader? Same for Delete. In Library: focus "Add label", type `a b`, press Enter. |
| L3 | B2 | In Library, swipe a test Term left and tap the trash. Is there any confirmation or Undo? Is it gone after reload? |
| L4 | B6 | Real iPhone and Android at 390px: send a chat message. Does the keyboard close, and does focus come back after the reply? |
| L5 | B5 | VoiceOver (macOS + iOS): send a message. Is L2's reply announced? |
| L6 | B4 | VoiceOver: open a reading and read a paragraph. Italian or English pronunciation? Desktop Chrome: type `perché sono` in the composer. English spellcheck underlines? |
| L7 | B7 | Turn on OS Reduce Motion. Open/close the character keyboard; open the coach action dock; change onboarding steps; filter Library; visit Feed. Record any movement (slow-mo video). |
| L8 | Onboarding direction (A4) | Go forward 3 steps, then Back. Record at 0.25× and note which way the outgoing step moves, and total time. |
| L9 | B9 | Desktop, `/library` with the companion visible: open Add Term. Is the face above the backdrop? Click it: does the dialog close? |
| L10 | B8 | Clear today's mood. Open `/practice` directly as the first route of the day. Does the mood dialog cover practice? |
| L11 | B10 | 390px: open Capture, Add reading and Settings. Do they rise from the bottom or zoom from the centre? |
| L12 | Toasts vs dock | 390px: favourite a Term, then trigger Add time. Does the toast cover the dock or composer? How long does Undo stay? |
| L13 | B13 | Dark mode in Library: is the ring track a bright line? Measure the "Practice"/"New" label contrast. |
| L14 | B3 | German and Spanish profiles: screenshot Send and recording-mic; measure icon contrast. |
| L15 | Focus ring visibility | Tab through Home in the blue theme, light and dark. Measure the `ring/50` and composer `primary/20` contrast against the background. |
| L16 | B16 bubble stretch | Record 0.25× slow-mo as L2's reply replaces the typing dots. Does the text stretch? |
| L17 | B15 | Keyboard-only practice: after Continue, where is focus (`document.activeElement`)? |
| L18 | B19 | Real iOS: flick the birth-year wheel. Does it scroll smoothly or jerk? |

**Suggested fix order:** B1 and B2 first (cheap, and data loss or broken controls). Then B3, B4 and B5 (core screens, small diffs). Then the reader-as-Dialog fix and B7's `MotionConfig` plus the raw-transform branches. Then the audit's composer, birth-year, narration and timer items.

<!-- END SOURCE 2026-11-12-opus-independent-review.md -->


## Appendix C — Complementary browser evidence

Source: `2026-11-12-opus-followup-evidence.md`. **Reading note:** Chronological evidence collection. Later additions resolve some earlier outstanding checks. The desktop video ends before the second reply arrives.

<!-- BEGIN SOURCE 2026-11-12-opus-followup-evidence.md -->

### Complementary evidence for Opus — 2026-11-12

Test account `audit20261112b+clerk_test@example.com`, local `https://l2.localhost`; desktop 1280×800 and emulated mobile 390×844, not real devices. Product code unchanged. Onboarding was entered via German “Set up” on existing Italian profile; setup was cancelled without creating the German profile. Schedule review advanced with reminders off; source `src/domains/learning-profile/ui/onboarding-page.tsx:441-446` stores this as a draft and advances for non-editing onboarding. I did not establish that it changed the existing Italian schedule; the German setup was cancelled. The shared Next dev server stalled repeatedly and was restarted with `make dev`; no app defect is inferred from that development environment failure.

#### Onboarding consistency and motion

Mobile screenshots are in `opus-evidence/onboarding-mobile/01-level.png` through `13-summary.png`, ordered: level; interest areas; reading interests; coach style; life contexts; qualities; expression; rhythm; schedule days; schedule grid; schedule review; audio; summary. This is the second-language setup, so initial name, birth year, language selection, appearance and initial promise are absent. Video `opus-evidence/onboarding-mobile-walkthrough.mp4` records the sequence; some pauses and tool interactions are long, so assess only the transitions themselves. Desktop first two pages and a backward/forward transition are `opus-evidence/onboarding-desktop/` and `opus-evidence/onboarding-desktop-back-forward.mp4`; remaining desktop pages not captured in this pass.

Observed at 390px: title/outer shell remains similar for initial stages, but controls change from full-width emoji/radio cards to topic tiles/search, a single huge horizontal carousel with no visible next-page cue in the first frame, icon cards, illustrated examples, and compact radio forms. Not all variation is bad: each question has distinct content. The schedule flow is a notably different full-screen composition with Exit, face and 1-of-3 progress replacing the prior cancel/progress bar. The floating Continue overlays lower rows at several scroll positions. At schedule review, the Save button overlaps browser-notification explanation at the bottom. Screenshot 13 confirms “1 topics” and daily interests represented only by an icon. Details visible in screenshots are stronger evidence than assumptions about every viewport.

#### Chat transition

`opus-evidence/chat-desktop-two-turns.mp4` records 1280×800: sent “Ciao! Descrivi una passeggiata al mercato in tre brevi frasi.” and “Quali parole utili hai usato?” Two responses returned. During the first in-flight state, the accessibility snapshot showed `Message L2` disabled as well as help controls. Evaluate the actual bubble appearance from video; no claim of stretching has yet been made. Mobile recording attempt hung and was terminated; no real keyboard behavior or screen-reader announcement tested. The existing earlier 390px active-chat screenshot remains `audit-evidence/06-mobile-chat.png`.

#### Keyboard — Opus L2

At `/feed` desktop, focused “Bookmark Una passeggiata verso San Luca” via DOM focus and sent actual preview keyboard Enter. Reader intro opened and the bookmark label remained “Bookmark …”. Returned to feed and repeated with Space: same result. This confirms parent card key activation interferes with the nested Bookmark; focus setup was programmatic, the key events were browser automation, not a physical keyboard. Delete was not exercised due to destructive implications. In `/library`, focused first `Add label` textbox, typed `a`, then pressed Space. Shortly afterward path became `/term/js78t2fnw7ccf1c7rpd2x2ty3x8j20j3`; the input lost focus, confirming Space triggered navigation. No label was submitted. The initial DOM read immediately after key showed the old URL; a subsequent read confirmed navigation, so account for asynchronous routing.

#### Limits and outstanding checks

L1 rename has not been retested. L3 swipe delete has not been exercised; use a disposable newly created Term only. L4–L6 and L18 require real phone / screen reader. L7 OS reduced motion was not yet run. L8 video captured one back/forward pair but direction and timing have not been measured; assess video. L9–L17 remain untested in this pass unless evidence is added below. The server preview snapshot/recording host intermittently timed out; text/DOM evaluation and actual key input continued on a fresh tab. Avoid treating this as app performance evidence.

#### Rename — Opus L1 resolved

At `/feed`, programmatically focused “Rename Una passeggiata verso San Luca” and pressed Enter with preview keyboard: reader opened, no rename input appeared. After closing the reader, clicked Rename with the pointer, changed the input to append ` audit`, and pressed Enter while the input had focus: title saved, input closed, reader did not open. Repeated the click/edit/Enter path to restore the original title and confirmed reader remained closed. This supports Opus's correction: the parent handler intercepts keyboard activation of Rename; Enter inside the active input was not reproduced as causing reader open. No event-target instrumentation used.

#### Swipe delete — Opus L3

Created disposable ordinary Term `auditparola`, searched in Library, dragged its foreground left until `translateX(-80px)` exposed `Delete auditparola`, and clicked trash. No confirmation dialog appeared; a “Term deleted” toast appeared without an Undo button. Reloaded `/library`, searched `auditparola`, and got “No terms found”. This tests one non-Journey test Term in the development account, not a real touch swipe. The disposable Term has been removed. The add dialog showed `word audit` as its resulting meaning despite the intended manual meaning; the creation path is not a test of translation correctness.

#### Companion and modal — Opus L9

At desktop `/library`, opened Add term with companion at x≈1182–1264,y≈190–272. DOM hit-testing at the face center found a face descendant above the dialog backdrop, even though its ancestor was `aria-hidden=true`. Clicking at that point opened the companion's Library panel (“What should I review?”, “Connect these terms”) while the Add New Term dialog remained present. This confirms the companion is visually/hit-test above the modal and remains interactive; it did not dismiss the dialog in this run.

#### Mobile emulation chat — partial L4/L16

At 390×844, a third chat turn was recorded in `opus-evidence/chat-mobile-one-turn.mp4`; screenshot `opus-evidence/chat-mobile-composer.png` captures the very narrow placeholder after the earlier two responses. Immediately after Enter, DOM reported `textarea.disabled=true` and `document.activeElement` BODY. After reply, textarea became enabled but focus remained BODY. This is browser emulation with an automated keyboard, not a real iOS/Android keyboard; it establishes focus loss in this environment, not that a software keyboard closes. Video is available for frame-by-frame inspection; no automatic judgment about bubble stretching is asserted.

#### Mobile sheet — partial L11

`opus-evidence/mobile-capture-sheet.mp4` records Home → Capture → Escape at 390×844 emulated. The recording is supplied for visual transition analysis; no frame-by-frame timing has been measured. Add reading and Settings sheet motion were not recorded in this pass.

<!-- END SOURCE 2026-11-12-opus-followup-evidence.md -->


## Appendix D — Claude Opus 5.5 evidence review

Source: `2026-11-12-opus-evidence-review.md`. **Reading note:** Final reviewer interpretation of the supplied captures. Schedule draft/persistence is reconciled in the correction ledger. Undo for ordinary hard-deleted Terms requires real recoverability; adjacency-based turn pairing is not an established safe contract.

<!-- BEGIN SOURCE 2026-11-12-opus-evidence-review.md -->

### Follow-up review: onboarding consistency and chat bubbles

The recordings settle most of my earlier hypotheses. The two biggest findings are new, and both are about structure rather than timing:

- **Chat replies don't grow out of the typing bubble.** When a reply arrives, the whole turn is thrown away and rebuilt.
- **Onboarding isn't one flow visually.** It's at least four page shells with different navigation and different transitions.

**What I reviewed:** all 16 screenshots and all 5 videos, frame by frame. For onboarding direction I measured horizontal offset frame by frame. I also re-read the source for every claim below. I edited no files; the extracted frames are in `/private/tmp/claude-501/-Users-farzin-MyProjects-L2/3cdb8241-aecb-436a-ab96-283e1f6ab6fa/scratchpad/`.

**Limits of the recordings:**
- They only capture a frame when the screen repaints, at roughly 20–30 per second with gaps (one is 225ms). Timings below are approximate.
- The Next.js dev "N" badge covers the onboarding Back button in every capture, so the Back button's appearance can't be judged.
- `chat-desktop-two-turns.mp4` ends at 21.9s with the second reply still loading. It captures one desktop reply arriving, not two. The mobile video adds a third turn.

---

#### 1. Confirmed observations (seen in screenshots or video)

##### Chat bubbles

- **C1 – Desktop, first reply (8.285–8.344s).** In one captured frame, both the user's bubble and the typing dots disappear and the transcript is empty. In the next frame, the user bubble and the reply fade in together, with the user bubble about 100 CSS px higher than before. The reply does not come out of the dots bubble.
- **C2 – Mobile, third reply (32.18s).** The same thing happens, plus a double-exposure frame: the previous reply's last line and the user's new message are drawn on top of each other while the new reply fades in. One frame later the transcript has jumped to a new scroll position.
- **C3 – Mobile, typing (about 23.96s).** The text box is about one character wide. "Grazie! Raccontami…" is drawn one letter per line, and the placeholder wraps as "Say / anythin / g in / Italian".
  - The composer grows taller and covers the bottom of the reply above it.
  - After sending, it collapses and the transcript jumps by about 50px.
  - This is worse than the main audit's P1, which only covered the placeholder.
- **C4 – Send button colour.** Italian Send is red in both videos. That visually confirms B3 for Italian.
- **C5 – No stretching.** I found no stretched text in any frame, so my B16 stretch hypothesis isn't supported (see the corrections in section 4).
- **C6 – User's own message.** On send, the user bubble and the dots appear together while the list scrolls up over about 100ms. That's acceptable.
- **C7 – First send from Home.** At 0.52s the user's text shows at half opacity with no bubble around it, over a ghosted composer in mid-screen. There's then a 225ms gap with no frames, so I can't judge that handoff.
- **C8 – Help panel wording.** The help panel's prompt reads "Not sure how to start?" before the first send, "Keep me going" while typing, and "Need a little help?" after a reply. Minor.

##### Onboarding

- **O1 – Page shells.** The flow uses four shells, plus the commitment step, which wasn't recorded.
  1. **Standard steps:** a top progress bar with "× Cancel setup" at the top right, a centred heading, a floating round Back at the bottom left, and a pill Continue at the bottom right.
  2. **"Who do you want to be" (life contexts and qualities):** this step draws its own navigation.
     - The progress bar is the same on both sub-steps (screenshots 05 and 06).
     - The Continue button disappears for about 150ms on entering the step (52.93–53.23s).
     - On leaving it (112.42–112.62s), the shared "Skip for now" button pops back in.
  3. **Schedule:** "← Exit" at the top left, left-aligned headings, a large face and speech bubble, its own "1 of 3" progress, and different button labels. The global progress bar disappears.
     - Entering and leaving schedule are **hard cuts** (126.58→126.78s and 152.83→153.03s). Every other step fades.
  4. **Summary:** no Back button, and a full-width centred Continue instead of the right-hand pill.
- **O2 – Step timing.** Every standard step change goes: old page fades out, one or more blank frames (about 65–200ms), new page fades in. The total is about 0.3–0.45s, on desktop and mobile, forward and back.
- **O3 – Direction on Back is wrong (measured, consistent over 2–3 frames each).**
  - **Back:** the outgoing page moves left, the same way as a forward step, and the incoming page enters from the left.
  - **Next forward step:** the outgoing page moves right.
  - So my earlier hypothesis A4 is now observed, not just inferred from source.
- **O4 – Selection markers differ from step to step:**
  - an empty radio circle on the right (interest areas, life contexts, expression)
  - a radio dot on the left (voice)
  - a check in a filled circle (exposure)
  - the whole card tinted plus a filled icon tile (rhythm)
  - a tiny dot on the right (level)
  - a filled pill (speed)
  - a check badge on a tile (reading interests)
- **O5 – Selection counters differ too:**
  - "Pick up to 5 • 0 selected" with a compass icon
  - "0/15" in a small right-aligned pill next to a sentence
  - "Pick up to 4 · 0 selected" with a different dot character and no icon
  - "Select exactly one coach style" as a plain subtitle
  - "3/3 days" as plain text
- **O6 – Defaults are uneven.** Rhythm, exposure, voice, speed and schedule arrive pre-filled. Level, interests and coach style start empty. On coach style, Continue stays disabled while only one card is visible.
- **O7 – The floating Continue covers content** in screenshots 01, 02, 05, 07, 08, 10 and 11.
  - In 10, the selected Friday-evening cell is under the Review button.
  - In 11, the notification-permission text is under the Save button.
  - Text also shows *through* enabled buttons. That is probably the hover style (`hover:bg-primary/90`) with the pointer left on the button after a click, so it's unresolved. The disabled button is deliberately 50% transparent.
- **O8 – Summary screen.**
  - It says "1 topics".
  - Daily interests are shown as a single emoji with no topic name.
  - The coach schedule wraps awkwardly ("3 days · 3 / weekly times").
  - Level, rhythm, desired self and voice are not shown at all.
- **O9 – Capture sheet (mobile).** It fades in at its final position in about 100–150ms and does not rise from the bottom. It closes with a fade of about 70ms. That confirms B10 for Capture.

#### 2. Source-based findings

- **S1 – Why the reply rebuilds the turn (C1, C2).**
  - When you send, the optimistic messages get temporary keys `temp-user-*` and `temp-ai-*` (`coach-workspace.tsx:1302-1323`).
  - On success, the AI message is replaced with a new object that has no `renderKey` (`:1365-1379`), so its key changes.
  - The subscription sync then rebuilds the whole list with `renderKey: m.id` (`:957-985`). That swaps the user message's key as soon as `shouldKeepLocalCoachMessages` sees a matching `clientTurnId` (`projections.ts:49-66`).
  - React therefore unmounts both bubbles and mounts new ones. Each new one replays the wrapper's CSS entrance `fade-in-0 slide-in-from-bottom-2 zoom-in-95` (`:2929`), including the user's own message.
  - `MessageScrollerItem` is a plain primitive element, not a motion component (`message-scroller.tsx:66`). The surrounding `AnimatePresence` (`:2793`) can't run exit animations, so the old items vanish instantly. That is the blank frame.
  - As a result, the bubble's built-in typing→message animation (`coach-message.tsx:254-292`) never runs on the main path.
- **S2 – Possible double announcement.** The transcript does have `role="log"` with `aria-relevant="additions"`; I checked `@shadcn/react` `dist/message-scroller/index.js`. Because the turn is remounted, the user's own message is "added" a second time, so screen readers may read it again. **Hypothesis.**
- **S3 – Why the composer squeezes (C3).**
  - Outside the welcome state the composer is a single row, and the action group is `shrink-0`.
  - The labelled "Speak with L2" button exists only for Italian (`language === "it"`, `:3520`), so Italian has the least room.
  - The Send button appears as soon as there's text, taking more width.
  - The welcome state already has a mobile layout (`welcomeStyles.mobileComposer`).
  - The text box is disabled while sending (`:3507`). The evidence confirms focus fell to BODY and stayed there after the reply (emulation only).
- **S4 – Why there are several onboarding shells.**
  - Schedule is returned as a completely separate tree, outside the animated container (`onboarding-page.tsx:418-456`). That causes the hard cuts.
  - The desired-self step hides the shared navigation (`:532`).
  - Summary hides Back (`:536`).
- **S5 – Why the direction is wrong (O3).**
  - The exit animation reads `direction` from an inline closure (`onboarding-page.tsx:494-500`), and `custom` is not passed to `AnimatePresence`.
  - The step animation uses a raw `transform` string, which a global `MotionConfig` reduced-motion setting won't catch.
  - The schedule shell has the same `custom` gap (`coach-schedule-shell.tsx`), but it does use `x` and does respect reduced motion.
- **S6 – The standard Back button has no accessible name** (`onboarding-page.tsx:537-544`, icon only). The desired-self Back (`desired-language-self-step.tsx:256`) and the schedule Back (`aria-label="Back"`) are both named.
- **S7 – Summary wording comes straight from source.** "topics" is never pluralised (`summary-step.tsx:36`), interests are shown as emoji only (`:28-29`), and the row list has no level, rhythm, desired self or voice (`:35-40`).
- **S8 – "Save these times" doesn't save during onboarding.** In onboarding it only advances to the next step (`onboarding-page.tsx:441-445`). The evidence notes say a schedule was saved, so this needs reconciling.
- **S9 – Deletion.** Ordinary Terms are hard-deleted with `ctx.db.delete`. Everyday 1000 Terms are archived (`isArchived: true`) and come back if the Term is added again (`convex/domains/vocabulary/interface.ts`, around lines 236-240 and 365-369).

#### 3. Design judgements (opinion)

- Each question deserving its own control is fine. Having **four ways to show "selected" and five counter styles** is not; that variety reads as unfinished, not deliberate.
- The schedule's companion header is a good moment. Breaking the progress bar and the Exit/Cancel convention around it is not.
- The fade → blank → fade pattern makes every step feel slower than it is. It also leaves Back with no sense of direction.
- On desktop, Back and Continue sit in the far screen corners, about 600px from a 750px content column.
- The step copy isn't consistent:
  - Some headings use the learner's name and some don't.
  - "AI content sound" is used for what elsewhere is called "coach style".
  - "Let's tailor this to you, Alex" has no closing punctuation.

#### 4. Corrections to my previous review

1. **B5 was wrong.** The main chat does have a log region: `MessageScrollerContent` supplies `role="log"` and `aria-relevant="additions"`. Drop the fix "add role=log". What remains:
   - the possible re-announcement caused by remounting (S2)
   - the typing indicator's `aria-label` sitting on a `div` with no role (`coach-message.tsx:268`)
2. **B2 was too broad.** Only ordinary Terms are hard-deleted; Everyday 1000 Terms are archived and can be restored.
   - Check L3 confirmed it for an ordinary Term: no confirmation, no Undo, and gone after reload.
   - Either way, the learner sees "Term deleted" with no Undo, so it looks the same to them even when the data survives.
3. **B16, the bubble stretch, isn't supported.** No stretching shows up in the recordings, and the bubble that would stretch is never reused. The real defect is the remount (S1). Once keys are stable, that animation path will run for the first time, so stretching needs testing then.
4. **A4/L8 is upgraded from hypothesis to observed** (O3).
5. **Other checks the evidence settled:**
   - **B1 (L2):** Enter and Space on Bookmark open the reader, and Space in "Add label" navigates away.
   - **L1:** this explains the original rename observation: the card handler catches the Rename button's key press, and Enter inside the input does not open the reader.
   - **B9:** the companion sits above the modal and stays clickable. My guess that clicking it dismisses the dialog was not reproduced.
   - **B6:** focus loss is confirmed in emulation; whether a real phone keyboard closes is still untested.
   - **B3:** the red Send is visible for Italian; German and Spanish contrast is still unmeasured.
   - **B10:** confirmed for the Capture sheet.

#### 5. Recommended fixes, in priority order

**P1 – Chat (all small and local to `coach-workspace.tsx`)**

1. **Give each turn stable keys.** Key the user and AI messages on `clientTurnId`, for example `${clientTurnId}:user` and `${clientTurnId}:ai`.
   - Keep `renderKey` when replacing the optimistic message on success (spread `...m`).
   - In the subscription sync, carry over the existing `renderKey` by matching `clientTurnId`.
   - Then the typing bubble turns into the reply in place, with no blank frame and no jump.
   - First check that assistant documents carry `clientTurnId`; if they don't, pair each reply with the user message before it.
2. **Trim the entrance animation.** Remove `zoom-in-95` from the message wrapper, keep only a short fade for new AI content, and remove the `AnimatePresence` that can't run exits. After fix 1, re-test the bubble's `layout` animation. If it stretches, use `layout="position"` and let the height change without animating.
3. **Fix the narrow composer.** Below `sm`, give the text box its own full-width row with the actions underneath; the welcome-state mobile layout already does this. Make "Speak with L2" icon-only on narrow screens. Keep the text box enabled while sending and disable only Send.
4. **Send colour (B3):** use `bg-primary text-primary-foreground`.

**P1 – Onboarding (in this order, so each step can ship alone)**

5. **Fix direction and timing.**
   - Pass `custom={direction}` to `AnimatePresence` and use variant functions for exit, in both `onboarding-page.tsx` and `coach-schedule-shell.tsx`.
   - Switch to `x` so reduced motion applies.
   - Cut the exit to about 120ms and the entrance to about 180ms, or crossfade, so there's no blank frame and the total stays under 300ms.
6. **Bring schedule into the same transition.** Render it inside the same animated container, keep the global progress bar running across it, and put Exit/Cancel in the same corner. This fixes the hard cuts without redesigning schedule.
7. **One shared frame for all steps.** Extract a single step frame (top bar plus bottom Back/primary bar) for standard, desired-self, schedule and summary. Steps pass in the button label and disabled state. This removes three separate navigations and the Continue flicker.
   - Make the bottom bar solid, or give it a fade behind it, so content never shows under or through it.
   - Replace the disabled `opacity-50` with a solid muted fill.
   - Set the scroll padding to the bar height plus the safe area.
8. **One selection vocabulary.** Single-choice: right-side radio plus card tint. Multi-choice: right-side checkbox plus tint. Small tiles: a check badge. Use one "N of max selected" counter in one place. Record this in DESIGN.md.
9. **Summary.**
   - Pluralise "topics".
   - Show interest names (three, then "+n").
   - Add level, rhythm, desired self and voice.
   - Allow Back or edit.
   - Use the same primary button placement as other steps.
10. **Name the standard Back button.** Also make the step headings consistent in name use and terminology (coach style vs "AI content").

**P2**

- Build one shared bottom-sheet component (B10; confirmed for Capture).
- Decide the delete policy: an Undo toast for ordinary Terms, and "Removed" plus Undo for Everyday 1000 Terms, which restore already supports. This is your call as product owner.
- Fix nested-control key handling (B1) and keep the companion below modals (B9). Both are now confirmed.

#### 6. Unresolved items and evidence still needed

- **After the key fix:** record the reply arriving at 0.25× on desktop and mobile to check for stretching, and test VoiceOver to see whether the user's message is announced twice.
- **Blank frames:** confirm that the blank and double-exposure frames aren't recording artefacts. Use a 60fps device recording or a Performance trace.
- **Missing onboarding screens:**
  - desktop pages after interest areas (schedule, summary, commitment)
  - the first-run steps at 390px (name, birth year, language, appearance, promise)
- **Back button visibility:** retake the screenshots with the dev indicator off or on a production build.
- **Button translucency:** retake with the pointer moved away, or with touch emulation, to settle O7. Also scroll each long step to the bottom to check the last row clears the button, especially on schedule review.
- **"Save these times" (S8):** check whether the schedule is saved when you press it or only when setup completes. The evidence and the source disagree.
- **Still open from before:** real-device keyboard (L4), screen readers (L5, L6), OS reduced motion (L7), German/Spanish Send contrast (L14), and L10–L13, L15, L17 and L18.
- **Learner testing:** whether the mix of step layouts actually confuses people is a judgement only that testing can settle.

<!-- END SOURCE 2026-11-12-opus-evidence-review.md -->
