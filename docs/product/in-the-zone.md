# In the Zone

In the Zone is for the moments when a learner has a few minutes and no plan: in
bed at one in the morning, on the bus at eight, waiting for lunch. One button
starts it. L2 decides everything else, so the learner never has to choose what
to practise, how long for, or how hard it should be.

## What it feels like

A short text conversation with L2, and nobody else. L2 writes one short line.
The learner picks one of three real replies, all of them right, and L2 reacts to
the one they picked before it writes the next line. Tired learners tap a reply.
With more energy, they pick the missing word in their reply, then type it, then
write the whole reply. The screen keeps one shape the whole time: L2's face in
the sky at the top, the conversation in the middle, and the replies at the
bottom with one line that says what to do.

## The rules

- **It opens at once.** The next session is prepared while the learner is
  elsewhere, and its first lines are written then. If they are not ready, L2
  opens with a handwritten greeting while the rest is written.
- **L2 is the only voice.** No characters and no story. Roleplay is where other
  people live.
- **The energy dial decides how much to say.** It starts from the hour (low late
  at night) and the last session, and moves with every answer: a quick right
  answer raises it, a slow one or a miss lowers it. It steps up only after two
  right answers in a row, one level at a time, and steps down straight away.
  The learner never sees a level, a score or a dial.
- **English is one tap away, never in the way.** Every bubble and every reply
  has Listen and Translate beside it. Nothing is translated until the learner
  asks.
- **It gives the learner time to read.** L2 reacts, pauses, shows it is typing,
  and only then writes its next line, so two bubbles never land at once.
- **It stops by itself.** After the learner's usual number of replies at this
  hour, L2 asks whether to stop. "A bit more" adds four.
- **Leaving is instant.** Finish is always there and never waits for a model.
  Closing the app means the same thing. Coming back within a few hours carries
  on the same conversation.
- **A miss never lowers a word.** The right reply sits under what the learner
  wrote, and the word comes back in a later line. Help, a tap, or a miss means
  the word can't level up this time.
- **Level-ups appear where they happen**, under the reply that earned them, and
  again at the end.
- **The Battery grows in sight.** The header shows the Language Battery with
  what this session has added in green. Tapping it shows this session so far:
  the gain, how many replies were right or corrected, and each word used, with
  how it went and where it now stands in the Library.
- **It never says what the learner's gender is.** The writer is told to avoid
  it, and lines that still give it away are dropped.

## Code and models

Code decides everything that has to be instant or certain: the energy dial, what
the learner is asked to do, when to offer to stop, the
topics for the hour, the greeting, grading, the Battery and level-ups.

DeepSeek writes one exchange at a time, after the learner answers, so L2's next
line can follow up on what they actually said: L2's line, three replies with
their meaning in English and one word to practise, and L2's reaction to each
reply. Only the first line is written ahead, so opening is instant; after that,
the second or so it takes shows as L2 typing. It is the same L2 as in Chat: the
same character and the same voice, with the glue words, reactions and the odd
emoji of how people really text. A line L2 already sent is never sent again.

A session moves through a few topics. The first line greets the learner and
names the topic, so they always know what the chat is about. L2 stays on a
topic for a few exchanges, following up on each answer, and moves to the next
one with a short bridge, like "by the way…".

No two sessions should feel the same. Each session draws its own topics at
random from a wide pool, starting with one that fits the hour, mixed with the
learner's interests and skipping recent ones. Each topic opens a different way
(a choice between two things, a bold opinion, a guess about them, a
would-you-rather…), and each follow-up takes a different move, both picked at
random. The handwritten greeting and the offer to stop come in several wordings.
The prompts describe what a good line does and never show a sample line, so the
model has nothing to copy. It picks up due words from the Term library where they fit, brings
back words the learner missed, and notes lasting facts the learner shares. When
the learner writes their own reply, DeepSeek reads it, corrects it gently and
answers it, in about a second and a half.

## What it remembers

Facts the learner shared, recent topics, words they missed, the energy they
ended on, and when they last played. It does not read the main chat history and
does not write to it.

## The Language Battery

Three answers are worth 0.75 of a credit, each further answer adds 0.25, and one
session is capped at 2. A session writes one Activity Evidence row and updates
it, so closing the app halfway loses nothing. It never ticks off a planned
Activity.

## When models are slow, down, or used up

If L2's reading of a written reply takes too long, the conversation carries on
and the reading is added when it arrives. If nothing is written ahead, L2 shows
it is typing; if writing fails or the day's allowance runs out, L2 offers to
stop. The daily amounts live in `convex/domains/zone/ai_allowance.ts`.

## Switching it off

Set `L2_ZONE=0` on the deployment. Home loses the button, the practice list
loses the tile, and L2 stops offering it. App builds older than the feature have
no `/zone` screen, so keep it off until the first build with it is released.
