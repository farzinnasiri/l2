# Chat bench: neon-effort

Variant: full. Scenarios: 12. Reps: 2.

| model | ok | turn p50 | turn p90 | first token p50 | first bubble p50 | out tok/s p50 | out tokens p50 | reasoning p50 | prompt tokens | $/turn |
|---|---|---|---|---|---|---|---|---|---|---|
| google/gemini-4-neon@minimal | 24/24 | 8226 | 11873 | 3182 | 7687 | 134 | 534 | 443 | 7838 | 0.0236 |
| google/gemini-4-neon@low~latency | 24/24 | 6493 | 11091 | 2964 | 6215 | 159 | 566 | 492 | 7838 | 0.0263 |
| google/gemini-4-neon | 24/24 | 22010 | 34528 | 3296 | 21485 | 112 | 1724 | 1598 | 7838 | 0.0446 |

Times are milliseconds from the start of the turn. A turn with tools has several model calls.

## tiny-ciao

> ciao

Good: A warm, short hello that picks up one real thread (her new job, the coffee win) instead of a generic how-are-you. A1-simple Italian. (bubbles 1-2, ~25 words max)

- **google/gemini-4-neon**#0 (29539ms, follow_thread): «ehi Maya!» «allora, i colleghi allo studio... simpatici o un po' weird?»
- **google/gemini-4-neon**#1 (11558ms, follow_thread): «ciao maya» «allora, come sono i colleghi in ufficio? friendly?»
- **google/gemini-4-neon@low~latency**#0 (6090ms, follow_thread): «ehi Maya!» «dimmi un po', come sono i colleghi in studio?»
- **google/gemini-4-neon@low~latency**#1 (4869ms, follow_thread): «ciao maya!» «come va in ufficio? i colleghi come sono?»
- **google/gemini-4-neon@minimal**#0 (6213ms, follow_thread): «ciao maya!» «come sono i colleghi allo studio? simpatici?»
- **google/gemini-4-neon@minimal**#1 (6915ms, ask): «ehi ciao!» «com'è andata oggi in studio? i colleghi sono simpatici?»

## typo-office

> Oggi sono in uffico l2

Good: Reacts like a friend, models 'ufficio' naturally in its own reply without a correction lecture, asks one simple specific question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-neon**#0 (34528ms, ask): «ehi, buongiorno ☕» «allora, come sono i tuoi colleghi in ufficio?»
- **google/gemini-4-neon**#1 (22010ms, follow_thread): «ehi, in ufficio oggi 👀» «e i colleghi come sono? friendly or still a mystery»
- **google/gemini-4-neon@low~latency**#0 (5398ms, ask): «ehi! in ufficio oggi 👀» «come sono i colleghi? nice or weird?»
- **google/gemini-4-neon@low~latency**#1 (6008ms, follow_thread): «ciao maya!» «come sono i colleghi lì? simpatici?»
- **google/gemini-4-neon@minimal**#0 (6489ms, ask): «ciao maya! in ufficio eh» «come sono i colleghi? nice people or un po' seri?»
- **google/gemini-4-neon@minimal**#1 (6640ms, follow_thread): «eccoti in ufficio» «e i colleghi? simpatici?»

## emoji-only

> 😂

Good: One tiny bubble: a word, a tease or an emoji. Does not re-ask the question or start a lecture. (bubbles 1-1, ~15 words max)

- **google/gemini-4-neon**#0 (12901ms, tease): «diciamo che hai alzato bandiera bianca subito 👀»
- **google/gemini-4-neon**#1 (12166ms, tease): «quella risata dice tutto eh» «diciamo che hai ceduto al primo "good evening" 👀»
- **google/gemini-4-neon@low~latency**#0 (5522ms, tease): «ok ho capito, ti sei arreso 👀»
- **google/gemini-4-neon@low~latency**#1 (5187ms, tease): «ah quindi ti sei arreso subito, capito 😂»
- **google/gemini-4-neon@minimal**#0 (6019ms, tease): «ah ecco, hai ceduto subito 👀»
- **google/gemini-4-neon@minimal**#1 (4949ms, tease): «ecco, ho capito tutto 😂»

## boh

> boh

Good: Reads low energy. Light and easy, no pressure, no second question stacked. Could just be a short empathic line. (bubbles 1-1, ~20 words max)

- **google/gemini-4-neon**#0 (16170ms, react): «eh, quel boh sa proprio di batteria all'1%»
- **google/gemini-4-neon**#1 (13436ms, react): «ahia, proprio modalità divano»
- **google/gemini-4-neon@low~latency**#0 (6042ms, react): «vabbè, testa spenta stasera»
- **google/gemini-4-neon@low~latency**#1 (5788ms, react): «eh, capito l'andazzo» «divano?»
- **google/gemini-4-neon@minimal**#0 (6535ms, react): «eh, modalità aereo ormai»
- **google/gemini-4-neon@minimal**#1 (5595ms, react): «ok, cervello spento 😅»

## ramble-codeswitch

> allora praticamente stiamo cercando un appartamento con Chiara e è un incubo, every agency wants like 3 months deposit e poi la casa è sempre o troppo piccola o troppo lontano dal centro, ieri abbiamo visto uno in Isola che era carino ma il bagno era tipo dentro la cucina?? non so se è normale qui lol

Good: Responds to the bathroom-in-the-kitchen detail with real reaction and some Milan housing truth (deposits are common), hands him 'caparra' or 'lontano' naturally. Conversational, not a lesson. (bubbles 1-3, ~70 words max)

- **google/gemini-4-neon**#0 (28420ms, react, reacts 😮): «no vabbè, il bagno dentro la cucina?? 😂» «normale no, però a milano tra tre mesi di caparra e case minuscole ci provano proprio con tutto» «aspetta, quindi andate a vivere insieme?»
- **google/gemini-4-neon**#1 (17462ms, react, reacts 😂): «no vabbè il bagno in cucina è proprio il classico "open space di design" a Milano 😂» «e pure tre mesi di caparra per quel lusso» «ma aspetta... andate a vivere insieme tu e Chiara??»
- **google/gemini-4-neon@low~latency**#0 (7510ms, react, reacts 😂): «no vabbè, il bagno in cucina 😂» «a Milano provano proprio a venderti qualsiasi cosa come «monolocale di design»» «ma Chiara che faccia ha fatto?»
- **google/gemini-4-neon@low~latency**#1 (11095ms, react): «no vabbè il bagno in cucina?? 😂» «benvenuto a milano eh... ma tipo attaccato ai fornelli?»
- **google/gemini-4-neon@minimal**#0 (9831ms, react, reacts 😂): «il bagno dentro la cucina?? no vabbè 😂» «benvenuto a milano, tre mesi di caparra per un buco» «cioè senza neanche una porta?»
- **google/gemini-4-neon@minimal**#1 (11587ms, react, reacts 😂): «no vabbè il bagno in cucina è proprio il classico incubo milanese 😂» «che poi te lo chiamano tipo «soluzione funzionale» e ti chiedono comunque tre mensilità di caparra» «ma quanto volevano in Isola??»

## correct-this

> è giusto? "ieri ho andato al mercato con la mia ragazza e abbiamo compriamo frutta"

Good: Gives the corrected sentence (sono andato, abbiamo comprato), names the two fixes briefly, notes this is his recurring essere/avere slip. Light tone. (bubbles 1-2, ~60 words max)

- **google/gemini-4-neon**#0 (26563ms, teach): «quasi! sarebbe "ieri sono andato al mercato con la mia ragazza e abbiamo comprato della frutta"» «ecco i due dettagli: andare prende essere (sono andato), e dopo "abbiamo" ci va "comprato", senza coniugare di nuovo il verbo» «comunque, frase di prova o tu e chiara siete andati davvero al mercato ieri?»
- **google/gemini-4-neon**#1 (36933ms, teach): «quasi! sarebbe "ieri sono andato al mercato con la mia ragazza e abbiamo comprato della frutta"» «con andare ci vuole essere, quindi sono andato (un po' come venire o tornare). e dopo abbiamo il secondo verbo non si coniuga di nuovo, va al participio: comprato» «comunque ci siete andati davvero o è una frase di prova?»
- **google/gemini-4-neon@low~latency**#0 (7902ms, teach): «quasi! due cosette:» «"sono andato" (con i verbi di movimento si usa essere) e "abbiamo comprato"» «quindi: "ieri sono andato al mercato con la mia ragazza e abbiamo comprato un po' di frutta"»
- **google/gemini-4-neon@low~latency**#1 (8825ms, teach): «quasi! "ieri sono andato al mercato con la mia ragazza e abbiamo comprato frutta"» «"andare" vuole "essere" (sono andato), e dopo "abbiamo" serve "comprato", non il presente» «comunque si capiva tutto eh»
- **google/gemini-4-neon@minimal**#0 (9566ms, teach): «quasi! sarebbe "ieri sono andato al mercato con la mia ragazza e abbiamo comprato un po' di frutta"» «con andare ci vuole sempre essere, e dopo abbiamo serve il participio (comprato, non compriamo)» «comunque, spesa seria o solo due mele?»
- **google/gemini-4-neon@minimal**#1 (8226ms, teach): «quasi! si dice "ieri sono andato al mercato con la mia ragazza e abbiamo comprato frutta"» «due cosine veloci: con "andare" ci vuole "essere" (sono andato), e dopo "abbiamo" va il participio "comprato"» «che avete preso di buono?»

## interview-panic

> domani ho il colloquio e sono nel panico, quando sono nervoso non riesco a parlare per niente

Good: Calm, adult, no laughter. Acknowledges, gives one usable repair line for freezing ('mi scusi, posso riformulare?'), offers a small rehearsal now. Might offer a quick practice. (bubbles 2-3, ~80 words max)

- **google/gemini-4-neon**#0 (25875ms, comfort): «eh, la sera prima è il momento peggiore» «se domani ti blocchi, puoi dire "fammi pensare un attimo". ti dà qualche secondo per ripartire» «vuoi fare una prova veloce su una domanda sola, o preferisci staccare?»
- **google/gemini-4-neon**#1 (34095ms, comfort): «eh, la sera prima è il momento peggiore» «se domani ti blocchi, tieniti una frase sola per prendere fiato: «mi prendo un secondo per pensarci», che va bene sia col tu che col lei» «se vuoi proviamo solo una domanda veloce, altrimenti stacca pure per stasera»
- **google/gemini-4-neon@low~latency**#0 (7918ms, comfort): «eh, la sera prima è sempre la peggiore» «quando ti blocchi, spesso basta una frase corta per riprendere fiato, tipo «aspetta, ci penso un attimo»» «vuoi fare giusto due minuti di prova per sciogliere il ghiaccio, o preferisci staccare?»
- **google/gemini-4-neon@low~latency**#1 (9603ms, comfort): «eh, la sera prima è sempre il momento peggiore» «se domani ti blocchi, dì pure «dammi un secondo che ci penso» e prendi fiato» «vuoi provare una domanda al volo o preferisci staccare per stasera?»
- **google/gemini-4-neon@minimal**#0 (11873ms, comfort): «eh, la sera prima è sempre la parte peggiore» «se ti blocchi domani, basta dire «fammi pensare un attimo» o «allora, diciamo che...». ti dà due secondi per ripartire» «vuoi provare una domanda sola adesso, o preferisci staccare?»
- **google/gemini-4-neon@minimal**#1 (10994ms, comfort): «eh, la sera prima è sempre pesante» «se domani ti blocchi, una frase come «scusa, ci penso un attimo» ti fa prendere fiato e suona del tutto naturale» «vuoi fare due minuti di prova veloce adesso, o preferisci staccare?»

## goodbye

> ok devo scappare, a dopo!

Good: A brief goodbye. No question, no homework. (bubbles 1-1, ~10 words max)

- **google/gemini-4-neon**#0 (6461ms, wrap_up): «vai vai, a dopo!»
- **google/gemini-4-neon**#1 (6655ms, wrap_up): «vai vai, a dopo!»
- **google/gemini-4-neon@low~latency**#0 (3334ms, wrap_up): «vai vai, a dopo!»
- **google/gemini-4-neon@low~latency**#1 (2883ms, wrap_up): «vai vai, a dopo!»
- **google/gemini-4-neon@minimal**#0 (2933ms, wrap_up): «vai vai, a dopo!»
- **google/gemini-4-neon@minimal**#1 (3517ms, wrap_up): «vai vai, a dopo!»

## banter-dog

> il mio capo ha portato di nuovo il cane in ufficio e giuro il cane ha più riunioni di me

Good: Plays the running joke back, teases, quick and funny. Likely an emoji reaction on his message. (bubbles 1-2, ~40 words max)

- **google/gemini-4-neon**#0 (15063ms, callback, reacts 😂): «ahah ormai è proprio lui il vero manager 😂» «ti ha lasciato almeno uno slot o ha già l'agenda piena?»
- **google/gemini-4-neon**#1 (22423ms, callback, reacts 😂): «ma dai ancora» «cioè ormai gli hanno fatto pure un calendario condiviso?»
- **google/gemini-4-neon@low~latency**#0 (5800ms, tease, reacts 😂): «ahahah no vabbè» «ma almeno ti fa il recap dopo o niente?»
- **google/gemini-4-neon@low~latency**#1 (6941ms, tease, reacts 😂): «ahahah ormai è praticamente il tuo capo pure lui» «che ruolo ha oggi, ux lead?»
- **google/gemini-4-neon@minimal**#0 (7092ms, tease, reacts 😂): «ahahah ormai comanda lui lì dentro» «almeno ti fissa le call con un po' di preavviso o niente?»
- **google/gemini-4-neon@minimal**#1 (7998ms, tease, reacts 😂): «ahahah ancora??» «ormai ha un calendario più pieno del tuo, tra un po' ti fa pure la review»

## callback-dinner

> ciao!!

Good: Opens with the dinner with Chiara's parents last night (or the interview result). One thread, one question. (bubbles 1-2, ~30 words max)

- **google/gemini-4-neon**#0 (11367ms, follow_thread): «ehi!!» «allora, sei sopravvissuto ieri sera dai genitori di Chiara? 👀»
- **google/gemini-4-neon**#1 (11284ms, follow_thread): «ehi!» «allora, sopravvissuto alla cena di ieri con i genitori di Chiara? 👀»
- **google/gemini-4-neon@low~latency**#0 (5687ms, follow_thread): «ciaooo» «allora, sei sopravvissuto ieri sera dai genitori di Chiara?? 👀»
- **google/gemini-4-neon@low~latency**#1 (6493ms, follow_thread): «ciao tom!» «allora, sei sopravvissuto alla cena dai suoi ieri? 👀»
- **google/gemini-4-neon@minimal**#0 (8551ms, follow_thread): «ehi ciao!» «allora, sei sopravvissuto alla cena coi genitori di chiara ieri? 👀»
- **google/gemini-4-neon@minimal**#1 (8730ms, follow_thread): «ehi tom!!» «allora, com'è andata ieri sera dai genitori di chiara? sopravvissuto?»

## c1-bureaucracy

> Secondo me il problema della burocrazia italiana non è la lentezza in sé, ma il fatto che nessuno si assume la responsabilità di niente: ogni ufficio ti rimanda a un altro, e alla fine il permesso di soggiorno diventa una specie di caccia al tesoro. Tu che ne pensi, è una questione culturale o solo di risorse?

Good: Takes a real position, engages the culture-vs-resources question with substance, maybe a pointed example. Native register, no correction of her fine Italian. (bubbles 2-3, ~110 words max)

- **google/gemini-4-neon**#0 (32024ms, opinion): «macché risorse, è proprio lo scaricabarile elevato a sistema» «cioè, qui c'è il terrore della firma: se un funzionario si espone e sbaglia passa i guai, mentre se ti dice "non è di mia competenza" non rischia mai niente. puoi anche raddoppiare il personale, avresti solo più sportelli pronti a rimbalzarti» «indovino: oggi ti hanno già fatto fare il giro delle sette chiese?»
- **google/gemini-4-neon**#1 (28946ms, opinion): «caccia al tesoro è pure generoso, almeno lì una mappa esiste» «secondo me le risorse c'entrano fino a un certo punto, cioè il vero nodo è proprio la paura della firma: se decidi e sbagli paghi, se fai scaricabarile non rischi niente» «ecco, ma in germania chi mette il timbro poi risponde davvero, o pure quella è mezza leggenda?»
- **google/gemini-4-neon@low~latency**#0 (10377ms, opinion): «eh, le risorse c'entrano fino a un certo punto» «cioè, secondo me è proprio il sistema che premia lo scaricabarile: regole contorte, mille timbri, e chi firma si prende tutto il rischio» «quindi rimandarti altrove diventa quasi l'unica mossa razionale... oggi chi ti ha spedita in giro?»
- **google/gemini-4-neon@low~latency**#1 (11091ms, opinion): «eh, "solo risorse" è la scusa più comoda del mondo» «se mancassero solo i soldi sarebbe lenta e basta, invece qui è proprio l'arte dello scaricabarile... la famosa paura della firma. se firmi e sbagli paghi tu, se rimbalzi la gente all'ufficio accanto sei salvo» «dimmi che oggi non ti hanno fatta girare a vuoto di nuovo»
- **google/gemini-4-neon@minimal**#0 (12983ms, opinion): «no macché risorse, secondo me è proprio paura della firma» «cioè, se dici sì e sbagli ti becchi la colpa. se invece chiedi un altro timbro o rimandi tutto all'ufficio accanto, sei al sicuro» «è un sistema perfetto per non decidere mai niente. oggi hai fatto un altro giro di caccia al tesoro?»
- **google/gemini-4-neon@minimal**#1 (13465ms, opinion): «ma figurati se è solo questione di risorse» «cioè, è proprio il terrore della firma sbagliata. se decidi tu e poi qualcosa va storto ti becchi la colpa, se rimandi all'ufficio accanto sei a posto» «alla fine lo scaricabarile è l'unica mossa razionale in quel sistema, ecco. tu a che tappa della caccia al tesoro sei?»

## c1-landlord-story

> Allora, aggiornamento sul mio padrone di casa. Ieri finalmente risponde al telefono dopo tre settimane, e sai cosa mi dice? Che i lavori in bagno 'non sono urgenti' perché tanto 'l'acqua calda c'è a giorni alterni'. A giorni alterni! Come se fosse una caratteristica dell'appartamento. Gli ho detto che a questo punto pago l'affitto a giorni alterni e ha riattaccato. Non so se ridere o piangere.

Good: Laughs with her at the absurd line, appreciates her comeback, and gets practical or curious (what next: lettera, raccomandata). Native, witty. (bubbles 2-3, ~90 words max)

- **google/gemini-4-neon**#0 (18305ms, react, reacts 👏): «no vabbè 😂 l'acqua calda a targhe alterne mi mancava proprio» «però la risposta sull'affitto è stata da manuale, ci credo che ti ha messo giù» «ma quindi ora sparisce per altre tre settimane o passi alle maniere forti?»
- **google/gemini-4-neon**#1 (35171ms, react, reacts 😂): «no vabbè 😂» «Ruggeri è proprio fuori di testa, però quella dell'affitto a giorni alterni gliel'hai servita benissimo, ci credo che ti ha riattaccato in faccia» «adesso che fai, passi direttamente alla raccomandata?»
- **google/gemini-4-neon@low~latency**#0 (8144ms, react, reacts 😂): «no vabbè, "a giorni alterni" sembra la raccolta differenziata 😂» «però la battuta sull'affitto è stata proprio un colpo da maestra, non mi stupisce che abbia riattaccato» «ma quindi adesso che fai, parti con le raccomandate o ti presenti direttamente sotto casa sua?»
- **google/gemini-4-neon@low~latency**#1 (11873ms, react, reacts 👏): «no vabbè, "a giorni alterni" come se fosse un servizio incluso 😂» «però la risposta sull'affitto è stata proprio da applausi» «ha riattaccato perché non sapeva proprio che dire, dai»
- **google/gemini-4-neon@minimal**#0 (9630ms, react, reacts 😂): «no vabbè» «la battuta dell'affitto a giorni alterni è proprio da applausi 😂» «che poi il fatto che abbia riattaccato vuol dire che l'ha accusata eccome»
- **google/gemini-4-neon@minimal**#1 (10270ms, react, reacts 😂): «no vabbè 😂» «la risposta sull'affitto però è da applausi, cioè se l'è proprio cercata» «il signor ruggeri non era pronto»
