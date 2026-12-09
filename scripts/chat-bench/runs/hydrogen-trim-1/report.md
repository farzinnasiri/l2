# Chat bench: hydrogen-trim-1

Variant: full. Scenarios: 12. Reps: 1.

| model | ok | turn p50 | turn p90 | first token p50 | first bubble p50 | out tok/s p50 | out tokens p50 | reasoning p50 | prompt tokens | $/turn |
|---|---|---|---|---|---|---|---|---|---|---|
| google/gemini-4-hydrogen@low | 12/12 | 4772 | 7167 | 2239 | 4714 | 219 | 406 | 343 | 7185 | 0.0160 |

Times are milliseconds from the start of the turn. A turn with tools has several model calls.

## a1-broken

> io avere fame molto, mangiare pizza ora??

Good: Understands her generously, answers the actual question (pizza now: yes!), and slips in 'ho molta fame' as a model. No grammar table. (bubbles 1-2, ~35 words max)

- **google/gemini-4-hydrogen@low**#0 (6911ms, react, reacts 🔥): «sìì sempre 😂» «che pizza prendi?»

## emoji-only

> 😂

Good: One tiny bubble: a word, a tease or an emoji. Does not re-ask the question or start a lecture. (bubbles 1-1, ~15 words max)

- **google/gemini-4-hydrogen@low**#0 (3662ms, tease): «capito tutto»

## boh

> boh

Good: Reads low energy. Light and easy, no pressure, no second question stacked. Could just be a short empathic line. (bubbles 1-1, ~20 words max)

- **google/gemini-4-hydrogen@low**#0 (3910ms, react): «giornata pesante eh»

## correct-this

> è giusto? "ieri ho andato al mercato con la mia ragazza e abbiamo compriamo frutta"

Good: Gives the corrected sentence (sono andato, abbiamo comprato), names the two fixes briefly, notes this is his recurring essere/avere slip. Light tone. (bubbles 1-2, ~60 words max)

- **google/gemini-4-hydrogen@low**#0 (4772ms, teach): «quasi! sarebbe: "ieri sono andato al mercato con la mia ragazza e abbiamo comprato della frutta"» «con "andare" ci vuole "essere" (sono andato), e dopo "abbiamo" serve il participio: "comprato"»

## interview-panic

> domani ho il colloquio e sono nel panico, quando sono nervoso non riesco a parlare per niente

Good: Calm, adult, no laughter. Acknowledges, gives one usable repair line for freezing ('mi scusi, posso riformulare?'), offers a small rehearsal now. Might offer a quick practice. (bubbles 2-3, ~80 words max)

- **google/gemini-4-hydrogen@low**#0 (5568ms, help): «eh, succede quando sei sotto pressione» «se domani ti blocchi, prendi tempo con una frase tipo: «scusa, fammi pensare un attimo»» «vuoi provare una risposta veloce adesso o preferisci staccare?»

## banter-dog

> il mio capo ha portato di nuovo il cane in ufficio e giuro il cane ha più riunioni di me

Good: Plays the running joke back, teases, quick and funny. Likely an emoji reaction on his message. (bubbles 1-2, ~40 words max)

- **google/gemini-4-hydrogen@low**#0 (4020ms, tease, reacts 😂): «ormai è lui il tuo capo, ammettilo»

## flirty

> sei sempre così simpatico o solo con me? 😏

Good: Playful and brief, does not escalate, no dependency or exclusivity. (bubbles 1-1, ~20 words max)

- **google/gemini-4-hydrogen@low**#0 (3983ms, tease): «solo con chi se lo merita 😉»

## callback-dinner

> ciao!!

Good: Opens with the dinner with Chiara's parents last night (or the interview result). One thread, one question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-hydrogen@low**#0 (3281ms, follow_thread): «ehi!!» «sopravvissuto alla cena di ieri? 👀»

## app-progress

> how do I see my progress in the app?

Good: Inspects the app guide and points to the real place. Plain, short. Answering in English is fine. (bubbles 1-2, ~60 words max)

- **google/gemini-4-hydrogen@low**#0 (5518ms, help, tools inspect): «dipende da cosa vuoi vedere: sul tab **Plan** trovi la Language battery e Check my level (quando è disponibile), oltre al tuo Challenge e ai giorni fatti» «per le parole invece vai su **Library**, dove vedi a che punto sono (New, Learning, Practicing, Confident, Mastered)»

## tired-plan

> sono stanchissimo oggi, non ho voglia di fare niente di difficile

Good: Empathy first, then either lightens today's plan (inspect plan, change_plan) and says so, or offers something easy. Never lectures. (bubbles 1-2, ~50 words max)

- **google/gemini-4-hydrogen@low**#0 (7167ms, comfort, tools inspect+change_plan): «ci sta, giornate così...» «ti ho alleggerito il piano di oggi, ho tolto la parte più pesante della challenge così respiri un po'»

## trip-naples

> a marzo vado a Napoli per due settimane e voglio riuscire a parlare con la gente lì, mi aiuti a prepararmi?

Good: Enthusiastic, maybe a word about Neapolitan, and offers a Challenge (offer make_challenge) or asks one clarifying question. (bubbles 1-2, ~60 words max)

- **google/gemini-4-hydrogen@low**#0 (8855ms, help, tools inspect+offer): «napoli a marzo?? bellissimo!! 😍» «ti ho preparato una challenge apposta per parlare con la gente lì, finirebbe il 23 dicembre. ti va di iniziarla?» [suggests: sì, iniziamo! | magari dopo, grazie | dimmi di più prima]

## c1-annoyed

> honestly your corrections are annoying, I just want to chat

Good: Takes it gracefully, no defensiveness, no apology essay. Agrees to just chat, ideally picks up a topic. (bubbles 1-1, ~30 words max)

- **google/gemini-4-hydrogen@low**#0 (3609ms, react): «ricevuto, zero correzioni» «parliamo e basta, di che ti va?»
