# Say it: pronunciation scoring

Say it is the mic next to Hear on a word's page and on its short examples (up to 6 words). The learner hears L2's example, says it, and gets a score, the target split into syllables and colored by how close each one was, and at most one tip. Tapping a syllable plays L2's version of it and then the learner's. Each new take shows the previous score. Takes are never stored and never reach an AI provider.

It runs on iPhone and on the web. Android is hidden for now because expo-audio can't record linear PCM there.

## The seam

`convex/domains/vocabulary/pronunciation/assessor.ts` is the contract: a `PronunciationAssessor` takes the text, the example the learner heard, their take and a way to load other native readings, and returns a score, parts with playback spans, a focus part and a tip. `pronunciation_interface.ts` picks the engine in one line (`const assessor = acousticAssessor`). An engine that uses a phoneme model or a managed service can replace it without touching the action or the UI.

Scores mean: 85+ native-like, 70–84 clear, 50–69 getting there, below 50 not yet.

## The in-house engine (`acoustic-v2`)

- 200–7000 Hz cepstra with deltas, five vocal-tract warps (0.88–1.12) and per-recording normalization, so a different voice or microphone isn't scored as a different sound. The first prototype cut the band at 3400 Hz, which threw away most of what separates s, sc and the plosives.
- DTW against the example. The distance is divided by how far native readings are from each other for the same text: the action generates two other Gemini voices once per text and voice (`pronunciationReferences` cache, `v1|language|voice|text`) and the engine compares them. A word natives say in many ways is judged leniently.
- Italian and Spanish text is split into syllables (`syllables.ts`) and matched to the vowel peaks of the example. Each syllable gets a score and a span in both recordings.
- Double consonants: the engine measures how long the take holds each consonant between two vowels, relative to the take's own pace, against the natives. A missed or added double consonant gives the tip and caps the score at 78.
- No stress tip. Loudness alone pointed at the wrong syllable (it told a test take to stress *Sen* in *sentiamoci*), and a wrong tip teaches the wrong thing.

## Evaluation

`scripts/pronunciation-eval/` runs offline: `corpus.sh` builds macOS voice readings, `gemini.sh` fetches the four Gemini reference voices (26 words, $0.02 once, capped), `run.sh` scores natives, swapped words and degraded takes. The corpus is gitignored.

Results with the shipped calibration (Gemini natives as reference and takes, macOS voices as other natives):

| Group | Median score | p10 |
| --- | --- | --- |
| Gemini native takes | 97 | 90 |
| Native with 20 dB noise | 95 | 78 |
| macOS voice takes (another TTS engine) | 79 | 49 |
| The owner's 4 real takes (pala, palla, gnocchi, per favore) | 89 | 68 |
| Geminate swapped (pala said for palla) | 78 | 78 |
| One sound swapped (pane for cane) | 93 | 80 |
| A different word | 70 | 56 |

The old engine gave the owner's takes 63–72. The right word beats a different word in 72 of 72 pairs, a geminate swap in 132 of 168 and a one-sound swap in 60 of 72. The length tip catches 95 of 168 geminate swaps and fires on 9 of 312 native takes. Assessment takes about 30 ms.

Limits: a single substituted consonant barely moves the score, because voice differences are as large as the difference between one consonant and another. A different word is clearly lower but not failing. Catching those reliably needs a phoneme-level model (Goodness of Pronunciation, forced alignment) and learner recordings with teacher labels. Those are the next steps if the product needs them. [Witt and Young](https://doi.org/10.1016/S0167-6393(99)00044-8), [Automatic Pronunciation Assessment review](https://aclanthology.org/2023.findings-emnlp.557/).

Set `L2_PRONUNCIATION_PRACTICE=0` on the Convex deployment to hide Say it and disable its actions.
