# Reading Lab experience: evidence and design implications

_Researched 2026-08-06. This note distinguishes findings supported by research from product hypotheses that still need testing in L2._

## Executive conclusion

Reading should remain the stable primary object. L2 should act as an on-demand companion that can explain, gloss, listen, or discuss a specific passage without replacing the text or forcing the learner into a separate workspace.

The strongest evidence supports:

- sustained reading of sufficiently accessible target-language material;
- lightweight, on-demand glosses for unfamiliar language;
- deliberate cues that signal genuinely relevant structure;
- occasional prompts that make the learner explain meaning in their own words.

The evidence does **not** support decorating every reading with generated images, automatically bolding many language forms, treating a self-rating as proof of comprehension, or assuming that simultaneous audio always improves understanding. Those can be useful product experiments, but they need narrower roles and measurement.

## What the evidence says

### 1. Preserve a reading-for-meaning loop

Extensive reading—reading a large amount of comparatively easy material for meaning or pleasure—has consistent small-to-medium benefits across comprehension, reading rate, and vocabulary. A meta-analysis of 49 studies and 5,919 learners found small-to-medium effects and described extensive reading as reading “a lot of easy material”; curriculum-integrated extensive reading performed particularly well. [Jeon & Day, 2016](https://files.eric.ed.gov/fulltext/EJ1117026.pdf) A separate meta-analysis also found an overall advantage for extensive reading. [Nakanishi, 2015](https://doi.org/10.1002/tesq.157)

**Design implication:** do not make every sentence an exercise. Let the learner continue reading after getting the gist. Put deeper analysis behind a deliberate action such as selecting a phrase, asking L2, or entering a study moment.

**Boundary:** extensive reading and intensive reading have different goals. Reading Lab can support both, but a single paragraph should not continuously oscillate between “enjoy the text” and “inspect every form.” The interface should make help easy without making help mandatory.

### 2. Vocabulary and language comprehension are central constraints

Across almost 21,000 learners, vocabulary knowledge correlated substantially with L2 reading comprehension (`r = .57`). [Zhang & Zhang, 2022](https://doi.org/10.1177/1362168820913998) Another meta-analysis found L2 vocabulary and grammar among the strongest correlates of passage-level comprehension. [Jeon & Yamashita, 2014](https://doi.org/10.1111/lang.12034) A broader comparison of first- and second-language readers found the largest L2 gap in language comprehension rather than decoding, suggesting that support should usually target meaning, vocabulary, and language knowledge unless a decoding problem is known. [Melby-Lervåg & Lervåg, 2014](https://pubmed.ncbi.nlm.nih.gov/23937316/)

**Design implication:** the default intervention should answer “what does this mean here?” before offering an abstract grammar lesson. A selection-aware L2 response should preserve the selected phrase, give a concise contextual meaning, and return the learner to the same location.

### 3. Glosses work, but more modes are not automatically better

A meta-regression of 42 studies (3,802 learners) found higher immediate and delayed vocabulary learning from glossed than nonglossed reading. L1 glosses outperformed L2 glosses overall; there was no significant difference among textual, pictorial, and auditory gloss modes. Multiple-choice glosses were strongest in that dataset, while in-text glosses and end glossaries were weakest. [Yanagisawa, Webb, & Uchihara, 2020](https://doi.org/10.1017/S0272263119000688)

Adding another gloss modality has a positive average effect, but it is moderated by learner, gloss, text, and test characteristics rather than being a universal “more media is better” rule. [Ramezanali, Uchihara, & Faez, 2021](https://doi.org/10.1002/tesq.579)

**Design implication:** use an on-demand word/phrase popover as the basic primitive. It can start with a short source-language meaning, retain the target-language phrase, and optionally expose pronunciation, an example, or an image when those add information. Do not pre-open glosses throughout the page.

**Product hypothesis to test:** a contextual choice (“Which meaning fits here?”) may create useful retrieval without feeling like a school quiz. The gloss meta-analysis supports the learning format, but it does not prove that this interaction will improve L2 retention in this product.

### 4. Reading while listening should be optional support, not the default

A systematic review and meta-analysis of 30 studies found only a trivial overall comprehension benefit for reading while listening versus reading alone (`g = .18`). The reliable advantage appeared in externally paced conditions; self-paced reading showed no reliable comprehension benefit. The authors found too little evidence to generalize specifically about L2 learners, although some may benefit. [Clinton-Lisell, 2023](https://commons.und.edu/ehb-fac/75/)

**Design implication:** offer synchronized audio as a learner-controlled mode for pronunciation, phrasing, accessibility, or a second pass. Do not auto-play it, lock scroll to narration, or present it as inherently superior to silent reading. Measure who uses it and whether they replay, finish, or abandon.

### 5. Selective signaling can help; blanket “language highlighting” can hurt meaning

Across 103 multimedia-learning studies, cues that highlighted relevant organization improved retention and transfer and reduced cognitive load on average. [Schneider et al., 2018](https://doi.org/10.1016/j.edurev.2017.11.001) However, the L2-specific evidence is more cautionary: a meta-analysis of visual input enhancement such as bolding or underlining found only a small effect on grammar learning (`d = .22`) and a small negative effect on meaning processing (`d = -.26`). [Lee & Huang, 2008](https://eric.ed.gov/?id=EJ805180)

**Design implication:** use typography to expose the text’s meaning structure—paragraph rhythm, dialogue turns, section breaks, and perhaps one or two intentionally selected expressions—not to turn the entire reading into a field of automatically emphasized grammar and vocabulary. Any automatic annotation layer should be off by default or progressively revealed.

### 6. Relevant images may support a concept; decorative images can distract

The multimedia-gloss evidence does not show a universal pictorial advantage over textual or auditory glosses. Decorative or interesting-but-irrelevant details have repeatedly shown a small detrimental effect on learning; a 2026 multilevel meta-analysis of 50 studies found negative effects on comprehension, recall, and transfer, mediated mainly through greater extraneous cognitive load. [Cheng et al., 2026](https://doi.org/10.1007/s10648-025-10099-z) Earlier experimental work likewise found that decorative images can impair comprehension and that semantic connectedness matters. [Schneider et al., 2018](https://eric.ed.gov/?id=EJ1168614)

**Design implication:** do not generate an image merely because every reading “needs visual interest.” Use imagery when it resolves a concrete referent, establishes a scene, conveys spatial relations, or becomes a retrieval cue tied to the text. A single scene anchor or optional selected-word image is safer than an illustrated image stream.

**Product hypothesis to test:** one semantically faithful cover/scene image may improve approach motivation and later recall. Test it against no image and record both completion and comprehension—not clicks alone. Generated images also introduce latency, cost, inconsistency, and possible cultural or factual errors.

### 7. A comprehension slider is useful reflection data, not a comprehension test

The Council of Europe describes reading as an active effort to construct meaning and notes that comprehension is an internal, complex process that must be inferred from external behavior. Assessment depends on the text, reader, context, purpose, and task. [Council of Europe: Reading comprehension](https://www.coe.int/en/web/common-european-framework-reference-languages/reading-comprehension) The CEFR includes self-assessment descriptors, making reflection legitimate, but an empirical study of advanced L2 readers found that a five-point self-rating did not accurately predict placement or later reading performance. [Brantmeier, 2006](https://doi.org/10.1016/j.system.2005.08.004)

**Design implication:** an end-of-reading control should ask about the **experience**, not claim to measure mastery. Prefer four labeled states over a percentage slider:

1. “I got the main idea.”
2. “I got it, with a few gaps.”
3. “I followed parts of it.”
4. “I was mostly lost.”

Use the answer to tune future text difficulty, support density, and whether L2 offers a recap. Do not award correctness, update a proficiency score directly, or label it a comprehension result.

For a stronger—but still non-school-like—signal, offer an **optional one-sentence teach-back**: “Tell L2 what happened / what the point was.” A meta-analysis of 64 reports found a moderate overall benefit from self-explanation prompts (`g = .55`), including while studying text. [Bisra et al., 2018](https://eric.ed.gov/?id=EJ1186664) This supports a generative reflection prompt, not necessarily automated grading.

### 8. Conversation should remain visibly grounded in the reading

Direct evidence for the exact “reader plus LLM dock” layout is still limited. Adjacent evidence and established product patterns are useful:

- Paper Plain combined in-situ section explanations, term definitions, and question-to-passage navigation; its usability study found that readers valued plain-language support kept near the source. [August et al., 2023](https://doi.org/10.1145/3589955)
- NotebookLM answers from selected sources and lets a citation navigate back to the supporting passage. This is a product precedent, not proof of learning efficacy. [Official NotebookLM chat documentation](https://support.google.com/notebooklm/answer/16179559)
- LingQ’s official reader support separates full-page reading from a sentence mode and offers word/phrase meanings on demand; the company has also reported that reader clutter made focus harder. Again, this is precedent rather than causal evidence. [LingQ reader support](https://www.lingq.com/en/ios-app-support/), [LingQ 5.0 product note](https://www.lingq.com/blog/introducing-lingq-5-0/)
- Research on digital L2 annotation describes value in anchoring discussion to passages, while also calling for more structure for novice learners. [Thoms & Poole, 2017](https://doi.org/10.1016/j.system.2017.08.003)

**Design hypothesis:** on desktop, keep the reading centered and stable while the dock expands upward only to a bounded height. Pin the selected sentence or paragraph at the top of L2’s response and make “back to passage” restore the exact scroll position. On mobile, use the same bottom dock as a reversible sheet; show a compact quoted passage inside it rather than a permanent sidebar. This preserves spatial context without asking the learner’s eyes to live at the edge of the screen.

## Recommended interaction model to prototype

### The continuous reading state

- The text is the only large surface.
- The dock stays compact: L2 entry point, optional audio control, and “Check my words” only when the composer has text.
- Selecting a word or phrase opens a small anchored gloss, not the full conversation.
- No automatic generated images, grammar markings, or coach messages interrupt reading.

### The L2 conversation state

- The same dock expands to a bounded, scrollable conversation.
- The current passage/selection remains pinned as visible context.
- Suggested paths are concrete: “Explain this,” “Why this wording?”, “What happened here?”, “Say it more simply,” and a free question.
- L2 answers in the learner’s source language as needed while keeping short target-language examples. Answers cite or quote the relevant passage and include “return to text.”
- Closing the dock restores the text and scroll position exactly.

### The end-of-reading state

- Ask one reflective comprehension question using semantic choices, not a numeric score.
- Offer, but do not require, a one-sentence teach-back to L2.
- If the learner reports difficulty, offer one clear next step: concise recap, replay with audio, or reopen the hardest saved passage.
- If the learner reports good understanding, let them finish immediately; do not turn success into compulsory exercises.

## What to measure before expanding the feature set

Instrument behavior by learner level and text difficulty:

- reading completion and return rate;
- time spent reading versus time spent in support UI;
- gloss opens per 100 words and whether the learner resumes reading;
- selected-passage questions versus generic chat;
- audio adoption, replay, and abandonment;
- self-rated comprehension alongside a lightweight behavioral signal such as the optional teach-back;
- later recognition/use of saved words or expressions;
- generated-image latency, cost, and whether images improve completion or recall over a no-image control.

The primary failure signal is not “low feature engagement.” It is help usage that fragments reading, leads to abandonment, or replaces the learner’s effort to construct meaning.

## Evidence boundaries and open questions

- Meta-analyses aggregate varied learners, languages, materials, and outcomes; effect sizes do not define the exact L2 interface.
- Glossing evidence is stronger for vocabulary learning than for uninterrupted reading enjoyment.
- Reading-while-listening evidence is mixed and not sufficiently L2-specific for a default-mode claim.
- Self-assessment is useful for reflection and personalization but cannot stand alone as a mastery measure.
- The optimal height, transition, mobile behavior, and passage-pinning pattern for an AI dock are product hypotheses requiring usability testing.
- “Modern users have short attention spans” is not used here as an established scientific premise. Design instead for observable interruption, cognitive load, perceived effort, and the learner’s reason to continue.
