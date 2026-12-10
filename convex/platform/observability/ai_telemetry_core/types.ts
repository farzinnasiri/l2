export type AiContentPolicy = "full" | "metadata_only";

export type AiTraceContext = {
  actorId: string;
  feature: string;
  sessionId?: string;
  correlationId?: string;
  traceId?: string;
  contentPolicy?: AiContentPolicy;
  properties?: Record<string, string | number | boolean>;
};

export type AiUsage = {
  inputTokens?: number;
  outputTokens?: number;
  reasoningTokens?: number;
  cacheReadInputTokens?: number;
  cacheCreationInputTokens?: number;
  webSearchCount?: number;
  costUsd?: number;
};

export type AiGenerationRequest = {
  operation: string;
  provider: string;
  model: string;
  input: unknown;
  modelParameters?: Record<string, unknown>;
  tools?: unknown[];
  baseUrl?: string;
  properties?: Record<string, string | number | boolean>;
};

export type AiGenerationResult<T> = {
  value: T;
  output: unknown;
  model?: string;
  usage?: AiUsage;
  finishReason?: string;
  completionId?: string;
  providerMetadata?: Record<string, unknown>;
  httpStatus?: number;
};

export type AiGenerationError = {
  type: string;
  message: string;
  code?: string;
};

export type AiGenerationRecord = {
  generationId: string;
  traceId: string;
  actorId: string;
  feature: string;
  sessionId?: string;
  correlationId?: string;
  contentPolicy: AiContentPolicy;
  operation: string;
  provider: string;
  model: string;
  input?: unknown;
  output?: unknown;
  modelParameters?: Record<string, unknown>;
  tools?: unknown[];
  baseUrl?: string;
  properties?: Record<string, string | number | boolean>;
  usage?: AiUsage;
  finishReason?: string;
  completionId?: string;
  providerMetadata?: Record<string, unknown>;
  httpStatus?: number;
  startedAt: string;
  latencyMs: number;
  error?: AiGenerationError;
};

export interface AiTelemetryAdapter {
  captureGeneration(record: AiGenerationRecord): Promise<void>;
  flush?(): Promise<void>;
}

export type AiTrace = {
  traceId: string;
};
