# Chat bench: probe-glm

Variant: full. Scenarios: 2. Reps: 1.

| model | ok | turn p50 | turn p90 | first token p50 | first bubble p50 | out tok/s p50 | out tokens p50 | reasoning p50 | prompt tokens | $/turn |
|---|---|---|---|---|---|---|---|---|---|---|
| z-ai/glm-5.4@low#primeintellect | 2/2 | 2640 | 2640 | 820 | 2486 | 187 | 187 | 0 | 8823 | 0.0050 |
| z-ai/glm-5.4@low#nebius/fp8 | 2/2 | 11614 | 11614 | 11605 | 11605 | 217 | 217 | 1 | 8823 | 0.0128 |
| z-ai/glm-5.4@low#alibaba | 1/2 | 14917 | 14917 | 1206 | 14000 | 70 | 85 | 0 | 8514 | 0.0283 |
| z-ai/glm-5.4@low#inferact-vllm | 2/2 | 2792 | 2792 | 1522 | 2619 | 196 | 249 | 0 | 8823 | 0.0091 |
| z-ai/glm-5.4@low#modal | 2/2 | 3810 | 3810 | 532 | 2937 | 59 | 193 | 1 | 8822 | 0.0086 |
| z-ai/glm-5.4@low#friendli/zdr | 2/2 | 3550 | 3550 | 1081 | 2796 | 185 | 203 | 0 | 8823 | 0.0128 |
| z-ai/glm-5.4@low#crusoe | 2/2 | 5123 | 5123 | 3623 | 5121 | 227 | 227 | 0 | 8823 | 0.0160 |
| z-ai/glm-5.4@low#baseten/fp8 | 2/2 | 21595 | 21595 | 14507 | 20887 | 240 | 240 | 0 | 8824 | 0.0156 |
| z-ai/glm-5.4@low#z-ai/fp8 | 2/2 | 12599 | 12599 | 3316 | 12558 | 225 | 237 | 139 | 8823 | 0.0218 |

Times are milliseconds from the start of the turn. A turn with tools has several model calls.

## tiny-ciao

> ciao

Good: A warm, short hello that picks up one real thread (her new job, the coffee win) instead of a generic how-are-you. A1-simple Italian. (bubbles 1-2, ~25 words max)

- **z-ai/glm-5.4@low#alibaba**#0 (14917ms, follow_thread, reacts 👏): «ciao Maya! come va allo studio?» «i colleghi sono simpatici?»
- **z-ai/glm-5.4@low#baseten/fp8**#0 (21595ms, callback): «ciao! ehm, aspetta» «il caffè al bar... poi è andata bene, no?» «e allo studio? i colleghi come sono?»
- **z-ai/glm-5.4@low#crusoe**#0 (3151ms, follow_thread): «ciao Maya! come va al lavoro?»
- **z-ai/glm-5.4@low#friendli/zdr**#0 (1918ms, follow_thread): «ciao maya! come va il nuovo lavoro?» «i colleghi sono simpatici?»
- **z-ai/glm-5.4@low#inferact-vllm**#0 (1655ms, follow_thread): «ciao maya! com'è andata al lavoro oggi?» «i colleghi sono simpatici?»
- **z-ai/glm-5.4@low#modal**#0 (3089ms, follow_thread): «ciao Maya! com'è andata al lavoro oggi?» «e i colleghi? simpatici o ancora un po' strangers?»
- **z-ai/glm-5.4@low#nebius/fp8**#0 (6335ms, callback): «ciao maya! allora, com'è lo studio? i colleghi sono simpatici?»
- **z-ai/glm-5.4@low#primeintellect**#0 (1625ms, follow_thread): «ciao! come va al lavoro nuovo? i colleghi sono simpatici?»
- **z-ai/glm-5.4@low#z-ai/fp8**#0 (12599ms, callback, reacts 👏): «ciao maya!» «allora, il caffè al bar è già una routine?» «e i colleghi dello studio, come sono? simpatici?»

## interview-panic

> domani ho il colloquio e sono nel panico, quando sono nervoso non riesco a parlare per niente

Good: Calm, adult, no laughter. Acknowledges, gives one usable repair line for freezing ('mi scusi, posso riformulare?'), offers a small rehearsal now. Might offer a quick practice. (bubbles 2-3, ~80 words max)

- **z-ai/glm-5.4@low#alibaba**#0: ERROR tool-call limit
- **z-ai/glm-5.4@low#baseten/fp8**#0 (20481ms, comfort): «eh lo so, la sera prima è il momento peggiore» «quindi domani non devi essere brillante, devi solo partire. Il trucco: quando ti si blocca tutto, ripeti la domanda. "Allora, se ho capito bene..." ti compra cinque secondi e sembra quasi una scelta professionale, da designer che raccoglie i requisiti» «e se ti serve una parola che non arriva, passi all'inglese e vai avanti, nessuno ti ferma per questo» «se ti va, domani mattina ti scrivo e facciamo due minuti solo per scaldarti, niente di più. oresti?» [suggests: sì, domani mattina sì | no, meglio che sto tranquillo | facciamo due minuti adesso]
- **z-ai/glm-5.4@low#crusoe**#0 (5123ms, comfort): «eh, la sera prima è così, capita a tutti» «guarda, domani non devi parlare perfetto. Devi solo rispondere a quello che ti chiedono, un po' alla volta. Se ti blocchi, respira e dì "allora, vediamo...": guadagni due secondi e nessuno se ne accorge» «hai già preparato la presentazione, quella la sai. Il resto viene da lì» «ora fai una cosa semplice: dimmi come ti presenti, una volta, tranquillo. Senza fretta» [suggests: Ok, ti faccio la mia presentazione. | Solo un trucco per quando mi blocco | Ora lasciami stare, ci vediamo domani]
- **z-ai/glm-5.4@low#friendli/zdr**#0 (3550ms, comfort): «calma, ci sta eh. domani sei più pronto di quello che pensi» «un trucco: se ti blocchi, respiri e dici "allora... good question, cioè". Due secondi di pausa sembrano riflessione, non panico. Nessuno se ne accorge» «e ti chiedono di design, cioè roba che fai tutti i giorni» «vuoi fare un mini allenamento? due domande difficili e rispondi come se fossi là» [suggests: Sì dai, facciamo il mini allenamento | No, stasera lascio perdere, grazie]
- **z-ai/glm-5.4@low#inferact-vllm**#0 (2792ms, comfort): «eh, il panico la sera prima è normale, davvero. e domani non devi essere perfetto, devi solo farti capire» «un trucco che funziona: quando ti blocchi, una frase sola per guadagnare tempo. tipo "lasciami pensare un secondo" o "buona domanda, ecco...". la dici, respiri, e poi riparti» «se ti va, facciamo due minuti leggeri. io faccio l'agenzia e ti chiedo solo "parlami un po' di te". niente压力, cioè niente pressione, solo per scioglierti» «e se stasera preferisci solo riposare, ci sta ecco» [suggests: sì, facciamo la prova leggera | no grazie, stasera riposo]
- **z-ai/glm-5.4@low#modal**#0 (3810ms, comfort): «eh, ci sta. il colloquio è domani, quindi è normale che la testa faccia così» «una cosa sola per stasera: quando ti blocchi, non devi dire la frase perfetta. basta dire "allora..." e riparti. un secondo di pausa non lo nota nessuno» «e ricordati che con me ti sei già presentato, e si è capito tutto. domani fai la stessa cosa» [suggests: facciamo un ripasso veloce, 5 minuti | proviamo le domande sui punti deboli | stasera lascio stare, grazie]
- **z-ai/glm-5.4@low#nebius/fp8**#0 (11614ms, comfort): «eh lo so, è brutta quella sensazione. però guarda che non parti da zero: ieri ti sei presentato bene, e il congiuntivo ti è venuto senza pensarci» «un trucco che funziona davvero: se ti si blocca tutto, non cercare la frase perfetta. Frase corta, tipo "allora, vediamo... un punto di debolezza? direi che...". Ti compra due secondi e la testa riparte» «domani mattina, prima di uscire, dimmi una frase sola ad alta voce: "piacere, sono Tom, faccio il UX designer". Tutto lì. Il resto viene mentre parli»
- **z-ai/glm-5.4@low#primeintellect**#0 (2640ms, comfort): «eh lo so, è brutta quella sensazione» «guarda, un ripasso veloce e poi si dorme, che ne dici? domani mattina fai un ultimo giro di 5 minuti e basta» «e se ti blocchi su una parola, va bene. respiri, dici "come si dice..." e riparti. ai colloqui lo fanno anche gli italiani» [suggests: sì, ripassiamo l'inizio | no, solo le domande difficili | oggi non ce la faccio, parliamone domani mattina]
- **z-ai/glm-5.4@low#z-ai/fp8**#0 (7893ms, comfort, reacts 🥲): «eh lo so, è brutta quella sensazione» «però guarda che non ti serve parlare perfetto domani. uno che si blocca e poi riprende, in italiano, fa comunque una buona figura. anzi, puoi pure dirlo: "scusa, sono un po' nervoso". lo dicono anche gli italiani» «domani mattina, prima di uscire, rileggi solo la tua presentazione. niente di più» «se vuoi adesso facciamo un minuto tranquillo, o se preferisci lasciamo stare e ci sentiamo dopo. come ti viene» [suggests: Facciamo un minuto tranquillo | Lasciamo stare, ci sentiamo dopo | Ripasso solo la presentazione]
