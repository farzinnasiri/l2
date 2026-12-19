# In the Zone, next: engineering plan

The product direction is settled (the Gemini and Claude research, 2026-12-19).
This file holds the engineering audit and the designs for it. It is a working
plan, not a reference: delete it once the work ships and
`docs/product/in-the-zone.md` describes the result.

Constraints from Farzin:

- The screen stays as it is. Only small, careful additions.
- The magic is internal.
- Breaking changes are fine. Zone data can be wiped.
- Keep the code lean.
- Prompts describe what a line does and never show a sample line.

## 1. Audit: what the current Zone can and can't carry

What to keep, because it already works:

- Instant entry from a prepared session.
- One exchange written per answer, after the answer, so L2 follows up on it.
- Pre-written reactions, so the reply always lands at once.
- Grading and level-ups through the Term Library.
- The Battery.
- The closing offer.
- Idle and resume.
- The gender guard.
- Access allowances.

Limits that block the new direction:

1. **One dial does two jobs.** `flow.energy` sets both how much the learner
   has to do (tap, fill, type, write) and nothing else. Quick right answers
   raise it, so fast tapping brings the keyboard by the fifth reply, even after
   "Sono a pezzi". There is no separate notion of how sophisticated the
   language should be. That comes only from `profile.proficiency`, fixed.
2. **No exchange has a purpose.** The writer only knows the topic and the
   stage (first, open or continue). Topics rotate every 4 written exchanges.
   The writer prompt forbids teaching. Nothing decides what an exchange is
   for.
3. **The only language Zone tracks is Library words.** It works from:
   - `due` and `known` from the Term Library;
   - `missedWords`, 6 strings;
   - one model-picked `word` per reply.

   Nothing remembers a phrase Zone itself taught, and nothing tracks the
   steps from meeting a phrase to owning it.
4. **Picked replies become biography.** `learned` facts are mined from the
   whole chat, including replies the learner only tapped. A playful
   prewritten answer can become "they love karaoke".
5. **Replies have no consequences.** The one exception is the closing offer
   (`STOP_REPLY` and `MORE_REPLY` in `closeTurn`). That mechanism is the seed
   of the new design.
6. **Fill costs two taps.** The learner picks a meaning, then the word.
7. **Wrong words come from the model.** For grammar (ci vuole vs ci vogliono),
   distractors have to be exact, so they must be authored.
8. **Zone is text only.** The prompt forbids photos and messages have no media
   field. Scene description already generates images with Gemini Flash Image
   into Convex storage. That route can be reused.
9. **Memory is one small document.** `zoneMemories` keeps 8 facts, 16 topics,
   6 missed words and the last energy. That is fine for its job, but there's
   no room for a per-expression history.
10. **Speed is fine.** The writer (DeepSeek 1214, about 0.6–1.5 s) runs while
    the client shows the reaction, a pause and typing, about 2.3–3.4 s. Lines
    authored in code can be instant.

## 2. Design A: a director in code, an authored catalog, journeys

### New concepts

Each concept has one name, the same in code and docs.

- **Expression.** An authored unit of language that Zone teaches. Kinds:
  - phrase (Dov'è la fregatura?)
  - control (Dammi un indizio)
  - idiom (fare le ore piccole)
  - discovery (magari, two meanings)
  - pattern (ci vuole / ci vogliono)
  - tone (Ma anche no)

  They live in a catalog per language in code:
  `convex/domains/zone/catalog/it.ts`.
- **Journey.** One learner's progress with one expression:
  met → understood → chosen → recalled → owned. A row per learner per
  expression.
- **Beat.** What the next exchange is for:
  - chat
  - introduce
  - unpack
  - clue
  - recall
  - revisit
  - contrast
  - photo
  - reveal
  - callback
  - hint
  - closing
- **Action.** What a reply does when it is chosen:
  - explain
  - clue
  - reveal
  - you pick
  - I lead
  - change topic
  - easier
  - another
  - stop
  - more

  These generalise `STOP_REPLY` and `MORE_REPLY`.
- **Effort and Reach.** Effort is how much the learner is willing to do
  (input mode). Reach is how sophisticated the Italian can be. They are two
  dials and never move each other.
- **Reference.** A shared moment L2 can call back to, like the tiny
  apartment.
- **Style.** How the learner likes to sound, from the tone of the replies they
  pick.

### Director (deterministic, pure)

`director.ts` decides the next beat before the writer runs.

Inputs:

- the last reply's action
- the session agenda
- the beats so far
- Effort
- journeys that are due
- ready photos
- the hour

Rules:

1. **An action wins.**
   - explain → unpack
   - clue → clue
   - reveal → reveal
   - change topic → chat on the next topic
   - I lead → a write turn
   - easier → Effort floor, tap only
   - another → the same beat kind again
2. **The agenda is set when the session is prepared:** one new expression and
   one returning (due) expression. One more new expression for every 6
   answers past the usual length.
3. **Spacing.**
   - Introduce early (exchange 2–3).
   - Recall 2–4 exchanges later.
   - Revisit somewhere in the middle.
   - At least one chat beat between two teaching beats.
   - At most one photo per session.
4. **Weighted random choice inside those rules**, seeded per session, so no
   two sessions run the same order.
5. **The beat's shape follows Effort.**
   - At low Effort, a recall is a one-tap cloze.
   - At higher Effort, the learner types it.
   - Write turns come only after "I lead", or at high Effort in the daytime
     for someone who has typed by choice before.

### Effort and Reach

- **Effort** starts from the hour and the last session.
  - It drops on:
    - a skip
    - a slow answer
    - a typed miss
    - leaving a typed turn
    - "easier" (Sono a pezzi)
  - It rises only when the learner opts in:
    - "I lead" / Ci penso io
    - choosing to type
  - It never rises from fast taps.
- **Reach** starts from proficiency and moves with journey evidence: quick,
  unaided recalls. It sets:
  - the expression level the agenda draws from;
  - how close the distractors are;
  - whether the English cue shows on recall turns.

### Writer

Same model, same single call per exchange. The prompt gains one block: the
beat brief. It says:

- what this exchange is for, in plain words;
- the target expression, with its meaning and gist;
- any fixed reply it must make sense with (an authored control phrase or a
  recall cloze);
- for a photo, the photo's description.

There are still no sample lines. The catalog is the curriculum, not style.

Each reply in the output gets a `tone`. Code then checks the result:

- the fixed reply is present (it is put back if it is missing);
- the target appears in the message or a reply (matched against the
  catalog's forms).

If the check fails, one retry. Then the exchange falls back to a chat beat.

Facts are learned only from replies the learner typed. Every line handed to
the writer is marked picked or typed.

### Journeys

Journeys are updated in `settleTurn`, by code:

| Stage | How it's reached |
|---|---|
| met | The expression was in L2's line. |
| understood | The learner asked "in che senso" about it, or picked a reply that answers it. |
| chosen | The learner picked a reply that contains it. |
| recalled | An unaided cloze was right. |
| owned | Typed unprompted, matched by its forms, or recalled on two different days. |

Spacing goes by stage: 1, 3, 7 and 21 days. A miss moves the journey back one
stage and makes it due tomorrow.

The Term Library keeps owning saved words and their levels. Saving an
expression from the ending adds it to the Library, as Save does now.

### Pattern hints

When a pattern journey has two misses, code inserts the catalog's authored
hint as two L2 lines (Un minuto → ci vuole. Due minuti → ci vogliono.). No
model is involved.

### Photos

- **A shared pool.** `zoneMedia` is one global table, filled by a daily cron:
  1. Helium turns an authored premise into an image prompt, an English
     description and the payoff.
  2. Gemini Flash Image draws it.
  3. It is stored with status ready.
- **Learners.** Per learner, `zoneMemories.seenMedia` keeps a photo from
  coming back.
- **Phase 1.** Only photos with no text in them, and the reveal is a withheld
  photo: the learner taps Fammi vedere.
- **Phase 2.** A cropped first view, with the box found by a vision call.

### Data

The data is wiped once on dev.

- **zoneSessions:**
  - `flow.energy` becomes `effort` and `reach`;
  - adds `agenda` (expression ids, photo id) and `beats` (recent kinds);
  - exchanges gain `beat`, `expression`, `media`;
  - replies gain `action`, `expression`, `tone`;
  - messages gain `typed`.
- **zoneMemories:** adds `style`, `references` (cap 12) and `seenMedia`
  (cap 100). Facts come only from typed replies.
- **zoneJourneys (new):**
  - fields: profile, expression id, stage, counts, misses, lastAt, dueAt,
    contexts (last 3 topics);
  - indexed by profile and dueAt, and by profile and expression.
- **zoneMedia (new, global):** storage id, premise, description, details,
  status, created.

### UI additions

1. An L2 bubble can hold a photo. Tap to see it full screen.
2. Recall turns show the dashed reply at once, with three words in the tray.
   One tap.
3. The ending's Save covers expressions as well as words.

### Phases

1. **Foundations, behaviour unchanged.**
   - Wipe the data.
   - Split Effort from Reach.
   - Learn facts only from typed replies.
   - One-tap recall.
   - A director that only returns chat.
2. **Catalog and journeys.**
   - Italian pack v1, about 60 expressions.
   - introduce, unpack, clue, recall and revisit.
   - Control actions.
3. **Photos.** The pool, the photo and reveal beats, the photo bubble.
4. **The rest.** Patterns and contrasts with hints, style, references and
   callbacks.
5. **Other languages.** Packs for German, Spanish and French. Until then they
   get chat beats only.

### Risks

- **Every learner meets the same catalog.** It is the curriculum, so that's
  intended. The choice inside it is random and by level, and the writer
  composes every line around it.
- **The writer ignores the brief.** Code verifies the result and falls back.
- **The prompt grows.** Only the current beat's brief is sent.

## 3. Design B: the teacher plans between sessions

An independent second design, made without seeing Design A.

**Its core.** When a session is prepared (already 20 minutes after the last
one ends), code picks the session's agenda from an evidence log. Then a model
writes a per-session "kit" of carrier sentences, clues and explanations, and a
second model checks it. Live, a small cursor orders the agenda's beats and the
writer chats around the checked pieces.

**Its other choices:**

- **Language memory is an append-only log** (`zoneTraces`: met, noticed,
  chose, recovered, produced, missed, revealed), for catalog items and Library
  words alike.
  - Stages are worked out on read, the way `learner_state/outcomes.ts` does,
    so changing a rule never needs a migration.
  - "Owned" means recovered or produced in two sessions at least 48 h apart.
  - Spacing makes an item eligible rather than due. The agenda picks among
    eligible items by how well they fit today's topics.
- **Facts move to the reply judge**, which only ever reads text the learner
  wrote.
- **A consequential reply's payload is its pre-written reaction.** The clue,
  the simpler line and so on, so tapping it never waits for a model.
- **Photos are made on demand at prepare time and checked by a vision model**
  (is the detail visible, is there no text in it). They are reused across
  learners by subject. No cron.
- **The pattern reveal uses the existing note row** under the learner's reply.
- **Translate taps are logged as "noticed"**, a free signal.
- **Writing an exchange per possible reply** is held back as a last-resort
  speed phase.

## 4. Comparing them

| Question | A | B | Final |
|---|---|---|---|
| Where planning lives | Per turn, in code | Agenda at prepare, cursor per turn | **B.** The agenda at prepare, a pure cursor per turn that also reacts to actions. |
| Who writes the sentences | The live writer, around authored targets | A kit written ahead and checked by a second model | **A.** The kit adds a model call, a checker, cost and a cold-start gap, and it's written before the learner's mood that day is known. The live writer is more personal. Accuracy comes from the authored parts (gloss, sense, forms and distractors, reveal note, and authored carriers for the subtlest items) plus code checks. |
| Language memory | A journey row with a stored stage and due date | An append-only log, stage worked out on read | **B.** Simpler writes, rules can change without migrating, Library words share the log, and it follows a pattern the code already has. |
| Scheduling | Fixed due dates | Eligible after a gap, picked by fit | **B.** |
| Facts | Mark lines as picked or typed | Learned only by the reply judge | **B.** Smaller and can't leak. |
| Consequences | Next beat forced by the action | Payload in the pre-written reaction, effect in code | **Both.** The payload goes in the reaction, so it's instant. The effect (effort floor, topic change, I lead) is code. |
| Photos | Daily cron pool | On demand at prepare, vision-checked, reused | **B**, with photo premises authored in the catalog. |
| Pattern struggle | Two authored L2 lines | The existing note row | **B.** No new UI. |
| Effort vs language level | Effort / Reach | Effort / Stretch | Agreed. Name: **Stretch**. |

## 5. Final plan

### How it works

1. **Prepare (code only, minutes ahead).**
   - `pickAgenda` reads the learner's recent traces (bounded) and the
     catalog, then picks:
     - one new item
     - one returning item
     - maybe a shared joke to call back
     - maybe a photo
   - If the photo isn't in the shared pool yet, it is drawn and checked in
     the background. Until it's ready, no photo beat is planned.
   - The first exchange is written ahead, as today.
2. **Each turn (code, then one model call).** The cursor, a pure function,
   picks the beat in this order:
   1. the effect of the last reply's intent
   2. a planned agenda beat whose turn has come
   3. chat

   The writer gets one beat brief. Any fixed reply (an intent phrase or the
   item's carrier) goes in by code. The writer writes L2's line, the other
   replies, and every reaction, including the payload of an intent reply.
   Code checks the item is really there and otherwise falls back to chat.
3. **Settle (code).**
   - Apply the intent's effect.
   - Append traces.
   - Count the voice the learner picked.
   - Grade and level up Library words as today.
4. **Effort and Stretch.**
   - Effort decides tap or keyboard.
     - It starts from the hour and recent sessions.
     - It drops on skips, slow answers, leaving a typed turn, and "Sono a
       pezzi".
     - It rises only when the learner opts in ("Ci penso io").
   - Stretch decides how hard the Italian is:
     - which items the agenda draws from;
     - how close the wrong choices are;
     - whether the English cue shows.

     Quick right answers raise Stretch, never Effort.

### The catalog (authored, reviewed, in code)

Each entry holds:

- a key, a kind, the text and its gloss;
- a one-line note on the sense;
- its forms, which double as exact wrong choices for patterns;
- its level and topic tags;
- optional carriers, for subtle items like magari;
- optional photo premises.

Intents are catalog items too, so using one is learning one.

Italian comes first, with about 50 items, each checked against Treccani or the
Crusca. Every language gets its eight intents early.

Prompts still never carry a sample line. The only concrete target text a
prompt carries is the item the learner is learning. That is the curriculum,
not a style to copy.

### Data (Zone data wiped once)

- **zoneSessions:**
  - `flow.energy` becomes `effort` and `stretch`;
  - adds `agenda`;
  - exchanges gain `beat`, `focus` and `photoId`;
  - replies gain `intent`, `item`, `voice` and closed `choices`;
  - messages gain `photoId`.
- **zoneTraces (new, append-only):** profile, item key (catalog or Library
  word), event, effort, session, time.
- **zonePhotos (new, shared):** storage id, subject key, subject, payoff,
  checked, uses.
- **zoneMemories:**
  - `missedWords` goes, since it's worked out from traces;
  - gains `style` and `bits` (at most 6);
  - facts now come only from the reply judge.

### UI (all the learner sees change)

1. A photo inside L2's bubble.
2. A recall turn opens with the dashed reply already there. One tap.
3. Save at the end covers the session's new item.

The pattern reveal uses the existing note row. Intents are ordinary reply
tiles.

### Phases (each one ships on its own)

1. **Foundations, which also fix today's bugs.**
   - Wipe Zone data.
   - Split Effort and Stretch, so fast taps never bring the keyboard.
   - Learn facts only from written text.
   - One-tap recall.
   - Traces for Library words, replacing `missedWords`.
   - A cursor that returns chat.
2. **Intents.** Eight per language. Effects in settle, payloads in reactions.
3. **Curriculum.**
   - The Italian catalog.
   - The agenda.
   - Working out stages from traces.
   - Beats: introduce, explain, recall, revisit, contrast.
   - Exact wrong choices.
   - The pattern reveal.
   - Save.
4. **Photos.** The shared pool with its check, the photo bubble, "Fammi
   vedere", and photos as setter, clue or reward.
5. **Voice and callbacks.** Style counts and shared jokes.
6. **Speed, only if the numbers ask for it.** Writing the next exchange for
   each tap reply ahead of time. Turned on only if the writer's p90 outruns
   the client's reaction and typing time.

The catalogs for German, Spanish and French follow phase 3.

### Tests that earn their place

- The cursor's order.
- Stages worked out from traces.
- Fast taps never raise Effort.
- One session test: an intent's payload lands at once and its effect holds.
