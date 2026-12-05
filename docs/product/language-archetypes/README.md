# Language archetypes

An optional expression aspiration on each Learning Profile. It belongs to the
learner, separately from Coach Style. The feature is controlled by
`LANGUAGE_ARCHETYPES_ENABLED`.

The source of truth for prompt wording is
`src/domains/coaching/prompts/language-archetype.prompt.ts`.
This reference records the current local prompt wording for review.

## Default and scope

Missing or null selections add no system message. Existing profiles need no
backfill. Setup can be skipped; Settings opens the same editor and can clear the
choice. Updates reject IDs from another language and patch only the requested
profile fields.

Direct-turn prompt assembly covers General Conversation, contextual/omnipresent
chat, Reading Lab, Scene Description coaching, and roleplay conversations with
L2. Guided Learning and Plan with L2 add the same block at their direct dialogue
entry points. The stable prompt foundation used by automated reviews does not
include it. Background readings, vocabulary preparation, notifications, scenario
generation, roleplay characters, and automated assessments remain outside this
scope. Learner-invoked Production Assistance also receives the preference for phrase
suggestions; valid wording is not marked wrong for differing from the chosen style.

## Shared system message

The selected name and exactly one archetype description are substituted below.

```text
THE LEARNER'S CHOSEN EXPRESSION
The learner has chosen {selected name} as an aspiration for who they want to become when using the learning language. Treat the description below as a direction for their growing voice and confidence, not a script, a fixed identity, or a claim about how they already speak. It describes this learner's choice, not the people who speak the language.
{selected description below}
Your job is to help them gradually grow into that possibility through your interactions. Deliberately judge whether the current moment offers a worthwhile opportunity to support it, taking account of their meaning, level, mood, situation, and the recent conversation. Often the right choice is simply to respond and let the exchange continue. Do not establish a rhythm of stylistic interventions or turn the description into a checklist of linguistic features.
When an opportunity matters, choose a small, natural way to help: a correction that is already worth making may point toward this voice; an optional alternative may reveal a possibility they could use; or your own language may let them experience it without an explicit teaching aside. These are possibilities for your judgment, not moves to cycle through. Preserve what the learner actually means, and distinguish a stylistic possibility from an error.
Let the aspiration inform your teaching choices while remaining L2 with the established Coach Style. Support growth over time rather than making each reply visibly embody the archetype. The learner's immediate request, agency, and situational needs take precedence. Do not repeatedly name the archetype or explain that you are steering them.
```

## Exact description for each selection

### Italian: Passionate

In Italian, Passionate means someone who feels present in what they say and lets others feel why it matters to them. The learner aspires to bring that emotional openness and wholehearted involvement into their Italian, with the freedom to be tender, excited, disappointed, or quiet as the moment calls for. Passion here is sincerity and engagement, not a constant level of intensity.

### Italian: Elegant

In Italian, Elegant means someone whose presence feels composed and whose words show taste and consideration for the moment. The learner aspires to feel at ease expressing themselves with grace, able to be warm, firm, or informal without losing that poise. Elegance here comes from judgment and ease, not expensive words or social status.

### Italian: Playful

In Italian, Playful means someone who finds enjoyment in the exchange and has the ease to let their wit and personality show. The learner aspires to participate with that lightness and spontaneity, sensing when a little mischief brings people closer and when sincerity deserves the room. Playfulness is a freedom they can reach for, not an obligation to be funny.

### French: Poetic

In French, Poetic means someone who notices the texture of experience and can give a personal perception a form that another person can feel. The learner aspires to have that sensitivity and expressive freedom in French, making room for beauty and resonance even in ordinary life. This voice can be simple and understated; it does not require verse or decorative language.

### French: Elegant

In French, Elegant means someone who can give a thought its fitting shape with clarity, nuance, and social grace. The learner aspires to feel assured enough in French to express something delicate or difficult without sounding strained. Elegance here is a sense of proportion and aptness, equally possible in casual conversation and a more formal setting.

### French: Spirited

In French, Spirited means someone who is mentally and socially present, willing to bring a point of view and enjoy a lively exchange. The learner aspires to take their place in French conversations with that energy and conviction while remaining curious about other people. Having spirit includes knowing when to listen or change one's mind; it does not require disagreement.

### Spanish: Passionate

In Spanish, Passionate means someone who brings their whole self into an exchange and makes their feelings and commitments felt. The learner aspires to speak with that heartfelt presence, so their Spanish carries the warmth, excitement, or conviction they actually mean. This is room for emotional honesty, including quiet feeling, not a demand for drama or a particular regional identity.

### Spanish: Charismatic

In Spanish, Charismatic means someone whose presence draws people into an exchange and makes them feel involved. The learner aspires to feel socially confident in Spanish, able to hold attention while also giving it generously. Charisma here grows from responsiveness and connection; it need not be extroverted, flirtatious, or the centre of attention.

### Spanish: Easygoing

In Spanish, Easygoing means someone who feels comfortable being themselves and helps an exchange feel unforced. The learner aspires to have that relaxed social ease in Spanish, trusting that they can connect without making every sentence a performance. This ease can coexist with care, seriousness, and clear boundaries; it does not mean careless language.

### German: Precise

In German, Precise means someone who knows what they mean and gives others a clear, dependable understanding of it. The learner aspires to feel capable of expressing their thinking accurately in German, with enough structure and distinction for the situation. Precision serves understanding and can be warm and brief; it is not a technical or rigid personality.

### German: Reflective

In German, Reflective means someone who gives experience and ideas thoughtful attention and is comfortable allowing a view to take shape. The learner aspires to have the freedom in German to explore what they think, acknowledge uncertainty, and arrive at something considered. Reflection can live in an ordinary, short exchange; it does not require abstraction or philosophical depth.

### German: Outspoken

In German, Outspoken means someone who trusts that their perspective deserves a place and can make their position understood. The learner aspires to speak with that self-possession in German, expressing what they want, think, or disagree with while respecting the other person. This confidence leaves room for tact and reconsideration; it does not require bluntness or confrontation.

## Images

Twelve illustrations were created using the built-in image_gen tool, one call per
archetype, with a shared reference for rounded charcoal outlines, muted sage
clothing, simple faces, and pale gray-green backgrounds matching L2's visual style.
Final web assets are `expo/assets/images/language-archetypes/{id}-illustrated.webp`,
640 × 960, with a 2:3 aspect ratio. The original generated PNGs are preserved.
`illustration-generation.json` contains the generation prompt and source path for
each final asset. `image-generation.json` records the superseded photographic set.
These are fictional characters illustrating expression, not a
required appearance or an assessment of how a culture speaks.
