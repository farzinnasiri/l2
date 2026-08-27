# Conversational-agent memory: history, retrieval, and extracted state

_Researched 2026-08-25 against original papers, official framework/provider documentation, and the GDPR text. This note investigates the architecture question; it does not propose an L2 implementation._

## Executive finding

The evidence does **not** support making an automatically rewritten memory summary or extracted fact ledger the default source of truth for a conversational assistant.

The strongest practical pattern is **history first, derived context second**:

1. retain a purpose- and time-bounded, timestamped conversation record as the evidence;
2. use recent history directly while the corpus is small;
3. retrieve source turns or small source-backed chunks when the history becomes too large;
4. treat summaries, extracted facts, embeddings, and temporal annotations as rebuildable projections used to find or compress evidence—not as unquestioned facts about the user;
5. create independently durable user memory only when the product has a specific reason to do so, with explicit provenance, correction, visibility, and deletion behavior.

This is not “store everything forever.” Raw history is personal data too and needs a retention and deletion policy. The important distinction is authority: an extracted representation should not silently replace the conversation from which it was inferred.

## What “memory” can mean

The literature and products use one word for several different mechanisms:

| Mechanism | Stored representation | Main benefit | Main risk |
|---|---|---|---|
| Working context | Recent turns placed directly in the prompt | Complete local context | Token cost and context-position failures |
| History retrieval | Raw turns or session chunks plus a search index | Preserves original wording and evidence | Retrieval can miss or over-select |
| Summary projection | A lossy session or rolling summary | Cheap, compact context | Omission, distortion, and stale claims |
| Structured semantic memory | Extracted facts/preferences/profile fields | Direct personalization and filtering | False, overgeneralized, or outdated user claims become durable |
| Episodic/event memory | Past events with source and time | Follow-up and temporal reasoning | Ambiguous dates, unresolved outcomes, and lifecycle complexity |
| Explicit saved memory | A user intentionally asks the system to retain something | Clear user value and intent | Still needs correction, scope, and deletion controls |

LangChain's official memory guide similarly distinguishes thread-scoped short-term state from cross-thread long-term memory, and semantic facts from episodic experience. It also warns that repeatedly regenerating one profile becomes error-prone as it grows; collections lose less information but create difficult insert/update/delete and retrieval behavior. [LangChain memory guide](https://docs.langchain.com/oss/python/concepts/memory)

## Evidence on raw history versus extracted memory

### Small histories: full context can be the stronger baseline

The 2025 ConvoMem preprint evaluated memory-dependent questions over progressively growing histories. In its benchmark, full-context approaches achieved 70–82% accuracy under 150 interactions, while the tested Mem0 RAG configuration achieved 30–45%. The authors found full context strongest for roughly the first 30 conversations and still viable, with cost/latency tradeoffs, up to roughly 150. These are benchmark-specific transition points, not universal production thresholds, and the paper is a recent preprint rather than settled evidence. [ConvoMem paper](https://arxiv.org/abs/2511.10523), [official code and data](https://github.com/SalesforceAIResearch/ConvoMem)

This argues against paying the semantic and operational cost of extracted memory before a real scale problem exists. It does not show that arbitrarily long prompt replay is reliable.

### Large histories: replaying everything is also not enough

“Lost in the Middle” found that long-context models often use information near the beginning or end of a prompt better than information in the middle, including models designed for long context. [Liu et al., TACL 2024](https://aclanthology.org/2024.tacl-1.9/)

LoCoMo tested conversations averaging 300 turns, 35 sessions, and about 9,000 tokens. Long-context and RAG strategies improved results but remained substantially below human performance, particularly on long-range temporal and causal understanding. [Maharana et al., ACL 2024](https://arxiv.org/abs/2402.17753), [official dataset and code](https://github.com/snap-research/LoCoMo)

Therefore, raw history is best understood as canonical evidence, not necessarily the exact prompt representation. A system can preserve source turns while selecting and compressing what the model reads.

### Extraction works better as an index augmentation than as a replacement

LongMemEval evaluates five abilities that a single “remember relevant things” instruction conceals: information extraction, cross-session reasoning, temporal reasoning, knowledge updates, and abstention. Across long histories, its experiments found:

- decomposing sessions into conversation rounds improved retrieval/reading;
- replacing source sessions or rounds with extracted summaries or facts generally reduced question-answering performance because of information loss;
- extracted facts helped the narrower multi-session reasoning category;
- adding extracted facts **to the retrieval key while retaining the original value** improved average recall by 9.4% and final accuracy by 5.4% across the tested models;
- time-aware query expansion improved recall on temporal questions by narrowing retrieval to inferred time ranges, but the smaller tested model hallucinated or missed time ranges;
- correct retrieval still did not guarantee correct generation.

The paper's most relevant design is therefore not “store facts instead of dialogue.” It is “retain the source value and use extracted facts as an additional way to find it.” [LongMemEval, ICLR 2025](https://arxiv.org/abs/2410.10813), [official benchmark code](https://github.com/xiaowu0162/LongMemEval)

Generative Agents provides an earlier architectural precedent: it stores a comprehensive natural-language stream of experiences, derives higher-level reflections, and dynamically retrieves relevant records. The reflections supplement rather than erase the experience record. Its evaluation concerns believable simulated agents, so it should be treated as a design precedent rather than direct evidence for a learner companion. [Park et al., 2023](https://arxiv.org/abs/2304.03442)

## Failure modes introduced by active extracted memory

### 1. Lossy consolidation

A rolling summary or profile has a fixed capacity. Each rewrite can omit details, collapse uncertainty, merge different events, or turn an assistant inference into a user fact. LongMemEval directly found that replacing source turns with summaries/facts generally harmed detailed QA. LangChain documents that updating one growing profile becomes error-prone, while a collection reduces loss but shifts complexity into reconciling and searching items.

### 2. Temporal staleness and contradiction

Preferences, plans, relationships, locations, and goals change. A timeless fact such as “the learner is interviewing for a job” can remain active after rejection, acceptance, cancellation, or a change of mind. LongMemEval treats knowledge updates and temporal reasoning as separate capabilities because retrieving a topically similar statement is insufficient; the system must reason about event time and later evidence.

A structured temporal knowledge graph can model validity intervals and supersession, as Zep/Graphiti demonstrates, but that is additional machinery with extraction and reconciliation failure modes of its own—not a free correctness upgrade. The Zep paper is vendor-authored and should be treated as evidence that the design is possible, not proof that every conversational product needs it. [Zep temporal knowledge graph paper](https://arxiv.org/abs/2501.13956)

### 3. Retrieval miss and context fragmentation

Semantic similarity does not reliably retrieve implicit preferences, multi-message evidence, negation, or a temporally qualified event. Summaries improve compactness but can remove exactly the wording needed to interpret a later query. Collections of atomic facts can also destroy the relationship between claims that was clear in the original dialogue.

### 4. Inappropriate reuse

Even a correctly extracted memory can be harmful in the wrong context. PersistBench, a recent 2026 preprint, tests cross-domain leakage and memory-induced sycophancy when persistent memories are injected into later sessions. Across 18 tested models it reports median failure rates of 53% on cross-domain samples and 97% on sycophancy samples. Because this is new benchmark evidence, the exact rates need replication; the failure classes are nevertheless important: “true and retained” does not imply “relevant and safe to use now.” [PersistBench](https://arxiv.org/abs/2602.01146)

### 5. Abstention failure

A memory system must distinguish “not found,” “not stated,” “formerly true,” and “contradicted.” LongMemEval explicitly evaluates abstention because retrieval systems and LLMs otherwise tend to answer despite missing evidence. An active fact store can make this worse by giving an old or inferred claim the appearance of authority.

### 6. Write-path cost and freshness

Official LangChain documentation describes two write patterns. Hot-path extraction makes memory immediately available but adds latency and forces the responding agent to multitask. Background extraction avoids user-facing latency and can consolidate across conversations, but memories are unavailable until the job runs and require separate triggering and failure handling. Neither timing model resolves what should be remembered or whether the extraction is correct. [LangChain memory guide](https://docs.langchain.com/oss/python/concepts/memory)

## Privacy, correction, and deletion

Storing a derived memory creates another representation of personal data. It may be more sensitive than the source because it concentrates a person's preferences, relationships, identity claims, or inferred traits.

The GDPR establishes relevant engineering constraints rather than a specific chatbot architecture:

- Article 5 requires purpose limitation, data minimisation, accuracy and updating, storage limitation, and integrity/confidentiality.
- Article 16 provides a right to rectify inaccurate personal data.
- Article 17 provides erasure rights in applicable circumstances, including when data is no longer necessary for its purpose.
- Article 19 requires communicating rectification, erasure, or restriction to recipients, subject to its stated exception.

[Official GDPR text, Articles 5 and 16–19](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32016R0679)

OpenAI's own Memory documentation illustrates the product and data-model hazard of independent stores: ChatGPT supports both saved memories and reference to chat history, and deleting a chat does not delete a saved memory derived from it. Users must delete the memory separately. This is product precedent, not evidence that the separation is desirable for L2; it demonstrates the deletion semantics that duplicated stores create. [OpenAI Memory controls](https://openai.com/index/memory-and-new-controls-for-chatgpt/), [OpenAI Memory FAQ](https://help.openai.com/en/articles/8590148-memory-faq)

For any derived representation, reliable deletion therefore needs a dependency relationship:

```text
source turn(s)
    -> derived chunk/summary/fact
    -> search key or embedding
    -> downstream cache/context
```

If a source is corrected or deleted, every dependent representation must be corrected, deleted, or rebuilt. If provenance is missing, complete erasure becomes a semantic search problem with uncertain coverage.

## Practical architecture options

These are general patterns derived from the evidence, not L2 prescriptions.

### A. Retention-bounded history only

Store timestamped conversation turns and send the relevant recent/full history directly to the model.

Use when histories are small and the product has not demonstrated a need for cross-session personalization at scale. This has the fewest semantic write paths. Its limits are prompt cost, latency, retention exposure, and unreliable long-context reading.

### B. History as authority, retrieval as projection

Store timestamped source turns. Build a disposable lexical/semantic index over turns or small conversation rounds. At response time, retrieve source passages and let the model synthesize context. Optional summaries/facts expand search keys but do not replace source values.

This is the most directly supported middle ground in LongMemEval. It introduces retrieval misses and index deletion/rebuild work, but preserves provenance and avoids turning extraction into durable truth.

### C. History plus a narrow explicit-memory product

Add a small, user-visible store only for information intentionally saved or for a tightly defined class with demonstrated product value. Each item needs its source, scope, timestamps, correction/deletion path, and evidence status. Retrieval should remain contextual rather than injecting the entire memory set into every conversation.

This buys reliable cross-session availability for selected information. It also creates a second personal-data store and a new product promise: the system must expose what it believes, keep it current, and fully forget it when asked.

### D. Extracted memory without retained history

Keep only summaries or structured facts and discard source conversation text.

This can reduce retained volume, but it makes extraction loss irreversible, weakens provenance and correction, and cannot recover details omitted during consolidation. It is appropriate only if those losses are explicitly acceptable and the reduced representation satisfies the stated purpose and privacy policy.

## Evidence-weighted conclusion

There is no evidence-backed need to begin with a continuously rewritten active-memory store. The current research instead supports a progressive architecture:

- direct history while it remains small;
- source-backed retrieval when cost or context utilization becomes a measured problem;
- lossy summaries and extracted facts as rebuildable search/compression aids;
- independently durable memory only for a narrow, explicit product requirement.

The key invariant is provenance: a generated memory should remain traceable to what was actually said, when it was said, and whether later evidence superseded it. Without that, the system pays the cost of a second database while losing the reliability of the first.

## Evidence limits and open questions

- LongMemEval, LoCoMo, and ConvoMem measure benchmark QA, not whether learners experience a companion as attentive, natural, or intrusive.
- ConvoMem's numerical thresholds come from one recent preprint and particular models/system configurations; L2 would need its own usage distribution, token costs, latency targets, and memory-quality evaluation before adopting them.
- PersistBench is also recent preprint evidence. It identifies plausible safety classes, but its rates should not be treated as production incidence.
- Vendor papers and framework docs reveal implementable patterns and operational tradeoffs, but their product claims are not independent comparative evidence.
- GDPR applicability and lawful basis depend on the actual processing context; this note identifies engineering implications, not legal advice.
- The unresolved product question is not only “what can the system recall?” It is “which past information is useful to reintroduce, in which context, with what user expectation and control?” That requires product research in addition to retrieval benchmarks.

## Primary sources

- [LongMemEval paper](https://arxiv.org/abs/2410.10813) and [official repository](https://github.com/xiaowu0162/LongMemEval)
- [LoCoMo paper](https://arxiv.org/abs/2402.17753) and [official repository](https://github.com/snap-research/LoCoMo)
- [ConvoMem paper](https://arxiv.org/abs/2511.10523) and [official repository](https://github.com/SalesforceAIResearch/ConvoMem)
- [Lost in the Middle](https://aclanthology.org/2024.tacl-1.9/)
- [Generative Agents](https://arxiv.org/abs/2304.03442)
- [PersistBench](https://arxiv.org/abs/2602.01146)
- [Zep temporal knowledge graph paper](https://arxiv.org/abs/2501.13956)
- [LangChain official memory guide](https://docs.langchain.com/oss/python/concepts/memory)
- [OpenAI Memory controls](https://openai.com/index/memory-and-new-controls-for-chatgpt/) and [Memory FAQ](https://help.openai.com/en/articles/8590148-memory-faq)
- [GDPR official text](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32016R0679)
