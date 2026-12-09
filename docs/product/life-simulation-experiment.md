# Life Simulation Experiment: "Sabato in Piazzetta"

Status: experiment spec, v1. Italian only. Not connected to Practice selection,
Learning Plan, Activity Evidence or SRS. Lives behind a feature flag at its own
route.

## Decision

Build one short Italian **Life Episode** (8 to 12 minutes) set in a single
isometric neighborhood block. The learner walks an avatar between places, runs
three Saturday errands, and gets interrupted by the world: a phone call from an
unknown number, and a colleague calling their name in the middle of ordering
lunch. A deterministic engine owns the world, objectives, timers and
consequences. AI only voices the people inside a bounded **Encounter** and
classifies what the learner said into a closed set of moves. L2 sits in the
corner as the coach.

The core idea is that **repair phrases are the game's verbs**. "Pronto?",
"Chi parla?", "Un attimo, per favore", "Può parlare più piano?", "Non ho
capito / Può ripetere?" and "La richiamo più tardi" each have a visible,
deterministic effect in the world. Freezing costs something. Repairing gets you
through. That is what the episode teaches.

## Product outcome

Transfer target: **when Italian surprises the learner, they hold the floor,
repair, and finish the exchange instead of freezing.**

The observable signal is that the learner uses a repair move in a moment where
they would otherwise have stayed silent, and the exchange still reaches an
outcome. On a second play, it should take less coach help and fewer silence
timeouts.

Why a game rather than another Roleplay Session: Roleplay starts with a
situation the learner chose and expects. What this tests is the unchosen moment.
A ringing phone, your own name called across a room, a second speaker breaking
into a conversation. Space, time and consequences make that surprise real in a
way a chat transcript cannot.

## Two designs considered

| | A. Diorama episode (chosen) | B. Open life sim |
|---|---|---|
| World | One fixed isometric block, 5 hotspots, a fixed walk graph | Scrolling tile town, free movement, collision |
| Time | Story beats with diegetic gates | Day clock, NPC schedules, needs |
| Content | 3 authored Encounters, 2 Interruptions, 2 scripted micro-beats, seeded variants | Generated scenarios, inventory, relationships, multiple days |
| AI | One bounded turn call per learner utterance | Planner, NPC agents, world generation |
| Risk | Low. Ships in one pass. Every branch can be tested | High. Most of the effort goes into game systems, not language |

Choose A. It is enough to answer the question that matters: does the spatial
world, interruption and consequence loop produce more repair and less freezing
than chat roleplay? B only makes sense once A shows learners come back to play
it again.

## Vocabulary

`UBIQUITOUS_LANGUAGE.md` lists "Scenario" and "simulation" as aliases to avoid
for Roleplay. This experiment therefore uses its own working terms. Do not add
them to the glossary unless the experiment graduates.

- **Life Episode**: one playable, bounded run of the neighborhood. Start, errands, ending.
- **Encounter**: one bounded exchange with one or more NPCs at a place, made of **Beats**.
- **Interruption**: an Encounter or Beat that the world starts, not the learner.
- **Repair Move**: one of the six interaction-management moves listed below.
- **Errand**: one item on the learner's objective list.

## The episode

**Place:** *Piazzetta dei Limoni*, a sunny Saturday morning. Five hotspots on a
loop of cobbled paths:

1. **Casa**: the learner's ochre building, with a green door and an intercom. The avatar starts here.
2. **Mercato**: a fruit and vegetable stall run by Signora Rita.
3. **Piazzetta**: the fountain and lemon tree. A hub with no encounter.
4. **Edicola**: a newspaper kiosk. Only active if the parcel is redirected there.
5. **Trattoria da Nino**: outdoor tables. Nino waits the tables. Gated until 12:30.

**Errands** (the objective card):

1. *Pomodori e basilico al mercato*
2. *Il pacco arriva oggi*. Starts passive, then becomes actionable after the call.
3. *Pranzo da Nino alle 12:30*

**Cast:** Signora Rita (warm, fast, upsells), Davide the courier (rushed, phone
voice), Nino (friendly, busy), Chiara the colleague (enthusiastic, talks over
people). Chiara calls the learner by their real first name from the identity
profile. If no first name is set, the learner chooses one at the start of the
episode.

### Spine (deterministic order with seeded variants)

1. **Intro** (scripted, no AI). The camera settles on Casa. L2 gives a two-line intro. The errand card slides in.
2. **Market Encounter** (learner-initiated, AI). Buy tomatoes and basil. Rita asks how much ("Mezzo chilo?") and "Altro?", and tries one upsell.
3. **Phone Interruption** (world-initiated, AI). It fires on the first walk after the Market Encounter ends, or 45 seconds after the start if the learner hasn't gone to the market. The phone rings with an unknown number. Davide is at the door, or can't find the building (seeded variant).
4. **Parcel micro-beat** (scripted, no AI). Either at the Casa door ("Lei è {name}? Firmi qui.") or at the Edicola ("Sono qui per un pacco"), depending on how the call went.
5. **Clock jump to 12:30.** The light warms and the Trattoria lights up. Tapping the Trattoria earlier plays Nino's line "Siamo ancora chiusi, apriamo alle dodici e mezza!"
6. **Trattoria Encounter with a mid-Encounter Interruption** (AI). Nino takes the order. On the second learner turn, Chiara calls the learner's name from another table. Two speakers now want attention.
7. **Ending.** The food arrives and the postcard summary appears.

Agency in v1 comes from three things: when and where the learner walks (including
going back to the market), what they say and therefore which branch they take,
and how much help they ask for. The spine stays fixed so every branch can be tested.

## Core loop

`walk to a place → NPC speaks (voiced) → learner replies (voice or text) → engine applies the move's effect and the AI's validated outcome → world state changes visibly → next beat or walk`

Inside an Encounter, each NPC turn starts a **patience ring** around the NPC
portrait. If the learner stays silent past the band threshold, one patience
tick drains. Repair Moves never drain patience; they are the legitimate way to
buy time. When patience reaches zero, the NPC moves on by themselves, which is a
consequence branch, never a game over.

### Repair Moves (the game's verbs)

The engine detects these with a local normalized-phrase matcher before any AI
call. The matcher lowercases, strips accents and punctuation, and accepts
variants such as "un momento" and "più lentamente". The AI also classifies
free-form equivalents.

| Move | Example | Deterministic effect |
|---|---|---|
| `answer_call` | Pronto? | Opens the call. Davide only speaks after the learner does. If the learner stays silent, he says "Pronto? … Pronto?" |
| `ask_identity` | Chi parla? | The caller ID card fills in ("Davide · Corriere"). The NPC answers naturally |
| `ask_wait` | Un attimo, per favore | Authored ack ("Certo, prego.") and patience paused for 15s. In the Trattoria it pauses Nino while Chiara is speaking |
| `ask_slower` | Può parlare più piano? | `slowed=true` for the rest of the Encounter: TTS rate 0.85, simpler AI lines. The last line is rephrased |
| `ask_repeat` | Può ripetere, per favore? | Replays the last NPC audio locally, slower, with no AI call. A third repeat in the same beat drains one patience tick |
| `not_understood` | Non ho capito | The AI rephrases the last line more simply. Patience is untouched |
| `defer_callback` | La richiamo più tardi | Ends the call gracefully, with branch effects (below) |

Each move lights a chip on the end postcard the first time it is used.

### Deterministic consequences

**Market**
- The AI reports facts from the closed set `item:pomodori` and `item:basilico`. The Errand is done only when both are confirmed.
- If one item is missing, the Errand stays open and the stall stays active. Coming back gives Rita's line "Ancora qui? Cosa le serve?"
- If the turn cap (8) is hit, Rita bags the tomatoes by default with the authored line "Le do i pomodori, va bene?" Basil stays open.

**Phone call**

| Outcome | How it happens | Consequence |
|---|---|---|
| `agreed_arrive_now` | The learner says they're coming | Davide waits. Door micro-beat at Casa. Parcel ✓ "Ritirato" |
| `agreed_neighbor` | The learner asks him to leave it with the neighbor | Parcel ✓ "Dal vicino", no extra beat |
| `defer_callback` | La richiamo più tardi | Davide: "Va bene, lo lascio all'edicola." Warm mood. Edicola micro-beat |
| `patience_out` | Silence or confusion drains patience | Davide: "Non la sento… lascio l'avviso." Edicola micro-beat |
| `missed` | Not answered within 2 × 3 rings | A voicemail line plays (authored, captions offered). Edicola micro-beat |

Every branch completes the Errand. They differ in route, NPC mood and the line
on the postcard. A missed call is a story, not a failure.

**Trattoria**
- Chiara's interruption gives the outcomes `accepted_company`, `declined_company` or `ignored`. If she is ignored, she says "Vabbè, ci vediamo lunedì!", leaves, and her mood is shown on the postcard.
- If the learner accepted, Nino switches to "Allora, per due?" and Chiara orders for herself.
- The AI reports `order_placed`. If the turn cap (10) is hit, Nino says "Le porto il piatto del giorno, va bene?" and the order is placed with that consequence.
- `order_placed` triggers the ending.

**Lunch with open Errands.** If the learner reaches the Trattoria while the
market Errand is still open, L2 asks: "Lunch now? The basil's still at the
market." The learner can go anyway, and the postcard records "Basilico
dimenticato."

**Seeded variants.** Each authored point has two variants: the reason for
Davide's call, Chiara's line ("Mi siedo con te?" or "Hai visto la mail di
Marco?"), and Rita's upsell. The seed is the attempt number, so a replay feels
different but stays reproducible in tests.

### Pressure bands (from proficiency)

Map the existing learning-profile proficiency to three bands:

| Band | First nudge | Patience tick | Ticks | NPC style |
|---|---|---|---|---|
| low | 9s | 9s | 3 | short sentences, TTS 0.9, captions on outside calls |
| mid | 7s | 7s | 3 | natural, TTS 1.0 |
| high | 5s | 6s | 3 | natural with fillers, overlaps, TTS 1.05 |

Phone calls never show captions by default, in any band, because real calls
have none. Captions are available as help.

## Coach (L2) by your side

The coach is the existing L2 face in the HUD. NPCs never see or hear L2. Help is
**authored per Beat and deterministic**, so it costs no AI call:

1. **Nudge**: one English line about what to do, plus two Italian chunk cards. For example: "Sounds like a delivery. Find out who's calling." with «Chi parla?» and «Un attimo, per favore».
2. **Meaning**: a transcript and translation of the last NPC line. The translation comes from the turn output.
3. **Line**: one full suggested Italian reply.

Tapping a chunk card or a suggested line puts it into the composer, and the
learner sends or says it. Help is never sent for them. The help level used is
recorded per Beat.

**Proactive freeze nudge.** When the first silence threshold passes during an
Interruption, the L2 face shows its attentive expression and offers one line,
for example "Frozen? Buy time: «Un attimo, per favore.»" This happens at most
once per Encounter.

The voice follows `l2-character.md`: short, dry, warm, and never grading the
learner. Examples:

- Intro: "Saturday. Three errands, one parcel lost somewhere in the Italian postal system. I'm right here if a sentence ambushes you."
- After a first repair: "«Può ripetere» isn't weakness. It's how phone calls survive."
- Ending: "You answered a stranger's call in Italian. That's the scary one."

## AI responsibilities and bounded schema

**The engine owns:** the world, avatar position, walk graph, hotspots and gates,
Errands, Encounter and Beat state machines, Interruption triggers, timers and
patience, Repair Move effects, turn caps, fallbacks, help ladder, seeds,
consequences, completion and the postcard. It is pure TypeScript with
serializable state and snapshot/restore.

**The AI owns** one thing: given the current Beat, it speaks as the cast and
classifies the learner's utterance into closed enums.

Add a workload `lifeEncounterTurn` to `STANDARD_AI_MODEL_POLICY` using
`TERRA_LOW` (`gpt-6.1-terra`, reasoning `low`). That model is already the
standard route for roleplay turns, so it is available. No medium-effort
workload is needed because v1 has no AI reviewer. Call it through
`structuredOutput` in `convex/platform/ai/service.ts`, which provides tracing
via `observeGeneration`. Keep the prompt in
`convex/domains/<owner>/prompts/life-encounter-turn.prompt.ts` and register it
in `docs/ai-prompts.md`.

Input, built by the engine:

```ts
{
  encounterId, beatId, band, slowed: boolean, learnerName,
  cast: [{ id, name, role, speakingStyle, privateFacts }],   // authored
  beatGoal: string,                                          // authored, English
  allowedMoves: LearnerMove[], allowedOutcomes: string[], allowedFacts: string[],
  transcript: last 12 lines [{ speaker, it }],
  learnerUtterance: string, preclassifiedMove?: LearnerMove  // from local matcher
}
```

Output (zod, strict):

```ts
{
  npcLines: Array<{ speakerId: CastId; it: string /* ≤ 25 words */; en: string }>, // 1–2
  learnerMove: "answer_call" | "ask_identity" | "ask_wait" | "ask_slower" | "ask_repeat"
             | "not_understood" | "defer_callback" | "greeting" | "confirm" | "decline"
             | "request" | "provide_info" | "small_talk" | "closing" | "off_topic"
             | "unintelligible",
  facts: string[],                 // subset of allowedFacts, e.g. "item:basilico"
  proposedOutcome: string | null,  // must be in allowedOutcomes
  npcMood: "neutral" | "warm" | "impatient" | "confused",
  languageNote: { learnerSaid: string; better: string; why: string } | null
}
```

The engine drops any outcome or fact that is not allowed, never lets AI text
change state, and applies the turn caps. The AI never chooses the next Beat.
Opening lines, Interruption openers, gate lines, fallbacks and micro-beats are
authored Italian. Their TTS is generated ahead of time and cached through the
existing TTS cache, so the most important moments never wait on a model call.

**Failure.** If an AI call fails, retry once. If that also fails, play the
NPC's authored fallback line and show the Beat's chunk cards as tap replies.
On the phone the fallback is diegetic: "Scusi, la linea è disturbata…"

**Voice.** Learner speech uses the existing recorder and `transcribeAudio`
(`mistralai/voxtral-mini-transcribe-3-0` through OpenRouter). NPC speech uses `generateSpeechAudio`
(`gpt-4o-mini-tts`) with the available voices, distinguished by rate and
instructions. Phone audio goes through a WebAudio band-pass filter (about
300 to 3400 Hz) so it sounds like a phone line. This is cheap and it carries a
lot of the game feel. v1 does not use realtime or full-duplex voice.

## Screen layout

The world is the screen. Dialogue never replaces it.

**Desktop and tablet landscape (≥ 1024px)**

```
┌────────────────────────────────────────────────────────────┐
│ [Errands card]                              [12:30] [🔊] │
│                                                            │
│              isometric block, full-bleed                   │
│        (camera eases toward the active hotspot)            │
│                                                            │
│  ┌ NPC portrait + patience ring ─────────────┐   (L2 face) │
│  │ "Mezzo chilo di pomodori?"   [▶ replay]   │             │
│  │ [🎤 hold Space]  [type…]       [? help]   │             │
│  └───────────────────────────────────────────┘             │
└────────────────────────────────────────────────────────────┘
```

**Phone (< 640px, portrait)**: the world takes the top ~58% and the camera
follows the avatar. The Errands card collapses to a pill. The Encounter dock
takes the bottom ~42%, with the mic button in thumb reach, keyboard behind a
toggle, and help as an icon next to the L2 face. **An incoming call takes the
full screen like a real phone**: caller "Numero sconosciuto", accept and
decline buttons. Once answered, it shows a call timer, the caller ID card,
mute, and the reply mic. On desktop the call slides up as a phone-shaped panel
at the bottom right and the world dims.

**Movement.** Tap or click a hotspot, or tap the ground near one, and the avatar
walks the walk graph. On keyboard, Tab and arrow keys cycle hotspots and Enter
walks. There is no free movement or collision. Hotspots show a soft ring and a
name label in Italian. The active Errand's hotspot gets a small bouncing marker.

**HUD.** The HUD uses L2 tokens: Inter, card surfaces, a single accent, the
companion face. There are no coins, XP, stars or levels. Motion and sound follow
`DESIGN.md`. The ending postcard is the only hero moment.

## Art direction

The look is a cozy, premium indie isometric diorama, in the family of the
reference farm image. It should be adult and warm rather than childish. The
world is a painted Italian corner; the UI on top of it is calm L2. Use a warm
Mediterranean palette: terracotta, ochre, cream plaster, sage and olive greens,
with sky-blue accents. Late-morning light comes from the upper left, and the
12:30 clock jump shifts to a slightly warmer grade with a CSS filter.
Characters are small chibi-proportioned adults (about 3 heads tall) with clear
silhouettes, plus bust portraits in the same style for the dock.

**Asset list for the parent agent:** 1 block background at 3840×2160, with no
text and no people. 1 optional transparent foreground layer for tree and
awning occlusion. 1 avatar sprite set (idle and walk, 2 directions, mirrored for
the other 2). 4 NPC sprites with 4 matching bust portraits (Rita, Davide, Nino,
Chiara). Prop sprites for the parcel, the plate and the shopping bag. Place
names and signs are rendered in the DOM, not baked into the art.

**Recommended background prompt:**

> True isometric (2:1) cozy diorama of a single small Italian neighborhood block on a sunny Saturday morning, floating on a soft cream background with ~8% empty margin, 16:9, 3840×2160. Premium indie cozy-game illustration: clean soft shapes, gentle ambient occlusion, subtle painterly texture, crisp edges. Center: a small cobblestone piazzetta with a round stone fountain and a lemon tree in a large terracotta pot. Top-left: a three-storey ochre apartment building with green wooden shutters, flower-box balconies, a dark green front door with a brass intercom panel and two stone steps. Top-right: a trattoria with a terracotta tile roof, a burgundy-and-cream awning, three small outdoor tables with checkered cloths and wicker chairs. Bottom-left: a fruit and vegetable market stall with a green-and-white striped awning, crates of red tomatoes, potted basil, lemons and zucchini. Bottom-right: a small green newspaper kiosk and a wooden bench under a plane tree. Wide, clear cobblestone paths connect all five places in a loop, with open walkable space in front of every doorway and stall. Warm Mediterranean palette of terracotta, ochre, cream plaster, sage and olive greens, soft sky-blue accents; late-morning light from the upper left with soft long shadows. No people, no animals, no vehicles, no text or lettering on signs, no UI, no logos. Calm, adult, lived-in mood.

Generate the sprites with the same style sentence and lighting, on transparent
backgrounds.

## States

- **Episode:** `intro → exploring → in_encounter → (interruption) → … → ending → postcard`. Pausing is available from any state.
- **Encounter:** `approaching → npc_speaking → awaiting_learner (patience running) → resolving → beat_complete | encounter_complete`.
- **Call:** `ringing → answered_waiting (Davide silent until the learner speaks) → in_call → ended | missed → voicemail`.
- **Loading:** walking covers the latency of starting an Encounter. During an AI turn, the NPC shows a "…" bubble on the sprite, or line hiss on the phone. The patience timer is paused while the engine waits.
- **Learner with no Italian profile:** "This episode is Italian-only for now." and a link back.
- **Mic denied or unavailable:** the keyboard becomes primary. Nothing else changes.
- **Sound off:** captions are forced on everywhere, including calls, and the ringtone becomes a visual vibration. The episode stays complete with no sound.
- **Reduced motion:** the avatar jumps between nodes with a fade, there is no camera easing, and the patience ring becomes a segmented bar.

## Retry and completion

- There is no game over. Every Encounter resolves through an outcome, a cap fallback or patience running out.
- The pause menu has **Restart this encounter**, which restores the engine snapshot taken when the Encounter began, and **Restart episode**.
- **Completion** happens when `order_placed` fires. The postcard shows what happened in one Italian line per Errand with an English gloss (for example "Il pacco: all'edicola"), the Repair Move chips lit or dim, the number of freezes (patience ticks lost), and the highest help level used. It closes with an optional "What you said → a more natural way" list built from `languageNote`, at most 3 items. Actions: **Play again**, which starts a new seed, and **Leave**.
- v1 keeps no score, no rating and no stored progress. Refreshing the page restarts the episode.

## Placement and observability

- A new paired domain: frontend `src/domains/life-episode/` holds the engine, authored content and UI; backend `convex/domains/life_episode/` holds the turn action and prompt. A thin route at `src/app/life/page.tsx` sits inside the authenticated shell, behind `FEATURES.LIFE_EPISODE_ENABLED`. The episode does not appear in navigation or in Practice.
- For coach-capability and usage gating, follow the same check that roleplay turns use. Do not add an auth bypass.
- PostHog events: `life_episode_started`, `life_encounter_completed` {encounterId, outcome, turns, silenceTicks, repairMoves[], maxHelpLevel, inputModality}, `life_call_resolved` {outcome}, `life_coach_help_used` {level, beatId}, `life_ai_turn_failed`, `life_episode_completed` {durationS, branches, seed, attempt}. AI traces carry the learner, learning profile, episode id and encounter id.

## Explicit exclusions (v1)

Excluded from v1:

- A multi-day loop, a day clock simulation, needs, inventory, money or economy, coins, XP or levels.
- Avatar customization, free movement, collision, NPC schedules or wandering.
- Generated maps, scenarios or NPCs, and runtime image generation.
- Any language besides Italian.
- Realtime or full-duplex voice, and pronunciation or accent scoring.
- Persistence or resume, Activity Evidence, Learning Plan completion, Term saving or SRS, and an entry point from Practice or Home.
- Replacing Roleplay, multiplayer and sharing.
- Ambient soundscape beyond the ringtone and phone filter. Ambience is optional.

## Acceptance criteria

1. With the flag on, an authenticated Italian learner can open `/life` and play from the intro to the postcard on desktop and on a 390px-wide phone, with no horizontal scroll.
2. The avatar walks between all five hotspots by pointer and by keyboard. The Trattoria refuses entry with Nino's line until the parcel and call are resolved and the clock has jumped.
3. The phone rings on the first walk after the market, or 45s after the start. A missed call, `defer_callback`, patience running out, `agreed_arrive_now` and `agreed_neighbor` each lead to the parcel consequence in the table, and every branch completes the parcel Errand.
4. Each of the six Repair Moves, said or typed in a common variant, produces its deterministic effect before or without an AI call. `ask_repeat` replays the line locally; `ask_slower` makes later NPC audio slower.
5. Staying silent in an Encounter drains patience according to the band, and Repair Moves do not. During an Interruption, the coach's freeze nudge appears once.
6. In the Trattoria, Chiara interrupts on the second learner turn. `ask_wait` pauses Nino's patience. The accept, decline and ignore outcomes each change the rest of the scene as specified.
7. When a model returns an outcome or fact that is not allowed, state does not change. A forced AI failure plays the authored fallback and shows tap replies, and the episode can still be completed.
8. The help ladder exposes Nudge, Meaning and Line. Chunk cards fill the composer and are never sent automatically.
9. Engine tests cover: every phone-call branch, both market cap paths, the Trattoria company outcomes, the turn-cap fallbacks, snapshot restore, and seeded reproducibility. The AI is stubbed at the turn boundary.
10. With sound off, the full episode can be completed using captions. With reduced motion, the avatar does not glide and the camera does not ease.
11. `lifeEncounterTurn` runs on `gpt-6.1-terra` with reasoning `low` and appears in AI traces. All listed PostHog events fire.
12. `pnpm run lint` and `pnpm run build` pass with no new warnings.

## What would tell us it works

- **Learning signal:** across the two Interruptions, the share of Beats where the learner uses a Repair Move instead of losing patience. On a second play, the maximum help level and the number of silence ticks should both drop.
- **Engagement guardrail:** the episode completion rate, and the rate of voluntary **Play again**.
- **Falsifier:** if most Encounters are finished through Level 3 suggested lines or tap fallbacks, the design is a choose-your-own-adventure rather than practice in getting language out under pressure. In that case, rethink the help ladder before adding any world.

## Open decisions for the parent

- `DESIGN.md` is calm and restrained, and says the sound system fetches no audio files. This episode needs illustrative world art and a diegetic ringtone. The proposal: treat world art and world audio as content inside the experiment, keep the HUD on L2 tokens, and refresh `DESIGN.md` only if the experiment graduates.
- Whether Encounter turns count against the coach usage budget. Default to whatever roleplay turns do.
