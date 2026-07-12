# L2 import pipeline: engineering research
_Researched 2026-07-12. Prices and model availability are snapshots and should be read from OpenRouter's models API at deployment time._

## TL;DR

Build one import domain with three adapters—image, pasted text, and PDF—not three separate products. All adapters should produce the same versioned `ReadingDocument` structure (title, language, ordered blocks, source references, warnings, and provenance). The existing reader should consume that structure; TTS should remain a derived/cacheable output rather than part of ingestion.

Recommended initial model strategy:

- **Images / screenshots / book photos:** start with `google/gemini-3.1-flash-lite` using minimal reasoning and strict structured output. It is GA, accepts image and text input, has a 1M context window, and costs $0.25/M input and $1.50/M output on the current OpenRouter page. OpenRouter explicitly describes it as optimized for simple extraction and high-volume, low-latency workloads. Escalate low-confidence or failed pages to `openai/gpt-5-mini`, not every capture.
- **Pasted text:** do not use an OCR or vision model. Validate length, normalize Unicode and whitespace deterministically, then use the same Flash Lite model only when semantic reconstruction is needed (headings, paragraphs, dialogue, junk removal, language metadata). Preserve the original text.
- **PDFs:** inspect first. For ordinary text PDFs, use OpenRouter's free `cloudflare-ai` file-parser and then the cleanup model. For scans or layout-heavy PDFs, use `mistral-ocr` ($2/1,000 pages), followed by cleanup. Native Gemini PDF processing is a useful quality fallback, but should not be the only path.
- **Contract:** require strict JSON Schema (`response_format: { type: "json_schema" }`) and validate it server-side. Store both immutable source/extraction and the editable canonical document. Never silently overwrite source text.
- **Mobile/PWA:** `<input type="file" accept="image/*" capture="environment">` is a progressive enhancement, not a guaranteed camera API. Keep a normal image picker alongside it. Receiving OS shares through a PWA share target is limited/experimental and requires installation; treat it as a later accelerator, not the core intake path.

## Why one canonical output matters

The expensive design mistake would be leaking input-specific decisions into the reader: PDF pages, OCR blocks, and pasted paragraphs should not each require reader branches. Ingestion should absorb that complexity and emit one stable object. A minimal conceptual contract is:

```ts
type ReadingDocument = {
  schemaVersion: 1;
  title: string | null;
  detectedLanguage: string;
  blocks: Array<{
    id: string;
    kind: "heading" | "paragraph" | "dialogue" | "list";
    text: string;
    source?: { page?: number; imageId?: string };
  }>;
  warnings: Array<{
    code: "uncertain_text" | "truncated" | "unsupported_layout";
    blockId?: string;
  }>;
};
```

This is illustrative, not an implementation prescription. Bounding-box geometry should only enter the public reader contract if the product truly needs tap-to-original highlighting; otherwise keep it private to extraction.

## OpenRouter capabilities that shape the design

OpenRouter accepts image URLs or base64 image data and supports multiple images, although the per-request image count varies by model/provider. It recommends prompt text before image parts. Local/private images therefore can go directly as base64, but storing them first and passing a short-lived URL avoids base64 payload inflation for larger files. [OpenRouter image inputs](https://openrouter.ai/docs/guides/overview/multimodal/image-understanding)

PDFs can be supplied as public URLs or base64 data to `/api/v1/chat/completions`. OpenRouter can pass PDFs natively to a compatible model or parse them for any other model through the `file-parser` plugin. The documented engines are `cloudflare-ai` (PDF to Markdown, free), `mistral-ocr` (best for scanned/image PDFs, $2/1,000 pages), and `native` (model input-token pricing). If no engine is chosen, OpenRouter tries native processing and otherwise defaults to Mistral OCR. [OpenRouter PDF inputs](https://openrouter.ai/docs/guides/overview/multimodal/pdfs)

One caveat matters for illustrated PDFs: Mistral OCR and Cloudflare parsing forward at most eight extracted images per PDF downstream; surplus images are dropped, while extracted text is preserved. A language reader focused on prose may accept this, but comics, worksheets, and image-led textbooks need either per-page processing or native PDF vision. [OpenRouter PDF inputs](https://openrouter.ai/docs/guides/overview/multimodal/pdfs)

OpenRouter's file upload endpoint currently accepts files up to 100 MB, but that transport maximum should not become L2's product limit. L2 should set lower initial page/byte/character caps based on latency, abuse, and cost. [OpenRouter file upload](https://openrouter.ai/docs/api/api-reference/files/upload-file)

Strict structured outputs are available on compatible models through JSON Schema; unsupported models fail rather than silently honoring the request. OpenRouter also offers response healing for non-streaming schema responses, but application-side schema validation and retry/escalation are still necessary. [OpenRouter structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)

## Concrete model comparison

All prices below are current OpenRouter list prices per one million tokens, input/output.

| Model ID | Inputs / context | Structured output | Price | Best role | Tradeoff |
|---|---|---:|---:|---|---|
| `google/gemini-3.1-flash-lite` | text, image, audio, video, PDF; 1M | Yes | $0.25 / $1.50 | Default OCR + document cleanup | Cheapest current native-file candidate with a GA label; quality must be tested on L2's languages and real phone photos. |
| `qwen/qwen3-vl-8b-instruct` | text, image; 256K | Yes | from $0.08 / $0.50 on its API page | Low-cost image OCR challenger | OpenRouter describes OCR coverage across 32 languages and document parsing; no native file/PDF input, so PDFs need parsing first. Provider pricing/availability varies. |
| `mistralai/mistral-small-3.2-24b-instruct` | text, image; 128K | Yes | $0.075 / $0.20 | Very cheap cleanup or OCR challenger | DocVQA/vision capable and inexpensive, but shorter context and older model; PDF requires parser. |
| `openai/gpt-4.1-mini` | text, image, file; ~1M | Yes | $0.40 / $1.60 | Stable quality fallback candidate | Modest premium over Flash Lite; older than GPT-5 Mini but no reasoning-token complexity. |
| `openai/gpt-5-mini` | text, image, file; 400K | Yes | $0.25 / $2.00 | Escalation for ambiguous extraction/formatting | Higher output cost and materially higher observed latency than cheap models; use selectively. |
| `google/gemini-3.5-flash` | text, image, audio, video, PDF; 1M | Yes | $1.50 / $9.00 | Evaluation ceiling / difficult-layout fallback | Strong current multimodal option, but 6x Flash Lite input and output price; excessive as the default ingestion worker. |

Sources: [Gemini 3.1 Flash Lite](https://openrouter.ai/google/gemini-3.1-flash-lite/pricing), [Qwen3 VL 8B Instruct](https://openrouter.ai/qwen/qwen3-vl-8b-instruct/api), [Mistral Small 3.2 24B](https://openrouter.ai/mistralai/mistral-small-3.2-24b-instruct/providers), [GPT-4.1 Mini](https://openrouter.ai/openai/gpt-4.1-mini/performance), [GPT-5 Mini](https://openrouter.ai/openai/gpt-5-mini/providers), [Gemini 3.5 Flash](https://openrouter.ai/google/gemini-3.5-flash/api).

The table describes capabilities, not measured L2 accuracy. Do not choose the production default from marketing descriptions alone. Run a small gold-set evaluation before locking it in.

## Recommended ingestion pipeline

### 1. Durable intake

Upload the original into Convex file storage, create an authenticated import record, and return immediately with a visible `uploaded`/`processing` state. Hash the original so retries are idempotent and accidental duplicate uploads can be identified. Keep user identity server-derived from Clerk.

Suggested states: `uploaded -> extracting -> structuring -> ready`, with terminal `needs_review` and `failed`. A single pipeline should own transitions; the UI should not coordinate temporal steps.

### 2. Type-specific extraction

- **Image:** send the image to the default vision model with a narrow transcription prompt. Ask it to preserve visible order, paragraphs, punctuation, and dialogue, and to identify uncertain spans rather than inventing them.
- **Text:** apply byte/character cap, MIME/encoding checks, Unicode normalization, and whitespace cleanup locally. Skip the model entirely when the pasted text is already well formed.
- **PDF:** detect whether usable embedded text exists. Use Cloudflare parsing for text PDFs; Mistral OCR for scan/image PDFs. Process large documents in page ranges so retries, progress, and cost are bounded. Keep page numbers in intermediate output.

### 3. Canonical structuring

Feed extracted text—page chunks where necessary—to a lightweight text-capable model. Require the versioned schema, low temperature, and minimal/no reasoning. Its authority is formatting and classification, not rewriting. Explicit rules should forbid translation, summarization, modernization, and “correction” of unfamiliar proper nouns.

Merge chunks deterministically. Do not ask one final model call to regenerate the whole document; that creates loss and makes long-document retries expensive.

### 4. Validation and escalation

Validate:

- schema and total-length invariants;
- non-empty target-language content;
- suspicious shrinkage/expansion against extracted text;
- duplicate or missing pages;
- model-reported uncertainty.

Retry the same model once only for a transient/schema failure. Escalate a failed page/chunk—not the whole import—to GPT-5 Mini or Gemini 3.5 Flash. Route unreadable captures to `needs_review` with the original visible.

### 5. Reader and TTS

Publish only the validated canonical text to the existing reader. Generate/cache TTS from canonical blocks on demand, using the project's existing TTS boundary. Storing a permanent monolithic audio file at import time increases time-to-ready and creates invalidation problems after edits.

## PDF strategy: two real alternatives

### A. Parser-first (recommended default)

`PDF -> Cloudflare or Mistral OCR -> structured text model`

Advantages: explicit cost control, inspectable intermediate text, model portability, page-level retries, and cheaper cleanup models. It cleanly distinguishes extraction from semantic formatting.

Risks: layout-heavy material may lose relationships; the eight-forwarded-image limit affects some documents; two stages add orchestration.

### B. Native multimodal model

`PDF -> Gemini 3.1 Flash Lite (or stronger fallback) -> document schema`

Advantages: one call and native understanding of page layout, images, charts, and tables. Google's own Gemini documentation says its PDF vision can interpret full-page visual context, preserve layouts, and produce structured output, with limits up to 50 MB or 1,000 pages in Google's direct API. [Google Gemini document understanding](https://ai.google.dev/gemini-api/docs/document-processing)

Risks: provider-native limits and billing do not necessarily map exactly through OpenRouter; extraction and cleanup become harder to inspect independently; retries can repeat a large document; switching models may change behavior. Use this for difficult documents or as an evaluation comparator, not as an invisible universal default.

## PWA intake constraints

- Standard file input is the universal path. `accept="image/*"` narrows the picker; `capture="environment"` can request the rear camera on mobile, but MDN marks `capture` as limited availability and notes desktop usually shows a normal file picker. Present “Take photo” and “Choose image” as capabilities the browser can fulfill, not promises about exact native UI. [MDN capture attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/capture)
- An installed PWA can declare itself as an OS share target and receive text, URLs, or files using a manifest `share_target`; binary files require `POST` plus `multipart/form-data`. However, MDN labels the feature experimental and not Baseline, and installation is required. [MDN `share_target`](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/share_target)
- Current web.dev guidance says receiving shares is available on Android WebAPK and ChromeOS, while the general Web Share API for sending content has broader iOS/Android support. Therefore, do not market cross-platform “Share to L2” until tested against the app's actual supported device/browser matrix. [web.dev PWA OS integration](https://web.dev/learn/pwa/os-integration)

## Privacy and operational requirements

Book pages, screenshots, and personal documents can contain names, messages, account data, and faces. OpenRouter transmits inputs to the selected/routed model provider; provider retention and training policies differ. L2 should explicitly enforce provider policy rather than relying on default routing. [OpenRouter provider logging](https://openrouter.ai/docs/guides/privacy/provider-logging/)

Use per-request `provider: { zdr: true }` for imports if endpoint availability permits, disable prompt-content logging, and pin/allowlist tested providers where deterministic behavior matters. OpenRouter states that it does not retain prompts itself unless logging/use is opted into, while still retaining request metadata. [OpenRouter ZDR](https://openrouter.ai/docs/guides/features/zdr), [OpenRouter data collection](https://openrouter.ai/docs/guides/privacy/data-collection)

Also define deletion semantics before launch: deleting an import should remove the source file, intermediate extraction, canonical document, and derived TTS/cache where technically possible. Set quotas and timeouts independently for image count, PDF bytes/pages, pasted characters, and total user storage.

## Evaluation before implementation lock-in

Create a private, rights-safe gold set of roughly 60–100 examples across L2's intended languages:

- phone photos: blur, skew, shadows, two-page spreads, columns, handwriting exclusions;
- screenshots: browser chrome, captions, messaging bubbles, mixed UI/source language;
- pasted text: clean articles, copied navigation/ads, dialogue, Unicode edge cases;
- PDFs: born-digital, scanned, columns, footnotes, tables, and image-led pages.

Measure character/word error rate for extraction, block-order accuracy, preservation (no paraphrase), schema validity, latency, and cost per successful import. Blind-review the resulting reader, not just raw OCR. Compare at minimum Flash Lite, Qwen3-VL 8B, Mistral Small 3.2, and the selected premium fallback. The model router should remain an internal interface so the winner can change without changing the reader or persistence model.

## Product limits for an initial release

Start deliberately smaller than provider maxima: single/multiple images, pasted text, and modest PDFs; clear target-language expectation; one canonical reader result; visible original; delete and retry. Defer web-page URL scraping, EPUB, handwriting promises, rich textbook recreation, and reliable iOS share-target support. Those are separate knowledge domains and should not be smuggled into the first import contract.
