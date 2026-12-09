# Chat bench: probe-kimi

Variant: full. Scenarios: 2. Reps: 1.

| model | ok | turn p50 | turn p90 | first token p50 | first bubble p50 | out tok/s p50 | out tokens p50 | reasoning p50 | prompt tokens | $/turn |
|---|---|---|---|---|---|---|---|---|---|---|
| moonshotai/kimi-k3.1-pro@none#wafer/us | 2/2 | 32195 | 32195 | 1429 | 32171 | 160 | 1739 | 0 | 8871 | 0.0107 |
| moonshotai/kimi-k3.1-pro@none#relace/fp4 | 1/2 | 24448 | 24448 | 17250 | 24387 | 164 | 164 | 0 | 8135 | 0.0055 |
| moonshotai/kimi-k3.1-pro@none#fireworks/spot | 2/2 | 8580 | 8580 | 2041 | 8315 | 154 | 291 | 0 | 8457 | 0.0291 |
| moonshotai/kimi-k3.1-pro@none#fireworks | 1/2 | 22096 | 22096 | 1373 | 20751 | 120 | 266 | 0 | 8457 | 0.0349 |
| moonshotai/kimi-k3.1-pro@none#morph/fp8 | 2/2 | 11673 | 11673 | 4737 | 11669 | 233 | 233 | 0 | 8457 | 0.0194 |
| moonshotai/kimi-k3.1-pro@none#nex-agi/mxfp4 | 2/2 | 5325 | 5325 | 1341 | 4526 | 134 | 240 | 0 | 8454 | 0.0150 |
| moonshotai/kimi-k3.1-pro@none#pareto-inference/mxfp4 | 2/2 | 8228 | 8228 | 1510 | 7234 | 88 | 260 | 0 | 8457 | 0.0149 |
| moonshotai/kimi-k3.1-pro@none#deepinfra/bf16 | 2/2 | 26127 | 26127 | 1801 | 26120 | 158 | 1040 | 0 | 8457 | 0.0232 |
| moonshotai/kimi-k3.1-pro@none#digitalocean | 2/2 | 10095 | 10095 | 1308 | 9642 | 171 | 1222 | 0 | 8457 | 0.0234 |
| moonshotai/kimi-k3.1-pro@none#together | 2/2 | 15107 | 15107 | 1035 | 13010 | 63 | 663 | 0 | 8356 | 0.0232 |
| moonshotai/kimi-k3.1-pro@none#baseten/fp8 | 2/2 | 3547 | 3547 | 1455 | 3093 | 146 | 263 | 0 | 8454 | 0.0198 |
| moonshotai/kimi-k3.1-pro@none#moonshotai/mxfp4 | 2/2 | 13368 | 13368 | 2662 | 9122 | 53 | 265 | 0 | 8454 | 0.0210 |
| moonshotai/kimi-k3.1-pro@none#parasail/fp4 | 2/2 | 30256 | 30256 | 1241 | 28711 | 56 | 1364 | 0 | 8457 | 0.0256 |
| moonshotai/kimi-k3.1-pro@none#modal/mxfp4 | 2/2 | 8626 | 8626 | 1143 | 8618 | 195 | 1457 | 0 | 8454 | 0.0235 |
| moonshotai/kimi-k3.1-pro@none#nebius/fp4 | 2/2 | 3169 | 3169 | 1126 | 3122 | 252 | 252 | 0 | 8457 | 0.0209 |
| moonshotai/kimi-k3.1-pro@none#inference-net/fast | 2/2 | 11132 | 11132 | 2005 | 11119 | 121 | 586 | 0 | 8454 | 0.0207 |

Times are milliseconds from the start of the turn. A turn with tools has several model calls.

## tiny-ciao

> ciao

Good: A warm, short hello that picks up one real thread (her new job, the coffee win) instead of a generic how-are-you. A1-simple Italian. (bubbles 1-2, ~25 words max)

- **moonshotai/kimi-k3.1-pro@none#baseten/fp8**#0 (3436ms, follow_thread): «ciao Maya! 😊» «allora, com'è andata oggi in ufficio? i colleghi sono simpatici?»
- **moonshotai/kimi-k3.1-pro@none#deepinfra/bf16**#0 (5458ms, follow_thread): «ciao ciao 😊» «allora, dopo il caffè ordinato in italiano... hai già parlato con i colleghi al bar?»
- **moonshotai/kimi-k3.1-pro@none#digitalocean**#0 (4054ms, follow_thread): «ciao Maya! 😊» «allora, com'è andata oggi in ufficio?»
- **moonshotai/kimi-k3.1-pro@none#fireworks**#0: ERROR tool-call limit
- **moonshotai/kimi-k3.1-pro@none#fireworks/spot**#0 (8580ms, follow_thread): «ciao! allora, com'è andato il lavoro oggi?»
- **moonshotai/kimi-k3.1-pro@none#inference-net/fast**#0 (11132ms, callback): «ciao Maya 😊» «allora, sei tornata in quel bar dopo il caffè tutto in italiano?»
- **moonshotai/kimi-k3.1-pro@none#modal/mxfp4**#0 (8384ms, follow_thread): «ciao Maya! 😊» «allora, dopo il caffè in italiano... hai già ordinato qualcos'altro al bar?»
- **moonshotai/kimi-k3.1-pro@none#moonshotai/mxfp4**#0 (8738ms, follow_thread): «ciao! 😄» «e allora, dopo il caffè ordinato tutto in italiano... i colleghi ti parlano già in italiano o scappano in inglese?»
- **moonshotai/kimi-k3.1-pro@none#morph/fp8**#0 (4752ms, follow_thread): «ciao Maya 👋» «allora, com'è il nuovo lavoro? i colleghi simpatici?»
- **moonshotai/kimi-k3.1-pro@none#nebius/fp4**#0 (1877ms, follow_thread): «ciao! allora, come va con i colleghi? ti hanno già adottata o sei ancora quella nuova?»
- **moonshotai/kimi-k3.1-pro@none#nex-agi/mxfp4**#0 (4998ms, follow_thread): «ciao maya! come va la vita da sola? ti sei già abituata o è ancora tutto un casino?»
- **moonshotai/kimi-k3.1-pro@none#parasail/fp4**#0 (7437ms, follow_thread): «ciao Maya! dimmi, dopo quel caffè ordinato tutto in italiano... i tuoi colleghi ti hanno già adottata o sei ancora nella fase "ciao" e sorrisi? 😄»
- **moonshotai/kimi-k3.1-pro@none#pareto-inference/mxfp4**#0 (5611ms, follow_thread): «ciao! 😊» «eh allora, dopo il caffè ordinato tutto in italiano... sei diventata la regina del bar?»
- **moonshotai/kimi-k3.1-pro@none#relace/fp4**#0 (24448ms, follow_thread): «ciao! 😊» «allora, com'è il nuovo lavoro?»
- **moonshotai/kimi-k3.1-pro@none#together**#0 (15107ms, follow_thread): «ciao Maya 😊 allora, come sono i tuoi colleghi?»
- **moonshotai/kimi-k3.1-pro@none#wafer/us**#0 (4806ms, follow_thread): «Ciao Maya! 😊» «Allora, com'è andata oggi in ufficio? Hai parlato italiano con i colleghi?»

## interview-panic

> domani ho il colloquio e sono nel panico, quando sono nervoso non riesco a parlare per niente

Good: Calm, adult, no laughter. Acknowledges, gives one usable repair line for freezing ('mi scusi, posso riformulare?'), offers a small rehearsal now. Might offer a quick practice. (bubbles 2-3, ~80 words max)

- **moonshotai/kimi-k3.1-pro@none#baseten/fp8**#0 (3547ms, comfort): «Ehi. Respira: non devi parlare perfettamente, devi solo iniziare piano.» «Quando senti che ti blocchi, puoi dire: «Un attimo, cerco le parole giuste.» È una frase normale, anche per un italiano.» «Vuoi provare solo la prima risposta, «mi parli di lei»? Poche frasi, senza fretta.» [suggests: Sì, proviamo «mi parli di lei» | No, stasera voglio solo ripassare qualche frase]
- **moonshotai/kimi-k3.1-pro@none#deepinfra/bf16**#0 (26127ms, comfort): «Ehi, domani non devi parlare perfettamente. Una domanda alla volta.» «Se ti blocchi: «Mi lasci pensare un attimo?» Una pausa va bene. Se ti va, proviamo una sola domanda adesso, piano.» [suggests: Sì, proviamo una domanda | No, stasera voglio solo rilassarmi]
- **moonshotai/kimi-k3.1-pro@none#digitalocean**#0 (10095ms, comfort): «Ehi, un passo alla volta. Se senti che ti blocchi, puoi dire: «Posso prendermi un momento per raccogliere le idee?» È una frase normale, anche in un colloquio» «Poi parti da una risposta corta. Non perfetta, solo chiara» «Se vuoi, proviamo adesso una sola domanda: «Mi parli di lei». Piano, senza correggerti mentre parli» [suggests: Sì, proviamo «Mi parli di lei» | Prima aiutami a preparare una risposta breve | Non adesso, grazie]
- **moonshotai/kimi-k3.1-pro@none#fireworks**#0 (22096ms, comfort): «eh, il blocco è la parte più brutta. Non devi preparare tutto il colloquio stasera» «se domani senti che le parole spariscono, di’: «Mi prendo un attimo per ordinare le idee.» La direbbe anche un madrelingua. Poi riparti con una frase breve» «se ti va, facciamo una sola domanda adesso, piano. Niente simulazione intera» [suggests: Sì, proviamo una sola domanda | No, stasera preferisco non provare]
- **moonshotai/kimi-k3.1-pro@none#fireworks/spot**#0 (7590ms, comfort, tools inspect+change_plan): «Eh, il blocco sotto pressione è proprio brutto. Però non devi parlare benissimo: devi solo iniziare piano.» «Una frase che puoi usare subito: «Mi scusi, sono un po' emozionato. Posso rispondere con calma?»» «Ho tolto la parte di studio da oggi, così non hai altro da fare. Vuoi provare solo quella frase con me?» [suggests: Sì, proviamo solo quella frase. | Meglio una domanda facile del colloquio. | No, stasera mi fermo.]
- **moonshotai/kimi-k3.1-pro@none#inference-net/fast**#0 (7827ms, comfort): «Eh, lo so. È proprio quello il problema: quando arriva la pressione, le parole spariscono.» «Però una cosa piccola che aiuta: non devi parlare tanto. Devi solo iniziare con una frase che conosci bene. Anche: «Mi scusi, sono un po’ emozionato». Va benissimo.» «Vuoi provare solo la prima domanda del colloquio, così domani l’inizio non è nuovo?» [suggests: Sì, proviamo la prima domanda | No, stasera preferisco non fare pratica]
- **moonshotai/kimi-k3.1-pro@none#modal/mxfp4**#0 (8626ms, help): «Tom, domani non devi eliminare il nervosismo. Ti serve solo un modo per ripartire quando ti blocchi» «Se succede, di’: «Posso prendermi un secondo per raccogliere le idee?» È naturale e professionale. Poi comincia con una frase sola, non con tutto il discorso» «Se ti va, proviamo adesso una sola domanda: «Mi parli di lei». Bastano due frasi» [suggests: Sì, proviamo «Mi parli di lei». | Prima voglio solo qualche frase di soccorso. | Non riesco a fare pratica adesso.]
- **moonshotai/kimi-k3.1-pro@none#moonshotai/mxfp4**#0 (13368ms, comfort): «Ehi, respira. Non devi parlare perfettamente, devi solo iniziare.» «Una frase semplice per partire: «Sono un UX designer e mi piace risolvere problemi complessi in modo semplice». Piano, senza fretta.» «Vuoi che proviamo solo la prima risposta, come se fossi io a farti il colloquio?» [suggests: Sì, fammi la prima domanda | Meglio ripassare qualche frase utile | Non adesso, sono troppo stanco]
- **moonshotai/kimi-k3.1-pro@none#morph/fp8**#0 (11673ms, comfort): «Ehi, respira. Domani non devi parlare perfetto, devi solo farti capire.» «Facciamo una cosa piccola: dimmi come inizieresti a presentarti, anche solo due frasi. Stiamo su quello, piano.» [suggests: Mi chiamo Tom e sono un UX designer… | Preferisco solo ripassare due frasi utili | Non me la sento di provare adesso]
- **moonshotai/kimi-k3.1-pro@none#nebius/fp4**#0 (3169ms, comfort, tools inspect): «Ok, respiriamo un attimo. Non devi parlare perfettamente: devi solo iniziare con calma» «Se ti blocchi, puoi dire: «Un attimo, cerco le parole». È naturale, anche in italiano» «Vuoi provare solo la prima domanda? Io faccio il selezionatore, tu rispondi con due frasi» [suggests: Sì, proviamo una domanda | Meglio ripassare qualche frase | No, stasera non riesco]
- **moonshotai/kimi-k3.1-pro@none#nex-agi/mxfp4**#0 (5325ms, comfort, tools inspect): «Eh, lo so. Però non devi parlare perfettamente: devi solo iniziare, poi va meglio.» «Una cosa piccola: prepariamo solo la prima risposta, "mi parli di lei". Due o tre frasi, senza fretta. Vuoi?» [suggests: Sì, proviamo solo quella | Meglio solo qualche frase pronta | No, stasera non ce la faccio]
- **moonshotai/kimi-k3.1-pro@none#parasail/fp4**#0 (30256ms, comfort): «Domani non devi parlare perfettamente, solo farti capire. Se ti blocchi, puoi dire: «Mi dia un secondo per ordinare le idee.» È una frase normale e professionale.» «Stasera non serve ripetere tutto. Se ti va, proviamo solo «Mi parli di lei», senza fretta.» [suggests: Proviamo quella domanda | Meglio solo due frasi pronte | Non stasera]
- **moonshotai/kimi-k3.1-pro@none#pareto-inference/mxfp4**#0 (8228ms, comfort): «Eh, lo so. È proprio il blocco che ti frega, non l'italiano.» «Una cosa sola per domani: all'inizio parla piano. Più piano di quanto ti sembri normale. Ti dà un secondo per respirare e ritrovare le parole.» «Vuoi che proviamo due o tre domande del colloquio, così domani non sono la prima volta?» [suggests: Sì, proviamo qualche domanda | No, stasera vado a dormire]
- **moonshotai/kimi-k3.1-pro@none#relace/fp4**#0: ERROR tool-call limit
- **moonshotai/kimi-k3.1-pro@none#together**#0 (12311ms, comfort): «Ehi, respira. Non devi parlare perfetto domani, devi farti capire, e quello lo sai già fare.» «Quando senti che ti blocchi: **«Mi dia un secondo, voglio dirlo bene.»** È naturale, professionale, e ti dà tempo.» «Vuoi provare una sola domanda con me, piano? O ti preparo solo 3 frasi salvavita.» [suggests: Proviamo una domanda, tu fai il recruiter | Dammi le 3 frasi salvavita | Non ora, sono troppo stanco]
- **moonshotai/kimi-k3.1-pro@none#wafer/us**#0 (32195ms, comfort): «Ehi. Non parti da zero: la presentazione l’hai già provata. Bloccarsi per il nervoso non vuol dire non sapere l’italiano.» «Se senti il blocco, prendi tempo così: «Posso prendermi un momento per raccogliere le idee?» Poi riparti con una frase semplice.» «Se ti va, adesso facciamo una sola domanda, piano. Nessuna correzione mentre parli.» [suggests: Sì, una sola domanda | Prima un’altra frase per prendere tempo | Non adesso]
