---
name: L2
description: Calm, responsive language learning for adults.
colors:
  background: "oklch(0.995 0.004 252)"
  foreground: "oklch(0.17 0.008 252)"
  surface: "oklch(0.999 0.003 252)"
  muted: "oklch(0.97 0.007 252)"
  muted-foreground: "oklch(0.54 0.012 252)"
  border: "oklch(0.91 0.01 252)"
  primary: "oklch(0.55 0.18 252)"
  primary-foreground: "oklch(0.985 0.004 252)"
  destructive: "oklch(0.577 0.245 27.325)"
  notification: "oklch(0.68 0.17 55)"
  theme-blue: "oklch(0.55 0.18 252)"
  theme-green: "oklch(0.53 0.15 155)"
  theme-orange: "oklch(0.68 0.17 55)"
  theme-rose: "oklch(0.58 0.2 12)"
typography:
  display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.08em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  surface: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "36px"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "4px 12px"
    height: "36px"
  surface-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.surface}"
    padding: "16px"
  navigation-current:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.pill}"
    size: "56px"
---

# Design System: L2

## Overview

**Creative North Star: "The Quiet Conversation"**

An adult opens L2 during a focused ten-minute break, sometimes on a train with sound off and sometimes at home with headphones. The interface should feel like an attentive partner: calm enough to disappear during effort, responsive enough to feel alive, and warm enough that progress feels personal rather than graded.

L2 uses a restrained color strategy. Tinted paper and ink neutrals carry the product; the learner may choose one accent family for action, selection, and focus. Light and dark follow the user's environment instead of being treated as a product personality. Motion and sound are one feedback language: frequent actions receive tiny acknowledgment, occasional state changes receive spatial explanation, and rare learning milestones earn the richest response.

Blue is the default accent. Theme color is a pre-paint concern: a valid local preference is applied by the head bootstrap before content can render. When no preference is cached, the document uses blue but remains hidden until authentication and the durable setting resolve. Only `ThemeColorProvider` may reconcile server color into the cache; feature screens may preview explicit user choices but must not independently hydrate server color into the document.

**Key Characteristics:**

- Adult, calm, intelligent, and personal.
- One dominant action per state; secondary controls stay quiet.
- Tactile controls, origin-aware surfaces, and fast state transitions.
- Expressive details appear at discovery, recovery, and genuine progress.
- Every sound has a visual equivalent; every flow remains complete in silence.

### Brand Mark

The canonical L2 mark is the smiling green companion face at `public/brand/l2-face-smile.svg`. Product wordmarks and email artwork use the transparent face-only variant so the mark sits naturally on its surrounding surface; favicons and install icons derive from the same happy-expression palette. Dynamic companion expressions remain contextual UI; they do not redefine the static brand mark.

**The Significance Rule.** Feedback intensity must match learning significance. A routine tap is nearly invisible; a saved term is affirmative; an incorrect answer is a gentle nudge; a completed session may become a short ritual.

**The Frequency Rule.** Repeated controls use only press, color, and focus feedback. Overlays and view changes may animate. Hero motion and sound are reserved for completion or milestones and never block the next action.

## Colors

The palette is a cool, lightly tinted neutral field with one user-selected accent. Color communicates action, selection, focus, and consequence; it is never scattered as decoration.

### Primary

- **Quiet Ink:** Default primary action, current navigation, and high-emphasis text.
- **Learner Accent:** Blue, green, orange, or rose may replace Quiet Ink for primary action and focus while preserving the same semantic roles.

### Secondary

- **Soft Context:** Low-chroma accent surfaces used for selected rows, hints, and related information.
- **Warm Signal:** Notification emphasis for new material that requires attention but is not an error.

### Neutral

- **Paper:** Page background. It is subtly cool, never pure white.
- **Raised Paper:** Cards, dialogs, and popovers. Separation comes from tone and a quiet border before shadow.
- **Soot:** Primary text and the dark-theme foundation. It is tinted, never pure black.
- **Pencil:** Secondary text for supporting context, metadata, and inactive controls.
- **Hairline:** Borders and dividers. Use them to explain structure, not to box every element.

### Named Rules

**The One Accent Rule.** A screen uses one learner accent for primary action, current selection, and focus. Semantic success, warning, and destructive colors are the only exceptions.

**The Color Earns Meaning Rule.** If removing a color does not make state or hierarchy harder to understand, remove it.

### Semantic Feedback

- **Success:** `success`, `success-foreground`, and `success-soft` communicate a correct answer or earned promotion.
- **Learning Warning:** `learning-warning`, `learning-warning-foreground`, and `learning-warning-soft` communicate hints, review, and recoverable difficulty without implying failure.
- **Destructive:** Reserved for errors, deletion, and explicit failure states. Never use raw palette color utilities for product feedback.

## Typography

Inter carries the entire product. It stays familiar and legible across controls, reading surfaces, and dense learning states. Product hierarchy uses fixed sizes and weight contrast, not display-font novelty.

- **Display:** Rare companion statements and major learning moments. Keep lines short.
- **Headline:** Page titles and primary state headings.
- **Title:** Card titles, dialog titles, and high-value row labels.
- **Body:** Default UI copy and supporting prose. Long reading text must stay within 65 to 75 characters per line.
- **Label:** Compact metadata and short category labels. Uppercase is allowed only when the label is genuinely categorical.

**The Adult Voice Rule.** Typography must never make L2 feel like a children's worksheet. Avoid oversized reward numbers, bubbly display faces, and excessive all-caps encouragement.

## Elevation

L2 is flat by default. Tonal layering and quiet borders establish most hierarchy; shadows appear when a surface actually floats above the current task.

### Shadow Vocabulary

- **Quiet Edge:** A minimal one-pixel shadow for inputs and outlined controls.
- **Surface Lift:** A soft, compact shadow for cards that need separation from a nearby tinted field.
- **Floating Lift:** A broader shadow for the navigation dock, dialogs, and temporary overlays only.

**The Flat-by-Default Rule.** Resting content surfaces do not compete through shadow. If every panel floats, none of them has hierarchy.

**The Temporary Surface Rule.** Dialogs, popovers, tooltips, and the dock may float because they sit above the task. Their shadow disappears with the surface.

## Components

### Buttons

Buttons are compact, legible, and tactile. Primary buttons use the active learner accent; outline and ghost buttons remain visually subordinate. All pressable variants acknowledge pointer press with a subtle scale to 0.97 over 120ms using the standard ease-out curve. Disabled controls do not move.

### Inputs and Fields

Fields use a quiet border and background tone. Focus strengthens the border and adds a restrained three-pixel ring without changing layout. Error state uses the destructive role and must include explanatory text, not color alone.

### Interest Picker

The shared interest picker at `src/domains/learning-profile/ui/interest-picker.tsx` owns categorized browsing, search, the selected-interest summary, and the selection limit for reading interests. Onboarding and Settings reuse it rather than creating local catalogue selectors. Category and item emojis accelerate recognition, while borders, checkmarks, labels, and pressed state remain the authoritative selection cues. Show one category at a time on mobile and keep search available across the full catalogue.

Settings edits to onboarding-backed profile data are focused: each row-level edit action opens only its existing onboarding editor with a compact title bar and Cancel/Save navigation. Saving patches only that profile section and returns home; it must not replay onboarding, mark completion, or resubmit unrelated profile values. Feature-specific data with its own editor and mutation, such as reading interests, stays inline in Settings.

### Chat Composer

General chat and the roleplay coach share the composer surface, microphone action, and send reveal from `src/components/chat/composer-parts.tsx`. Feature code owns recording and send behavior; the shared module owns only interaction styling and reveal motion. New conversational surfaces must reuse these parts before adding a local variant.

General Conversation may add a leading `+` action for Conversation Focus. Opening it uses one full-screen picker on mobile and a centered dialog on larger screens. Terms and readings switch within that surface rather than adding an intermediate choice screen. The picker owns its scrolling and action footer and must sit above all fixed coaching chrome. Term creation suspends the picker instead of stacking focus traps. Keep its visual treatment quiet: literal headings, one-column source lists, one clear primary action, and no decorative samples or nested promotional cards. Term browsing mirrors the library's All/Favorites, search, sort, and pagination controls; automatic five-term choices call the existing practice modes and explicitly replace the current selection. Reading filters separate source (Recent, Daily reading, My reads) from status, and the picker selects existing readings rather than importing new ones. An active focus appears as one plain structural row above the composer, with its material, Change, and Remove actions; it is not a nested card. Keep the material visible until removed, change the placeholder to reflect it, and replace general quick actions with focus-specific actions. Pending and recoverable failed openers belong immediately above this row. Focus transitions use the standard 160–220ms control timings and must preserve keyboard focus and reduced-motion behavior.

### Coach Availability

L2 has two legible states: fully available during a scheduled coach window, and resting between appointments. Present this through the companion rather than an outage banner or quota language. While resting, L2 uses the sleepy expression and one concise first-person speech bubble that gives the next full-availability window. Starting an ordinary chat wakes the face into the existing conversation-expression system.

Between appointments, the learner may use one ordinary general-chat session with the standard session turn limit. Hide new-session creation, structured-flow entry points, and Conversation Focus; do not describe the allowance as daily check-ins. Missions are grouped as Anytime and With L2; unavailable coach Missions remain visible with their opening time. Schedule editing uses a weekly day-and-time rhythm plus reversible one-day exceptions, and never implies that changing an appointment changes the recurring pattern.

The compact phone-style language battery in the Home header and the full Consistency meter share one charge scale, fill percentage, and semantic color mapping. The compact indicator keeps its percentage visible rather than relying on color alone.

### Cards and Containers

Cards group one coherent object or task. Use the shared surface radius and moderate internal spacing. Nested cards are prohibited. When a simple divider, section, or spacing boundary communicates the relationship, do not introduce a card.

An incomplete Today’s Activities card may use a learner-accent halo to direct the next action. It pulses only until the learner first engages with that day’s card, then remains still and fades as Activities are completed. The halo disappears when the day is complete, and reduced-motion mode never pulses it.

When L2 detects a recurring Coach Schedule mismatch, Home may open one proactive adjustment dialog. The dialog pairs the thinking companion expression with exact observed evidence, one concrete schedule proposal, and the choices **Just this week**, **Resize my plan**, and **Keep my plan**. Dismissing it leaves one quiet tonal cue on Home instead of reopening repeatedly. Resizing reuses the canonical commitment and day/time controls; it does not introduce a second schedule editor. Suggested target cells retain a complementary outline while the learner edits. For a timing mismatch, L2 accepts any alternative that avoids the detected bad day or time band. For an excessive appointment load, L2 recommends a staged day count while leaving the exact weekdays to the learner. Keep the surface flat, factual, and adult: no guilt, mood inference, decorative urgency, or nested cards.

### Navigation

The floating dock is a stable spatial anchor. Its current item moves with a short 200ms ease-out transition. Navigation sounds are directional or tab-like, never generic clicks. The coach face may wink on pointer discovery, but navigation remains instantly usable and the expression never blocks selection.

### Dialogs, Popovers, and Tooltips

Dialogs scale from the viewport center because they are not anchored to a trigger. Popovers, selects, menus, and tooltips use the Radix transform origin so they emerge from their trigger. Entry uses 180 to 220ms ease-out timing; exit is faster at 100 to 150ms. The first tooltip waits 450ms, while adjacent tooltips may skip the delay for fluent exploration.

### Practice Feedback

Practice tiles use short transform and opacity transitions, never `scale(0)`. Correct feedback uses the success role. An incorrect answer uses the warning role rather than an error buzzer because mistakes are expected learning evidence. Reveals use the expand role. Session completion may use the complete hero role.

### Motion and Sensory Feedback

The motion vocabulary is 120ms for press, 160ms for fast control state, 220ms for standard UI change, and 280ms for larger surfaces. The standard ease-out curve is `cubic-bezier(0.22, 1, 0.36, 1)`; on-screen movement may use `cubic-bezier(0.83, 0, 0.17, 1)`. Animate transform and opacity by default. Reduced motion collapses movement and repeated animation while retaining clear color and opacity feedback.

Sound uses the installed Sensory UI core under `src/lib/sensory-ui/`. L2 composes a semantic `l2` pack at a master volume of `0.38`: crisp timbres for controls and direction, aero timbres for spatial surfaces, glass for information, organic tones for success and milestones, and soft tones for warnings and recoverable errors. It does not maintain a parallel synthesizer or fetch sound files. Application code calls the 17 semantic roles through `useSoundEffects`, while the Sensory UI provider owns synthesis, overlap prevention, volume, and reduced-motion behavior.

Shared Dialog, AlertDialog, DropdownMenu, Select, Tabs, Switch, and pagination primitives own their structural sound. Feature code must not replay the same cue. Feature code owns meaning that primitives cannot know: save confirmation, learning outcomes, content navigation, reveals, and milestones. Generic Button sound is opt-in through its semantic `sound` prop; not every button deserves audio.

| Category | Weight | Use |
| --- | --- | --- |
| Interaction | 40 to 90ms | Tap, subtle tile placement, toggle, confirm |
| Overlay | 120 to 300ms | Open, close, expand, collapse |
| Navigation | 100 to 250ms | Forward, backward, tab change |
| Notification | 200 to 600ms | Info, success, warning, error |
| Hero | 800 to 1800ms | Completed session or meaningful milestone |

Sound is globally optional and never used on hover, every keystroke, or decorative motion. Sensory UI follows `prefers-reduced-motion` by suppressing audio when the learner requests reduced sensory feedback. Hero roles are explicitly enabled for practice completion, completed reading imports, and onboarding completion.

### Signature Motion Moments

- **Home arrival:** the coach brief, companion face, and next learning action enter as one short 30–60ms-offset sequence.
- **Library changes:** term rows settle into new positions when filters, favorites, deletion, or pagination changes the result set.
- **Onboarding movement:** steps move in the chosen direction; backward navigation must never animate as forward movement.
- **Practice completion:** a restrained success ring leads into the session evidence and next actions. This is the richest motion moment in the core practice loop.

**The Paired Feedback Rule.** Audio enhances a simultaneous visual state; it never carries information by itself.

**The Reassuring Error Rule.** Incorrect answers and recoverable failures sound gentle and low-weight. Harsh buzzers, alarms, and punitive tones are forbidden.

## Do's and Don'ts

### Do

- **Do** make the next useful learning action visually dominant.
- **Do** use the shared motion durations and ease-out curve for product feedback.
- **Do** keep all interaction motion interruptible and under 300ms.
- **Do** map sound by semantic intent, not by component name or audio filename.
- **Do** provide visible focus, visual feedback, reduced-motion behavior, and a global sound control.
- **Do** reserve the coach's expressive reactions and hero feedback for moments that carry learning meaning.

### Don't

- **Don't** imitate childish lesson games, noisy reward mechanics, or mascot-dependent motivation.
- **Don't** build sterile deck administration or dashboards made of equal-weight cards.
- **Don't** create generic AI chat surfaces with no memory, learning direction, or product point of view.
- **Don't** use decorative motion, punitive error sounds, or feedback louder than the learner's actual progress.
- **Don't** use manipulative streak pressure, artificial urgency, shame, or accidental consent.
- **Don't** animate from `scale(0)`, use `transition: all`, bounce routine UI, or attach motion to frequent keyboard actions.
- **Don't** use gradient text, decorative glass surfaces, colored side stripes, nested cards, or pure black and white neutrals.
