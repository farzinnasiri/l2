import { AsyncLocalStorage } from "node:async_hooks";
import { enforceAiTelemetryBudget, sanitizeAiTelemetryValue } from "./sanitization";
import type {
  AiGenerationError,
  AiGenerationRecord,
  AiGenerationRequest,
  AiGenerationResult,
  AiTelemetryAdapter,
  AiTrace,
  AiTraceContext,
} from "./types";

type ActiveTrace = {
  context: AiTraceContext;
  adapter: AiTelemetryAdapter;
  traceId: string;
};

const activeTrace = new AsyncLocalStorage<ActiveTrace>();

function generationError(error: unknown): AiGenerationError {
  if (error instanceof Error) {
    const code = "code" in error && typeof error.code === "string" ? error.code : undefined;
    return {
      type: error.name || "Error",
      message: String(sanitizeAiTelemetryValue(error.message)),
      ...(code ? { code } : {}),
    };
  }
  return {
    type: "UnknownError",
    message: String(sanitizeAiTelemetryValue(error)),
  };
}

async function deliver(adapter: AiTelemetryAdapter, record: AiGenerationRecord) {
  try {
    await adapter.captureGeneration(enforceAiTelemetryBudget(record));
  } catch (error) {
    console.warn("AI telemetry delivery failed", {
      operation: record.operation,
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
  }
}

async function flush(adapter: AiTelemetryAdapter) {
  if (!adapter.flush) return;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      adapter.flush(),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error("AI telemetry flush timed out")), 1_000);
      }),
    ]);
  } catch (error) {
    console.warn("AI telemetry flush failed", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown };
  };
  const status = candidate.status ?? candidate.statusCode ?? candidate.response?.status;
  return typeof status === "number" ? status : undefined;
}

function errorMetadata(error: unknown): Record<string, unknown> | undefined {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    request_id?: unknown;
    requestId?: unknown;
    type?: unknown;
  };
  const requestId = candidate.request_id ?? candidate.requestId;
  const metadata = {
    ...(typeof requestId === "string" ? { request_id: requestId } : {}),
    ...(typeof candidate.type === "string" ? { error_type: candidate.type } : {}),
  };
  return Object.keys(metadata).length ? metadata : undefined;
}

function baseRecord(
  trace: ActiveTrace,
  request: AiGenerationRequest,
  generationId: string,
  startedAt: string,
  latencyMs: number,
): AiGenerationRecord {
  const contentPolicy = trace.context.contentPolicy ?? "full";
  return {
    generationId,
    traceId: trace.traceId,
    actorId: trace.context.actorId,
    feature: trace.context.feature,
    sessionId: trace.context.sessionId,
    correlationId: trace.context.correlationId,
    contentPolicy,
    operation: request.operation,
    provider: request.provider,
    model: request.model,
    input: contentPolicy === "full" ? sanitizeAiTelemetryValue(request.input) : undefined,
    modelParameters: sanitizeAiTelemetryValue(request.modelParameters) as Record<string, unknown> | undefined,
    tools: contentPolicy === "full"
      ? sanitizeAiTelemetryValue(request.tools) as unknown[] | undefined
      : undefined,
    baseUrl: request.baseUrl,
    properties: {
      ...trace.context.properties,
      ...request.properties,
    },
    startedAt,
    latencyMs,
  };
}

export async function withAiTrace<T>(
  context: AiTraceContext,
  adapter: AiTelemetryAdapter,
  work: (trace: AiTrace) => Promise<T>,
): Promise<T> {
  const traceId = context.traceId ?? crypto.randomUUID();
  try {
    return await activeTrace.run(
      { context, adapter, traceId },
      async () => await work({ traceId }),
    );
  } finally {
    await flush(adapter);
  }
}

export async function observeGeneration<T>(
  request: AiGenerationRequest,
  execute: () => Promise<AiGenerationResult<T>>,
): Promise<T> {
  const trace = activeTrace.getStore();
  if (!trace) return (await execute()).value;

  const startedAt = new Date().toISOString();
  const startedMs = performance.now();
  const generationId = crypto.randomUUID();

  try {
    const result = await execute();
    const record = baseRecord(
      trace,
      request,
      generationId,
      startedAt,
      Math.max(0, performance.now() - startedMs),
    );
    record.output = record.contentPolicy === "full"
      ? sanitizeAiTelemetryValue(result.output)
      : undefined;
    record.model = result.model ?? record.model;
    record.usage = result.usage;
    record.finishReason = result.finishReason;
    record.completionId = result.completionId;
    record.providerMetadata = sanitizeAiTelemetryValue(result.providerMetadata) as Record<string, unknown> | undefined;
    record.httpStatus = result.httpStatus;
    await deliver(trace.adapter, record);
    return result.value;
  } catch (error) {
    const record = baseRecord(
      trace,
      request,
      generationId,
      startedAt,
      Math.max(0, performance.now() - startedMs),
    );
    record.error = generationError(error);
    record.httpStatus = errorStatus(error);
    record.providerMetadata = sanitizeAiTelemetryValue(errorMetadata(error)) as Record<string, unknown> | undefined;
    await deliver(trace.adapter, record);
    throw error;
  }
}

export type {
  AiContentPolicy,
  AiGenerationError,
  AiGenerationRecord,
  AiGenerationRequest,
  AiGenerationResult,
  AiTelemetryAdapter,
  AiTrace,
  AiTraceContext,
  AiUsage,
} from "./types";
