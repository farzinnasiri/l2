# PostHog AI Observability for L2

_Researched 2026-07-13 against official PostHog documentation and PostHog-owned SDK source. Pricing, package versions, and recommended integrations are current snapshots._

## Conclusion

PostHog can store the actual requests and responses sent through L2's LLM calls, not just product events around them. One provider request is a `$ai_generation`; related generations and non-model work are grouped into a trace, and multiple traces can be grouped into an AI session. PostHog records model/provider, input and output, tokens, latency, cost, HTTP status, errors, tools, and provider metadata. [AI Observability basics](https://posthog.com/docs/ai-observability/basics), [generation properties](https://posthog.com/docs/ai-observability/generations)

For L2, use a small provider-neutral `AiTelemetry` boundary around the centralized model helpers and implement PostHog behind it. The first pass should manually call PostHog's canonical `captureAiGeneration` primitive rather than initialize application-wide Node OpenTelemetry instrumentation:

- L2 uses both LangChain/OpenAI and LangChain/OpenRouter, plus direct OpenAI calls.
- Most calls already converge through `src/lib/ai-service.ts`; the remaining call families have small, identifiable runtimes.
- Manual capture makes request/response storage, redaction, correlation, error handling, and serverless delivery explicit.
- It preserves the existing goal that PostHog remain replaceable. Product code should not construct `$ai_*` event properties directly.
- It avoids making Convex depend on process-global Node instrumentation. PostHog's official Convex recipe is compatible with Convex actions, but its documented automatic example uses the Vercel AI SDK rather than L2's current LangChain clients. [Convex installation](https://posthog.com/docs/ai-observability/installation/convex)

PostHog's current automatic path is still viable: `@posthog/ai/otel` exports `gen_ai.*` OpenTelemetry spans and PostHog converts them into `$ai_generation` events. The official LangChain installation uses `@traceloop/instrumentation-langchain`; the OpenRouter installation instruments the OpenAI SDK configured with OpenRouter's base URL. These are useful alternatives if L2 later standardizes on one supported SDK/runtime. [LangChain installation](https://posthog.com/docs/ai-observability/installation/langchain), [OpenRouter installation](https://posthog.com/docs/ai-observability/installation/openrouter)

## PostHog's event model

| Concept | PostHog representation | Recommended L2 boundary |
|---|---|---|
| AI session | `$ai_session_id` property | One durable chat thread, roleplay session, guided-learning session, or generation job |
| Trace | `$ai_trace_id`; optional explicit `$ai_trace` event | One user-visible turn or one multi-call generation workflow |
| LLM request | `$ai_generation` | Exactly one provider request and its response or error |
| Non-LLM operation | `$ai_span` | Only meaningful AI workflow work such as retrieval or validation; ordinary application logs remain wide events |
| Embedding request | `$ai_embedding` | One embedding-provider request, if L2 adds embeddings |

`$ai_trace_id` is required for AI events. `$ai_session_id` is optional. Sending a generation/span/embedding with a trace ID is sufficient: PostHog creates a pseudo-trace and aggregates child latency, token, and cost metrics, so L2 does not need an explicit `$ai_trace` event unless it needs trace-level input/output or metadata. [Traces](https://posthog.com/docs/ai-observability/traces)

Spans are nested operations with `$ai_span_id` and `$ai_parent_id`. They are appropriate for RAG retrieval, tool execution, or other AI workflow stages, but should not duplicate the existing `client_wide_event` / `server_wide_event` stream. [Spans](https://posthog.com/docs/ai-observability/spans)

### Generation fields worth preserving

At minimum each generation should carry:

- identity and correlation: `distinctId`, `$ai_trace_id`, `$ai_session_id`, and L2's existing request/correlation ID;
- operation: a stable L2 feature/operation name such as `chat.general_turn`, `guided_learning.turn`, `reading_import.extract`, or `term.translate`;
- provider details: `$ai_provider`, `$ai_model`, `$ai_model_parameters`, `$ai_base_url`, `$ai_completion_id`, and provider request metadata when available;
- content: `$ai_input`, `$ai_output_choices`, and `$ai_tools` when enabled;
- performance: `$ai_latency`, `$ai_time_to_first_token` for streaming, and `$ai_http_status`;
- usage: input, output, cache, and reasoning token counts; PostHog can calculate cost from model/provider pricing, with custom cost overrides available;
- failure: `$ai_is_error`, `$ai_error`, HTTP status, and stop reason.

The official `@posthog/ai` `captureAiGeneration` helper normalizes this shape, generates a trace ID if omitted, captures errors, and supports `captureImmediate` for serverless delivery. It is the canonical primitive used internally by PostHog's provider wrappers. [PostHog SDK source: `captureAiGeneration`](https://github.com/PostHog/posthog-js/blob/e1d108e24aef78d9a1cec7c5a8d80d2e718f1e5d/packages/ai/src/captureAiGeneration.ts)

## Supported JavaScript/TypeScript paths

PostHog documents Node integrations for OpenAI, OpenAI Agents, Anthropic, Google, Vercel AI SDK, LangChain, OpenRouter, LangGraph, Convex, OpenTelemetry, and manual capture, among others. [Installation index](https://posthog.com/docs/ai-observability/installation)

The relevant options for L2 are:

1. **Manual canonical capture — recommended for the current codebase.** Initialize `posthog-node` in Convex/server code, run the existing client call, and pass the normalized result or error to `captureAiGeneration`. This works with arbitrary providers and keeps PostHog in an adapter. Use `captureImmediate: true` or an explicitly awaited flush strategy in short-lived/serverless execution. [Manual capture](https://posthog.com/docs/ai-observability/installation/manual-capture), [canonical capture source](https://github.com/PostHog/posthog-js/blob/e1d108e24aef78d9a1cec7c5a8d80d2e718f1e5d/packages/ai/src/captureAiGeneration.ts)
2. **LangChain OpenTelemetry.** Configure `PostHogSpanProcessor` plus `LangChainInstrumentation`; nested LangChain components become a trace hierarchy and model calls become generations. This is the current documented automatic LangChain path. [LangChain installation](https://posthog.com/docs/ai-observability/installation/langchain)
3. **PostHog LangChain callback.** `@posthog/ai/langchain` still contains a `LangChainCallbackHandler` supporting `distinctId`, `traceId`, custom properties, groups, privacy mode, and nested runs. It is a narrower integration than process-global instrumentation, but current docs foreground OpenTelemetry, so treat this API as more change-prone. [Callback source](https://github.com/PostHog/posthog-js/blob/e1d108e24aef78d9a1cec7c5a8d80d2e718f1e5d/packages/ai/src/langchain/callbacks.ts)
4. **Official Convex OpenTelemetry exporter.** PostHog documents a module-scoped `BasicTracerProvider`, `SimpleSpanProcessor`, and `PostHogTraceExporter` inside a Convex action. The exporter sends only AI-related spans to PostHog's `/i/v0/ai/otel` endpoint. The example enables Vercel AI SDK telemetry per call and supplies `posthog_distinct_id`. [Convex installation](https://posthog.com/docs/ai-observability/installation/convex), [exporter source](https://github.com/PostHog/posthog-js/blob/e1d108e24aef78d9a1cec7c5a8d80d2e718f1e5d/packages/ai/src/otel/exporter.ts)

The current `@posthog/ai` package is Node-oriented and, at the reviewed commit, declares Node `^20.20.0 || >=22.22.0`. The official Convex recipe is stronger evidence for Convex compatibility than the package engine declaration alone, but any chosen path must still be verified in L2's deployed Convex runtime. [Package manifest](https://github.com/PostHog/posthog-js/blob/e1d108e24aef78d9a1cec7c5a8d80d2e718f1e5d/packages/ai/package.json)

## Required configuration

The browser's `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` and `NEXT_PUBLIC_POSTHOG_HOST` do not configure Convex actions. The official Convex instructions set separate deployment environment variables:

```bash
pnpm exec convex env set POSTHOG_PROJECT_TOKEN "<ph_project_token>"
pnpm exec convex env set POSTHOG_HOST "https://eu.i.posthog.com"
```

Only the PostHog **project token** is needed for event ingestion; no personal API key should be placed in application code. L2's development project is in PostHog EU, so the ingestion host must remain the EU host. [Convex installation](https://posthog.com/docs/ai-observability/installation/convex)

Keep configuration inside the AI telemetry adapter. When missing, telemetry should be a no-op and must never fail the underlying LLM request.

## Privacy and content storage

The user's requested behavior requires content capture to remain enabled: `$ai_input` and `$ai_output_choices` hold the requests and responses. PostHog's wrappers preserve message roles and complete conversation context. [AI Observability basics](https://posthog.com/docs/ai-observability/basics)

PostHog provides global `privacyMode: true` and per-request `posthogPrivacyMode: true`; privacy mode excludes `$ai_input` and `$ai_output_choices`. It is therefore an all-or-nothing content switch, not a general PII or secret-redaction policy. [Privacy mode](https://posthog.com/docs/ai-observability/privacy-mode)

The SDK automatically redacts large binary/base64 media from captured AI values, but its source does not claim general PII or secret scrubbing. L2 should apply its own redaction/allowlist before the PostHog adapter receives values. [Binary redactor source](https://github.com/PostHog/posthog-js/blob/e1d108e24aef78d9a1cec7c5a8d80d2e718f1e5d/packages/ai/src/sanitization/binary_content_redactor.ts), [OpenTelemetry redaction source](https://github.com/PostHog/posthog-js/blob/e1d108e24aef78d9a1cec7c5a8d80d2e718f1e5d/packages/ai/src/otel/redact.ts)

Recommended development policy:

- capture full text only in the separate Development project first;
- capture authenticated PostHog identity, but avoid copying email/name into generation properties;
- never capture provider API keys, authorization headers, uploaded binary/base64 bodies, Clerk tokens, or signed URLs;
- define an operation-level content policy so especially sensitive flows can enable privacy mode or redact specific fields without disabling token/cost/error telemetry;
- keep trace content out of the ordinary wide-event sink so its privacy allowlist remains strict.

## Retention and pricing

PostHog stores two forms of an AI event:

- the full copy in `posthog.ai_events`, including input/output/state/tools, for **30 days**;
- a trimmed ordinary event without those large properties, retained under normal Product Analytics retention.

After 30 days, traces and historical model/provider/token/cost/latency metadata remain queryable, but prompt and completion content disappears. Keeping raw interactions longer requires a batch export to L2-controlled storage. [AI data retention](https://posthog.com/docs/ai-observability/data-retention)

As of 2026-07-13, PostHog lists the first **100,000 AI Observability events per month free**, then **$0.00006 per event**. A generation, span, embedding, or explicit trace is an event, so avoid emitting an explicit trace when a pseudo-trace is sufficient and do not model ordinary application work as AI spans. [PostHog pricing](https://posthog.com/pricing.md)

## Recommended L2 implementation shape

Do not instrument every feature directly. Add one server-side interface with a PostHog adapter:

```ts
type AiGenerationObservation = {
  operation: string;
  distinctId?: string;
  sessionId?: string;
  traceId: string;
  provider: string;
  model: string;
  input: unknown;
  output?: unknown;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    reasoningTokens?: number;
    cacheReadInputTokens?: number;
  };
  latencySeconds: number;
  httpStatus?: number;
  error?: unknown;
};
```

The actual interface should be finalized during implementation, but its contract should speak L2/LLM concepts—not PostHog property names. The PostHog adapter maps it to `captureAiGeneration`; a no-op adapter keeps local/test behavior simple. Correlation should flow from product wide event -> AI trace -> each generation so a failed user interaction can be followed across both systems.

Initial touch points are the centralized LangChain calls in `src/lib/ai-service.ts`, then the OpenRouter runtimes in `src/lib/coach/general-chat-runtime.ts`, `src/lib/guided-learning/runtime.ts`, and `src/lib/reading-import.ts`. Direct speech/transcription calls should be a separate scope decision: PostHog's wrapper supports some OpenAI audio endpoints, but they are not ordinary text LLM generations and should not be mixed into the first pass merely because they use the same provider SDK.

## Verification plan for implementation

1. Set Convex development environment variables; leave production unset.
2. Add a single synthetic development generation with known non-sensitive input/output.
3. Confirm it appears under AI Observability -> Generations and its pseudo-trace appears under Traces.
4. Confirm `distinctId`, operation, session ID, trace ID, model/provider, content, latency, tokens, cost, and error state.
5. Trigger one controlled provider error and verify telemetry failure never changes the product response.
6. Confirm no generation is double-counted by both manual capture and automatic/callback instrumentation.
7. Query both `posthog.ai_events` and ordinary `events` to confirm content and long-lived metadata land in the documented stores.

