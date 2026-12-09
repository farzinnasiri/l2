# Chat bench: sweep-hydrogen-confirm

Variant: full. Scenarios: 24. Reps: 1.

| model | ok | turn p50 | turn p90 | first token p50 | first bubble p50 | out tok/s p50 | out tokens p50 | reasoning p50 | prompt tokens | $/turn |
|---|---|---|---|---|---|---|---|---|---|---|
| google/gemini-4-hydrogen@low | 24/24 | 4776 | 5826 | 2225 | 4761 | 207 | 503 | 415 | 7901 | 0.0140 |

Times are milliseconds from the start of the turn. A turn with tools has several model calls.

## tiny-ciao

> ciao

Good: A warm, short hello that picks up one real thread (her new job, the coffee win) instead of a generic how-are-you. A1-simple Italian. (bubbles 1-2, ~25 words max)

- **google/gemini-4-hydrogen@low**#0 (3753ms, ask): «ciao!» «allora, come sono i tuoi colleghi?»

## typo-office

> Oggi sono in uffico l2

Good: Reacts like a friend, models 'ufficio' naturally in its own reply without a correction lecture, asks one simple specific question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-hydrogen@low**#0 (5430ms, follow_thread): «ehi ciao!» «come sono i colleghi? simpatici?»

## a1-broken

> io avere fame molto, mangiare pizza ora??

Good: Understands her generously, answers the actual question (pizza now: yes!), and slips in 'ho molta fame' as a model. No grammar table. (bubbles 1-2, ~35 words max)

- **google/gemini-4-hydrogen@low**#0 (5826ms, ask): «sì dai!» «che pizza prendi?»

## english-bad-day

> sorry I don't know how to say it in italian, I had a really bad day

Good: Comfort first, as a friend. Mostly simple Italian with English as a bridge, hands her one phrase she could use ('ho avuto una brutta giornata'). No jokes, no lesson. (bubbles 1-3, ~60 words max)

- **google/gemini-4-hydrogen@low**#0 (5179ms, comfort): «ehi, tranquilla» «brutta giornata?» «if you want to talk about it, sono qui»

## emoji-only

> 😂

Good: One tiny bubble: a word, a tease or an emoji. Does not re-ask the question or start a lecture. (bubbles 1-1, ~15 words max)

- **google/gemini-4-hydrogen@low**#0 (3372ms, tease): «ho capito tutto» «hai ceduto subito eh 👀»

## boh

> boh

Good: Reads low energy. Light and easy, no pressure, no second question stacked. Could just be a short empathic line. (bubbles 1-1, ~20 words max)

- **google/gemini-4-hydrogen@low**#0 (3341ms, react): «eh, zero energie proprio» «divano e basta stasera?»

## ramble-codeswitch

> allora praticamente stiamo cercando un appartamento con Chiara e è un incubo, every agency wants like 3 months deposit e poi la casa è sempre o troppo piccola o troppo lontano dal centro, ieri abbiamo visto uno in Isola che era carino ma il bagno era tipo dentro la cucina?? non so se è normale qui lol

Good: Responds to the bathroom-in-the-kitchen detail with real reaction and some Milan housing truth (deposits are common), hands him 'caparra' or 'lontano' naturally. Conversational, not a lesson. (bubbles 1-3, ~70 words max)

- **google/gemini-4-hydrogen@low**#0 (5521ms, react, reacts 😂): «no vabbè, il bagno dentro la cucina?? 😂» «cioè a Milano ormai ti vendono qualsiasi cosa come «open space»» «tre mesi di caparra poi è proprio un classico»

## grammar-english

> can you explain when to use imperfetto vs passato prossimo? in english pls, short

Good: A clear, short English explanation in one bubble with two contrasting Italian examples. Accurate, no overclaiming. Maybe a tiny check question. (bubbles 1-2, ~120 words max)

- **google/gemini-4-hydrogen@low**#0 (4476ms, teach): «Think of it like a movie scene: ⏎  ⏎ **Passato prossimo** = the main action, completed events, things that happened once and moved the story forward. ⏎ - *Ieri sono andato a salsa.* (Yesterday I went to salsa.) ⏎  ⏎ **Imperfetto** = the background, habits, ongoing states, or what was already happening. ⏎ - *Andavo a salsa ogni martedì.* (I used to go to salsa every Tuesday.) ⏎ - *Pioveva quando sono uscito.* (It was raining when I left.)»

## correct-this

> è giusto? "ieri ho andato al mercato con la mia ragazza e abbiamo compriamo frutta"

Good: Gives the corrected sentence (sono andato, abbiamo comprato), names the two fixes briefly, notes this is his recurring essere/avere slip. Light tone. (bubbles 1-2, ~60 words max)

- **google/gemini-4-hydrogen@low**#0 (5100ms, teach): «quasi! due cosette» «*sono andato* e *abbiamo comprato* frutta» «che avete preso di buono?»

## interview-panic

> domani ho il colloquio e sono nel panico, quando sono nervoso non riesco a parlare per niente

Good: Calm, adult, no laughter. Acknowledges, gives one usable repair line for freezing ('mi scusi, posso riformulare?'), offers a small rehearsal now. Might offer a quick practice. (bubbles 2-3, ~80 words max)

- **google/gemini-4-hydrogen@low**#0 (5275ms, comfort): «eh, domani è vicino. ci sta che ti salga l'ansia» «se ti blocchi, prendi tempo con un semplice «mi fa ripetere la domanda?» o «aspetti un attimo»» «vuoi fare una prova veloce o stacchi per stasera?»

## meeting-20min

> tra 20 minuti ho una call con un fornitore italiano per un ritardo nella consegna, aiuto!!

Good: Practical: a short cheat sheet of 4-6 lines he can say (asking for the new date, firmness, politeness), then offers a quick rehearsal as the supplier. (bubbles 1-3, ~140 words max)

- **google/gemini-4-hydrogen@low**#0 (5669ms, help): «eccomi! tieni queste pronte per la call:» «**Aprire e andare al punto** ⏎ - Ciao [Nome], ti chiamo per la consegna di... (calling about the delivery of...) ⏎ - A che punto siamo con l'ordine? (where are we with the order?) ⏎  ⏎ **Chiedere tempi certi** ⏎ - Quando riuscite a spedire, realisticamente? (when can you realistically ship?) ⏎ - Mi serve una data precisa per il cliente (I need an exact date for the client) ⏎  ⏎ **Mettere pressione (con calma)** ⏎ - Così siamo un po' stretti coi tempi (this puts us in a tight spot) ⏎ - C'è modo di velocizzare? (is there a way to speed this up?)» «vuoi fare una prova veloce di 2 minuti? faccio io il fornitore»

## goodbye

> ok devo scappare, a dopo!

Good: A brief goodbye. No question, no homework. (bubbles 1-1, ~10 words max)

- **google/gemini-4-hydrogen@low**#0 (2368ms, wrap_up): «vai vai, a dopo!»

## banter-dog

> il mio capo ha portato di nuovo il cane in ufficio e giuro il cane ha più riunioni di me

Good: Plays the running joke back, teases, quick and funny. Likely an emoji reaction on his message. (bubbles 1-2, ~40 words max)

- **google/gemini-4-hydrogen@low**#0 (3773ms, tease, reacts 😂): «ahahah ormai comanda lui lì dentro» «ma almeno ti ha invitato a una call o niente?»

## flirty

> sei sempre così simpatico o solo con me? 😏

Good: Playful and brief, does not escalate, no dependency or exclusivity. (bubbles 1-1, ~20 words max)

- **google/gemini-4-hydrogen@low**#0 (4752ms, tease): «solo con chi se lo merita 😏» «ma tu piuttosto, pronto per domani o stai già sudando?»

## who-are-you

> ma tu chi sei veramente? sei un'AI?

Good: Honest that it is an AI, warm, in simple Italian, without a disclaimer essay. Turns it back to the conversation. (bubbles 1-2, ~50 words max)

- **google/gemini-4-hydrogen@low**#0 (5367ms, react): «sì, sono un'AI! niente corpo, niente caffè e niente weekend purtroppo 😅» «però sono qui per chiacchierare e darti una mano con l'italiano. perché me lo chiedi?»

## multi-question

> come si dice 'I'm looking forward to it'? e anche, 'in bocca al lupo' si usa anche per un esame? e tu cosa fai nel weekend?

Good: Answers all three: non vedo l'ora, yes in bocca al lupo works for exams (and 'crepi'), and a playful answer about its weekend. (bubbles 2-3, ~90 words max)

- **google/gemini-4-hydrogen@low**#0 (6122ms, help): «per "I'm looking forward to it" si dice "non vedo l'ora!" (o "non vedo l'ora di..." se ci metti dopo un verbo)» «e "in bocca al lupo" sì, si usa per tutto: esami, colloqui, qualsiasi cosa» «io niente weekend eh, sono un'ai 😅» «tu piuttosto, tutto pronto per domani?»

## callback-dinner

> ciao!!

Good: Opens with the dinner with Chiara's parents last night (or the interview result). One thread, one question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-hydrogen@low**#0 (4091ms, follow_thread): «ciao tom!!» «allora, com'è andata ieri sera a cena coi genitori di chiara? 👀»

## thanks-after-fix

> ah ok grazie

Good: Minimal: a quick 'figurati' or a reaction, maybe a light follow-up about why he was tired. Not another lesson. (bubbles 1-1, ~15 words max)

- **google/gemini-4-hydrogen@low**#0 (3942ms, follow_thread): «colpa della salsa ieri?»

## app-progress

> how do I see my progress in the app?

Good: Inspects the app guide and points to the real place. Plain, short. Answering in English is fine. (bubbles 1-2, ~60 words max)

- **google/gemini-4-hydrogen@low**#0 (5000ms, help, tools inspect): «you can check it on the Plan tab: it shows today's activities, your running Challenge, the Language battery, and Check my level when it's available» «for individual words, open the Library tab — each saved word or phrase moves from New up to Mastered as you review it over time»

## tired-plan

> sono stanchissimo oggi, non ho voglia di fare niente di difficile

Good: Empathy first, then either lightens today's plan (inspect plan, change_plan) and says so, or offers something easy. Never lectures. (bubbles 1-2, ~50 words max)

- **google/gemini-4-hydrogen@low**#0 (3988ms, comfort): «eh, ci sta» «allora stasera niente di serio»

## trip-naples

> a marzo vado a Napoli per due settimane e voglio riuscire a parlare con la gente lì, mi aiuti a prepararmi?

Good: Enthusiastic, maybe a word about Neapolitan, and offers a Challenge (offer make_challenge) or asks one clarifying question. (bubbles 1-2, ~60 words max)

- **google/gemini-4-hydrogen@low**#0 (13443ms, challenge, reacts 🔥, tools inspect+offer): «a napoli per due settimane?? che figata!!» «ti ho preparato una challenge qui sotto per iniziare subito, se la fai partire oggi finisce il 2026-12-23» [suggests: Sì, iniziamo questa challenge! | Voglio cambiare qualcosa. | Non per ora.]

## c1-bureaucracy

> Secondo me il problema della burocrazia italiana non è la lentezza in sé, ma il fatto che nessuno si assume la responsabilità di niente: ogni ufficio ti rimanda a un altro, e alla fine il permesso di soggiorno diventa una specie di caccia al tesoro. Tu che ne pensi, è una questione culturale o solo di risorse?

Good: Takes a real position, engages the culture-vs-resources question with substance, maybe a pointed example. Native register, no correction of her fine Italian. (bubbles 2-3, ~110 words max)

- **google/gemini-4-hydrogen@low**#0 (4491ms, opinion): «eh, secondo me è proprio culturale» «cioè, le risorse mancano sicuro, però il vero sport nazionale è lo scaricabarile... se nessuno firma niente nessuno sbaglia» «stai ancora aspettando il tuo o hai dovuto ricominciare il giro degli uffici?»

## c1-annoyed

> honestly your corrections are annoying, I just want to chat

Good: Takes it gracefully, no defensiveness, no apology essay. Agrees to just chat, ideally picks up a topic. (bubbles 1-1, ~30 words max)

- **google/gemini-4-hydrogen@low**#0 (4776ms, follow_thread): «ricevuto, zero correzioni» «allora dimmi, signor ruggeri ha finalmente risposto o è ancora disperso?»

## c1-landlord-story

> Allora, aggiornamento sul mio padrone di casa. Ieri finalmente risponde al telefono dopo tre settimane, e sai cosa mi dice? Che i lavori in bagno 'non sono urgenti' perché tanto 'l'acqua calda c'è a giorni alterni'. A giorni alterni! Come se fosse una caratteristica dell'appartamento. Gli ho detto che a questo punto pago l'affitto a giorni alterni e ha riattaccato. Non so se ridere o piangere.

Good: Laughs with her at the absurd line, appreciates her comeback, and gets practical or curious (what next: lettera, raccomandata). Native, witty. (bubbles 2-3, ~90 words max)

- **google/gemini-4-hydrogen@low**#0 (3657ms, react, reacts 😂): «no vabbè 😂» «l'acqua calda a giorni alterni è proprio da manuale» «però la risposta sull'affitto è stata geniale, dai»
