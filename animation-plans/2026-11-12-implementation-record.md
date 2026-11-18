# Implementation record: consolidated UI/UX/motion audit

Date: 2026-11-12. This record covers FIX-01–FIX-48 from `2026-11-12-consolidated-ui-ux-motion-audit.md`. All changes are uncommitted in the working tree. Backend changes were pushed to the Convex dev deployment (`pnpm exec convex dev --once`).

Checks run: `tsc --noEmit` clean, `pnpm run lint` clean (0 warnings), `pnpm exec vitest run` 123 files / 471 tests pass, `pnpm run build` passes. Browser checks done by the implementer on the audit account (Italian, 1280×800 and 390×844) are marked **Verified**; everything else needs QA.

## Decisions taken (product-owner calls made during implementation)

- **Ordinary Term deletion** is confirmed with an AlertDialog that says it cannot be undone. No fake Undo. Everyday 1000 Terms say "removed from your Library; Journey progress kept".
- **Reading deletion** stays a soft delete with an 8s toast Undo backed by a new `reading.undoDelete` mutation.
- **Commitment narration** no longer gates Begin, Next or Sign. Audio is optional (voice toggle in the header, replay/stop on the speech bubble).
- **Examination clock** is now time on task: it stops while paused or the tab is hidden and resumes from a per-examination saved total (localStorage; display-only, no backend timing rule exists).
- **Partial examination results** lead with "N of M tasks assessed" and show a score only when at least half the tasks were assessed. History shows "—" for partial attempts.
- **Daily mood check-in** opens automatically only on Home (`/home`, `/chat`) and never on the learning profile's creation day.
- **Battery at 0%** is neutral grey, not warning orange. The "sleepy battery" greeting is skipped for learners with no activity history. **The red Today 0/3 capsule is unchanged** (your explicit preference); still flagged as a first-run concern.
- **Practice** goes straight from preparation into the first task; the separate "Today's practice / Start practice" intro screen was removed.
- **Sound vs reduced motion**: decoupled. Reduced motion no longer mutes UI sound; the sound setting is the only switch.
- **Term status level 1** is now "Learning" (was "Struggling"); level 2 is "Practicing". SRS policy unchanged.
- **Birth year** range is now current year − 100 to current year − 13 (was fixed 1950–2025).
- **Scene review minimum** (10 replies) unchanged, now explained on the setup review screen; locked Finish is focusable with its reason in its accessible name.
- **Roleplay/guided/learn setups** were left as they are (no evidence yet that removing choices helps); only the Practice intro and the below-fold ready CTA were changed.
- **Landing language dialog** timing unchanged.

## Item status

| Item | Status | What changed (main files) |
| --- | --- | --- |
| FIX-01 | Done, **Verified** (label Space no longer navigates) | Term and Reading cards use one stretched title link/button; nested actions are siblings. `vocabulary/ui/term-card.tsx`, `reading/ui/reading-card.tsx`, `reading-lab-session-card.tsx` |
| FIX-02 | Done | Confirmation dialog in `term-list.tsx`; copy in `delete-alert-dialog.tsx` (`termDeletionCopy`); detail page uses it |
| FIX-03 | Done, **Verified** (focus in, feed+dock inert, Escape, focus return, browser Back) | New `components/ui/screen-overlay.tsx` + `platform/browser/use-history-dismiss.ts`; reader and Reading Lab session use them; layout/dock marked `data-screen-inert` |
| FIX-04 | Done, **Verified on Home draft** (textarea 340px at 390px) | `chat-welcome.module.css` mobile composer is a wrap layout used in every chat state; Speak has an accessible name |
| FIX-05 | Done | Draft field stays enabled while sending; Enter is ignored while a reply is pending; a failed message is restored ahead of anything typed meanwhile (`coach-workspace.tsx`) |
| FIX-06 | Done (unit test) | First coach reply now persists the turn's `clientTurnId` (`convex/domains/coaching/turns.ts`); client keeps render keys via `withStableRenderKeys` (`coaching/client/projections.ts`) |
| FIX-07 | Done | Message entry animates only for newly arrived messages (`enter` flag), no zoom; bubble uses position-only layout; typing state is `role=status`; removed ineffective AnimatePresence |
| FIX-08 | Done | Native labelled `<select>` (`onboarding/age-step.tsx`); pulse loop removed |
| FIX-09 | Done | `onboarding/commitment-experience.tsx` |
| FIX-10 | Done | `assessment/ui/examination.tsx` |
| FIX-11 | Done | New `onboarding/onboarding-chrome.tsx` (top bar with "Step N of M", solid footer); schedule designer shows the same progress, exit labelled Back/Cancel |
| FIX-12 | Done | Directional variants via `AnimatePresence custom`, popLayout crossfade (≈120ms exit, 200ms enter), scroll to top per step |
| FIX-13 | Done | Footer is solid with safe-area padding; content reserves `ONBOARDING_FOOTER_CLEARANCE` |
| FIX-14 | Done | New `onboarding/onboarding-choice.tsx` (radio vs checkbox semantics, one marker style, "N of M selected"); applied to language, level, situations, coach style, desired self, expression, rhythm/exposure, voice |
| FIX-15 | Done | Coach style is a visible radio list (no carousel); wording "How should L2 talk with you" |
| FIX-16 | Done | Summary lists every meaningful choice by name with per-row Edit that returns straight to the summary; primary "Looks right" |
| FIX-17 | Done (partial by decision) | Neutral 0% Battery (`learning-plan/ui/language-battery.tsx`, one shared mapping), no sleepy greeting for newcomers, concrete activity copy (`convex/domains/learning_plan/activity_catalog.ts`), no mood prompt on day one. Red Today capsule kept |
| FIX-18 | Done | `learner-state/ui/daily-mood-check-in.tsx` |
| FIX-19 | Partial by decision | Practice intro removed; ready-screen CTA is sticky (`getting-ready-reveal.tsx`) |
| FIX-20 | Done | `platform/browser/motion-provider.tsx` (`MotionConfig reducedMotion="user"`), explicit branches for carets and the character panel; decorative loops made finite |
| FIX-21 | Done | Per-language Send/mic palettes removed (`learning-profile/languages.ts`); composers use the primary role |
| FIX-22 | Done | `lang` on reader content (translations `lang="en"`), Term titles/inputs, examples, Practice tasks and inputs, roleplay/guided/scene composer |
| FIX-23 | Done | Labels for Term/notes/meaning inputs and icon buttons, reader bookmark (`aria-pressed`), sort/search, prev/next, suggestion scrollers |
| FIX-24 | Done | Icon-size `Button`s get a 44px hit area on coarse pointers (`components/ui/button.tsx`); several small controls enlarged |
| FIX-25 | Done | Companion layer becomes invisible/non-interactive when a Radix modal sets `aria-hidden` (`shell/persistent-l2-companion.tsx`) |
| FIX-26 | Done | `DialogContent sheet` variant (`components/ui/dialog.tsx`); Capture, Add reading, Settings, mood and schedule review migrated |
| FIX-27 | Done | `alert()` replaced by toasts with retry (`coach-workspace.tsx`) |
| FIX-28 | Done | Focus moves to an sr-only task heading when the answered task unmounts (`practice/ui/practice-session.tsx`) |
| FIX-29 | Done, **Verified** (nav "Main", "Read, 3 unread") | Dock uses links in a named nav, count in accessible name, active state for `/term/*`, `/practice`, `/assessment`; badge always notification role (`shell/navigation-dock.tsx`) |
| FIX-30 | Done | One map `vocabulary/ui/term-status.ts`; ring/slider use tokens; plural reviews; unused `level-badge.tsx` deleted |
| FIX-31 | Done | `production-assistance-view.tsx` uses learning-warning tokens; also limit notice and pace labels |
| FIX-32 | Done | Reading Undo; Add time Undo 8s with result feedback; toasts offset above dock (`components/ui/sonner.tsx`) |
| FIX-33 | Done | Character panel: capitals toggle, Escape captured on window so it closes only the panel, focus return, 40px keys (`components/ui/language-character-keyboard.tsx`) |
| FIX-34 | Done | Settings shows learner name, labelled tabs on phones, footer Cancel/Save only; Log out and credit moved into Profile tab |
| FIX-35 | Done | `formatCount` helper (`lib/utils.ts`), plurals fixed; Library subtitle "Your saved Terms"; Add Term placeholder per language |
| FIX-36 | Done | Word bank is reference text with a visible "Type the missing word" label (`assessment/ui/exam-task.tsx`) |
| FIX-37 | Done | `assessment/ui/exam-results.tsx`, `examination-history.tsx` |
| FIX-38 | Done | Scene review explains the minimum; accessible locked Finish; score band no longer claims "the goal was met" (`coaching/ui/review-score-gauge.tsx`) |
| FIX-39 | Done | Day always named for next session (`formatNextSessionStart`); schedule explains full vs limited access; onboarding schedule final action "Continue" (draft), editing "Save these times" |
| FIX-40 | Done (copy) | Add time no longer assumes listening |
| FIX-41 | Done | No list entry stagger/hover movement; `transition-all` removed everywhere |
| FIX-42 | Done | Hover scaling removed from frequent controls; Journey invitation wave and speaking-timer shimmer finite |
| FIX-43 | Done | `platform/sensory/motion.ts` tokens; 50 files use them; Practice constants reuse them |
| FIX-44 | Done | Inter wired to `--font-sans`, real monospace stack, light/dark `theme-color`, 10px text raised to 11px except count badges |
| FIX-45 | Done | `DESIGN.md` conflicts resolved and "Shared interaction rules" section added |
| FIX-46 | Done | `shell/sound-effects-provider.tsx` |
| FIX-47 | Done | `identity/ui/auth-shell.tsx` with Clerk appearance mapped to L2 tokens; sign-in/sign-up use it |
| FIX-48 | Done | Term rows are more compact (single gap, smaller padding/title on phones) |

## Not verified by the implementer

Onboarding end to end on a new account, mobile active-chat composer during a real send, Reading/Term deletion and Undo, settings/sheets on a phone, examination pause, practice focus, Clerk styling in dark mode, real devices, screen readers.

## QA follow-up

- **QA round 1 P1 — "Coach session not found" on Home after switching accounts in one browser.** Pre-existing: the browser keeps the last coach session id globally, and the catch-up query threw when that session belonged to another account. Fixed in `convex/domains/learning_plan/catch_up_interface.ts` (returns null, so nothing about the other learner is revealed and Home renders); `catch_up.test.ts` now asserts that. Deployed to the dev Convex deployment.
- **QA round 2 P2 — Home learning actions clipped at 320px.** Fixed in `coaching/ui/chat-welcome.module.css`: on phones the row is three equal grid columns whose labels wrap; below 360px the icon stacks above the label. Verified at 320×700: all three inside 16–304px, no horizontal scroll.
- **Send failure seen in QA round 2** was the backend refusing the turn with `COACH_DAILY_SESSION_BUDGET_EXHAUSTED` (daily allowance used up), not a regression. The chat previously said "retry"; it now explains that today's time with L2 is used up and keeps the draft (`isCoachAllowanceExhausted` in `coaching/client/transient-action-retry.ts`, also reused by the companion).
