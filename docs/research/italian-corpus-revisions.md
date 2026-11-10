# Italian corpus revisions — 10 November 2026

Implemented the six approved improvements within existing learning flows. No
new learner-facing feature or activity type was added.

| Finding | Change |
| --- | --- |
| Teaching references contained errors and overcorrections | Read the Italian `commonErrors` entries across 60 chapters / 199 requirements. Revised 45 requirement references: corrected object/recipient clitics, the passive example, meaning-changing corrections, tense claims, pronoun and register interpretation, and punctuation restrictions imported from English. Replaced three mixed-language Italian model examples with actual Italian utterances or exchanges. |
| Conversational words lacked contrasting functions | Revised 16 live Italian catalog entries. `allora`, `tipo`, `magari`, `ecco`, `comunque`, `proprio`, `pure`, and `certo` now distinguish useful functions with contextual examples and usage notes. Kept separate meanings using the existing Term Meaning shape, made optionally available on catalog rows. |
| Draft checking discarded the exchange | Removed both context omissions: the action now forwards its existing bounded context and the checker includes it. The prompt distinguishes incorrect form, potentially misleading wording, optional style, and insufficient context. Corrections must preserve the intended people, recipient, time, certainty, and register. |
| Practice underrepresented the counterpart | Revised six Italian practice briefs and the existing roleplay scenario instructions to include offers, follow-ups, unit clarification, recipient questions, and qualified replies. All concrete prompt examples are explicitly illustrative and contextual, with fresh wording and other suitable situations encouraged. |
| Catalog examples did not reach ordinary practice | New Everyday Terms receive all examples, up to three per Meaning, or the catalog's explicitly authored separate Meanings. Backfilled eligible existing Terms. Also fixed example-index drift when practice skips empty examples. |
| Closed exercises could imply false certainty | Recall distractors now receive the displayed English meaning and exact context, or just the displayed meaning for meaning recall. The prompt rejects valid alternatives and permits fewer distractors. Removed unchecked session-word padding; if no usable alternatives remain, the existing audio typing task is used. Sentence reconstruction still checks the saved order, with instructions and feedback identifying it as the example's order rather than the only grammatical sentence. |

## Database outcome

Applied directly to development deployment **impressive-jay-592** after a full
preview. CSV files were not changed.

- Italian catalog: **1,000 rows retained; 16 changed**.
- Catalog entries revised: `di`, `allora`, `tipo`, `magari`, `ecco`, `comunque`,
  `proprio`, `pure`, `certo`, `la`, `se`, `mi piace`, `ho bisogno di`, `ricevuta`,
  `chiudere`, `valere`.
- Clear example fixes include replacing the `da` example under `di`, correcting
  `per favorire` to `per favore`, and replacing the unnatural `La pena vale la
  fatica` with `Ne vale la pena`.
- Saved Terms: **2,172 rows retained; 305 updated; 1,867 unchanged**.
- The migration left **27 Italian Everyday Terms with differing learner content
  untouched**. Eight other Italian Everyday Terms already needed no change.
- Verified that the only changed Term fields were `meanings`, `catalogExamples`,
  and `updatedAt`. IDs, Term identities, rankings, SRS status and review history,
  notes, favorites, labels, archive state, and unrelated languages were preserved.
- Migration inputs include expected old content. Unexpected catalog changes
  abort the transaction. Writes are bounded to 100 Terms per page, preserve
  differing learner meanings/examples, and are idempotent.

Local before/after snapshots, the exact patch, preview and application logs,
and verification results are in `output/italian-corpus-revisions/`. The files
containing full snapshots have owner-only read/write permissions. They are
local audit artifacts, not a new catalog import source.

## Reference maintenance and provenance

The reviewed reference edits live in
`src/domains/guided-learning/italian-authoring-review.json`. The existing authoring
generator applies them to its generated output. The offline update command is:

```sh
node scripts/generate-guided-learning-authoring.mjs --apply-italian-review
```

This offline path was run without model calls. No broad model regeneration was
performed. Other languages' authored references, topic IDs and requirement IDs
are unchanged. Italian chapter content is versioned `2026-11-10.1`; existing
stored learner sessions were not rewritten.

Corpus context came from the annotation documents for episode 271
(`ei_059b1542f2e69232`, discourse markers), the breakfast exchange
(`ei_3f1febc04d91d30a`), and the market exchange (`ei_1523d255058f5d35`). The new
product examples are edited illustrations of the conversational functions,
not a claim that ASR text has been audio-verified or that these phrases exhaust
Italian usage. The catalog review was targeted; this was not a comprehensive
linguistic certification of all 3,000 original examples or learner-authored Terms.

Grammar checks also used primary references:

- [Accademia della Crusca on combined clitics and feminine recipients](https://accademiadellacrusca.it/it/consulenza/glielo-potremmo-spiegare-cos%C3%AC/757).
- [Treccani on future indicative in real conditions](https://www.treccani.it/magazine/lingua_italiana/domande_e_risposte/grammatica/grammatica_353.html).
- [University of Cagliari material on punctuation and coordinated clauses](https://web.unica.it/unica/protected/297700/0/def/ref/MAT233459/).

## Verification and delivery

- Full test suite: **123 files, 470 tests passed**. Regression coverage includes
  context reaching the draft-check model boundary, catalog examples and separate
  senses surviving import, example indices after blanks, recall fallback,
  migration preview, stale-input refusal, learner-edit/SRS preservation, and
  repeat-application idempotence.
- Lint and production build passed.
- Live database readback verified the exact changed catalog IDs, unchanged
  identities and progress, and agreement between every updated Term and the
  final catalog.
- The initial development backend sync ran from the uncommitted checkout,
  including the previously approved prompt changes. Delivery uses `main` and
  syncs the active development backend to the same code. No production backend
  deployment or manual frontend publication is part of this change.
- No browser session or live model-response evaluation was run. The prompt
  changes improve the supplied policy and data; the tests prove wiring and
  persistence behavior rather than linguistic judgment by a live model.
