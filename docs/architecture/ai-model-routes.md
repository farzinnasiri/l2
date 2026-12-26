# AI model routes

`convex/domains/access/ai_model_policy.ts` maps each AI workload to a model
route. This page says why each route is the way it is. Code comments are not
used in this repository, so this page holds the reasons.

## Why each model

- **Gemini 4 Neon (low reasoning)** is the main model for conversation and
  teaching: strong tool calling, it stays in character, and it gives careful
  language coaching. Reviewers use it at medium reasoning.
- **Gemini Helium (low reasoning, lowest-latency host)** runs the main Chat,
  Practice Call replies and the reading and roleplay generators, and is the
  fallback for every other text route. It replaced Gemini 4 Hydrogen, its
  predecessor at the same price, in December 2026: on two quick calls it
  answered in 1.1–1.6 s against Hydrogen's 3.8 s, because it spends fewer
  hidden reasoning tokens. Published comparisons are mixed: Google reports it
  ahead overall, and one small third-party test had Hydrogen slightly ahead at
  low reasoning. The main Chat falls back to Neon.
- **DeepSeek V4.1 Flash 1214**, the December 2026 checkpoint, stays on simple
  utility and background work (scene planning, phrase packs,
  speaking delegation).
- **Translation** uses DeepSeek Flash with reasoning off. Measured on
  18 November 2026: reasoning on cost 60–200 hidden tokens and about 2 s;
  off, a chat bubble translates in about 0.3 s on the lowest-latency host.
- **Live practice turns** (Learn with L2, Roleplay, help and hints) use DeepSeek
  Flash at low reasoning on the highest-throughput host. Measured on
  26 December 2026 with real prompts: a lesson opening took 1.5–2.4 s, against
  14–19 s before, and a roleplay turn 0.7–0.8 s. A whole reading in one pass on
  Helium took 8.6–8.9 s, against 55–114 s for the former five stages.
- **In the Zone** uses DeepSeek Flash with reasoning off on the
  highest-throughput host, because the learner is looking at the screen while
  it runs. Measured on 17 December 2026 over 15 calls each, the earlier Flash's
  median was 0.6 s (0.8 s at the 90th percentile), Gemini 4 Hydrogen 2.6 s and
  Gemini 4 Neon 6.8 s; the 1214 checkpoint answers in the same half second.
  Each exchange is written after the learner answers, so L2 can follow up on
  what they actually said; the time it takes shows as L2 typing. Its photos
  are drawn once per premise with Gemini 3.1 Flash Lite Image, ahead of time,
  and Gemini 4 Neon checks each one before any learner sees it.
- **Reading import** uses Gemini 3.1 Flash Lite because PDF import depends on
  OpenRouter's file-parser plugin.
- Every Access Plan uses the `standard` policy today. Giving a plan its own
  policy is one entry in `AI_MODEL_POLICY_BY_ACCESS_PLAN`.

## Provider quirks the code works around

Each one has a named function or constant in `convex/platform/ai/service.ts`.

- `isGemini4Generation`: Gemini 4 and Helium reject a turn with no reasoning, so a
  no-reasoning request is sent at low effort.
- `OPENROUTER_MIN_TOKENS_INCLUDING_HIDDEN_REASONING`: OpenRouter counts hidden
  reasoning inside `max_tokens`. A small visible budget (240–500) would cut
  the JSON short or leave no visible text.
- `langChainMayDropReasoningEffort`: LangChain may not recognise a newly
  released GPT-6 variant and drops its reasoning setting, so it is also sent
  as a raw model argument. `general_conversation.test.ts` runs the real adapter
  to catch this.
- `geminiDecodingSchema`: the provider decodes against a structural schema only.
  Application validation still enforces every constraint.
- `withAiTimeout`: OpenRouter's adapter takes an abort signal per call, not a
  constructor timeout. The call races the signal too, so a stalled response
  body cannot hold the action open.
- Structured output sends the native `json_schema` format directly because the
  installed adapter rejects `jsonSchema` for models missing from its catalogue.
- In a tool exchange, a model can put `respond` before a consequential tool in
  the same step (seen with Gemini), or return the JSON as plain content. Tools
  run first, in order, and plain JSON content is accepted.
  `convex/domains/coaching/harness.test.ts` reproduces the first case.
- News search pins OpenRouter's web plugin (Exa) instead of letting the model
  decide whether to search, because news evidence must carry source URLs.
- OpenAI's Responses API needs a JSON object at the root of a tool schema, so
  `general_conversation.ts` wraps each tool's input under `request` on the wire
  and hands executors the original input.
- Reasoning routes share the token budget with visible output. The roleplay
  situation reading and General Conversation ask for 2,048 tokens even though
  the reply is short; 500 can end before any answer appears.
- Speaking: Terra costs about ten times Luna per token.
  `SPEAKING_DELEGATED_SPEND_LIMIT_USD` in `convex/domains/speaking/model.ts`
  keeps the same amount of language help before a live call closes.
