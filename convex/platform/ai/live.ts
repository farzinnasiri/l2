const LIVE_SESSIONS_URL = "https://api.openai.com/v1/live/sessions";

type JsonRecord = Record<string, unknown>;

function record(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

function number(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function string(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

export class LiveSessionCreationError extends Error {
  constructor(
    message: string,
    readonly ambiguous: boolean,
    readonly status?: number,
  ) {
    super(message);
  }
}

export type CreatedLiveSession = {
  providerSessionId: string;
  answerSdp: string;
  expiresAt?: number;
};

export type LiveSessionConfiguration = {
  model: string;
  voice: string;
  instructions: string;
  delegation: {
    model: string;
    reasoningEffort: string;
    instructions: string;
    maxOutputTokens: number;
    serviceTier: string;
  };
};

export type LiveTranscriptFragment = {
  speaker: "learner" | "l2";
  eventId: string;
  delta: string;
  startMs: number;
  endMs: number;
  receiverSequence: number;
};

export async function createLiveSession(input: {
  apiKey: string;
  sdp: string;
  configuration: LiveSessionConfiguration;
  signal: AbortSignal;
}): Promise<CreatedLiveSession> {
  const { configuration } = input;
  const response = await fetch(LIVE_SESSIONS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      session: {
        model: configuration.model,
        instructions: configuration.instructions,
        audio: { output: { voice: configuration.voice } },
        store: false,
        client: {
          data_channel: {
            allowed_client_events: [
              "session.input_audio.mute",
              "session.input_audio.unmute",
              "session.close",
            ],
            allowed_server_events: [
              { type: "session.started" },
              { type: "session.input_transcript.delta" },
              { type: "session.output_transcript.delta" },
              { type: "session.input_audio.muted" },
              { type: "session.input_audio.unmuted" },
              { type: "session.usage.updated" },
              { type: "session.closed" },
              { type: "error" },
              { type: "info" },
            ],
          },
        },
        delegation: {
          type: "responses",
          responses: {
            parallel_tool_calls: false,
            model: configuration.delegation.model,
            reasoning: { effort: configuration.delegation.reasoningEffort },
            tools: [],
            instructions: configuration.delegation.instructions,
            max_output_tokens: configuration.delegation.maxOutputTokens,
            service_tier: configuration.delegation.serviceTier,
          },
        },
      },
      transport: { type: "webrtc", sdp: input.sdp },
    }),
    signal: input.signal,
  }).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Live session creation failed";
    throw new LiveSessionCreationError(message, true);
  });
  if (!response.ok) {
    throw new LiveSessionCreationError(
      `Live session creation failed with HTTP ${response.status}`,
      false,
      response.status,
    );
  }
  const body: unknown = await response.json();
  const root = record(body);
  const session = record(root?.session);
  const transport = record(root?.transport);
  const providerSessionId = string(session?.id);
  const answerSdp = string(transport?.sdp);
  if (!providerSessionId || !answerSdp) {
    throw new LiveSessionCreationError("Live session response was missing its ID or SDP answer", true);
  }
  return {
    providerSessionId,
    answerSdp,
    expiresAt: number(session?.expires_at),
  };
}

export function parseLiveTranscriptEvent(
  value: unknown,
  receiverSequence: number,
): LiveTranscriptFragment | null {
  const event = record(value);
  const type = string(event?.type);
  if (type !== "session.input_transcript.delta" && type !== "session.output_transcript.delta") return null;
  const eventId = string(event?.event_id);
  const delta = string(event?.delta);
  const startMs = number(event?.start_ms);
  const endMs = number(event?.end_ms);
  if (!eventId || delta === undefined || startMs === undefined || endMs === undefined) return null;
  return {
    speaker: type === "session.input_transcript.delta" ? "learner" : "l2",
    eventId,
    delta,
    startMs,
    endMs,
    receiverSequence,
  };
}

export function liveUsageSeconds(value: unknown) {
  const event = record(value);
  const directUsage = record(event?.usage);
  const sessionUsage = record(record(event?.session)?.usage);
  return number(directUsage?.seconds) ?? number(sessionUsage?.seconds);
}

export function parseBackendUsage(value: unknown) {
  const envelope = record(value);
  if (envelope?.type !== "response.event") return null;
  const event = record(envelope.event);
  const type = string(event?.type);
  if (type !== "response.completed" && type !== "response.incomplete" && type !== "response.failed") return null;
  const response = record(event?.response);
  const responseId = string(response?.id);
  const usage = record(response?.usage);
  if (!responseId || !usage) return null;
  const inputDetails = record(usage.input_tokens_details);
  const outputDetails = record(usage.output_tokens_details);
  const inputTokens = Math.max(0, number(usage.input_tokens) ?? 0);
  const cachedInputTokens = Math.min(
    inputTokens,
    Math.max(0, number(inputDetails?.cached_tokens) ?? 0),
  );
  const outputTokens = Math.max(0, number(usage.output_tokens) ?? 0);
  const model = string(response?.model) ?? "gpt-6.1-terra";
  const pricing = delegatedUsagePricing(model);
  return {
    responseId,
    model,
    serviceTier: string(response?.service_tier),
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens: Math.max(0, number(outputDetails?.reasoning_tokens) ?? 0),
    outcome: type.replace("response.", ""),
    estimatedCostUsd: (
      Math.max(0, inputTokens - cachedInputTokens) * pricing.input
      + cachedInputTokens * pricing.cachedInput
      + outputTokens * pricing.output
    ) / 1_000_000,
    pricingVersion: pricing.pricingVersion,
  };
}

function delegatedUsagePricing(model: string) {
  if (model === "gpt-6.1-terra" || model.startsWith("gpt-6.1-terra-")) {
    return { input: 1, cachedInput: 0.05, output: 5, pricingVersion: "2026-10-26-terra61-standard" };
  }
  if (model === "gpt-6-luna") {
    return { input: 0.1, cachedInput: 0.01, output: 0.5, pricingVersion: "2026-09-23-luna6-standard" };
  }
  return { input: 0.2, cachedInput: 0.02, output: 1.2, pricingVersion: "2026-09-13-standard" };
}

export function liveEventType(value: unknown) {
  return string(record(value)?.type);
}

export function liveClientEventId(value: unknown) {
  const event = record(value);
  return string(event?.client_event_id) ?? string(record(event?.error)?.client_event_id);
}

export function liveErrorCode(value: unknown) {
  const event = record(value);
  if (event?.type !== "error") return undefined;
  const error = record(event.error);
  return string(error?.code) ?? string(error?.type) ?? "live_instruction_rejected";
}
