const REDACTED = "[REDACTED]";
const BINARY_REDACTED = "[BINARY REDACTED]";
const CIRCULAR_REDACTED = "[CIRCULAR]";
const MAX_DEPTH = 12;
const MAX_ARRAY_ITEMS = 200;
const MAX_OBJECT_KEYS = 200;
const MAX_STRING_LENGTH = 100_000;
const MAX_RECORD_BYTES = 200_000;
const MAX_CONTENT_PREVIEW_LENGTH = 80_000;

const SECRET_KEYS = new Set([
  "authorization",
  "apikey",
  "accesstoken",
  "refreshtoken",
  "password",
  "cookie",
  "setcookie",
  "headers",
  "secret",
  "clientsecret",
  "privatekey",
  "sessiontoken",
]);

function normalizedKey(key: string) {
  return key.replace(/[^a-z0-9]/gi, "").toLowerCase();
}

function isSecretKey(key: string) {
  return SECRET_KEYS.has(normalizedKey(key));
}

function redactSignedUrl(value: string): string {
  if (!/^https?:\/\//i.test(value)) return value;

  try {
    const url = new URL(value);
    const sensitiveQuery = [...url.searchParams.keys()].some((key) =>
      /(?:signature|credential|token|api[_-]?key|x-amz-|x-goog-)/i.test(key),
    );
    return sensitiveQuery ? `${url.origin}${url.pathname}?[REDACTED]` : value;
  } catch {
    return value;
  }
}

function sanitizeString(value: string): string {
  if (/^data:[^;,]+(?:;[^;,]+)*;base64,/i.test(value)) return BINARY_REDACTED;
  if (value.length > 1_024 && /^[A-Za-z0-9+/_=-]+$/.test(value)) return BINARY_REDACTED;

  const safeValue = redactSignedUrl(value)
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/\b(?:sk|pk)-[A-Za-z0-9_-]{16,}\b/g, REDACTED)
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, REDACTED);
  if (safeValue.length <= MAX_STRING_LENGTH) return safeValue;
  return `${safeValue.slice(0, MAX_STRING_LENGTH)}[TRUNCATED]`;
}

function serializedBytes(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

function truncatedContent(value: unknown) {
  const serialized = JSON.stringify(value);
  return {
    truncated: true,
    preview: serialized.slice(0, MAX_CONTENT_PREVIEW_LENGTH),
  };
}

export function enforceAiTelemetryBudget<T extends {
  input?: unknown;
  output?: unknown;
  tools?: unknown;
  providerMetadata?: unknown;
}>(record: T): T {
  if (serializedBytes(record) <= MAX_RECORD_BYTES) return record;

  const bounded = { ...record };
  if (bounded.providerMetadata !== undefined) {
    bounded.providerMetadata = { truncated: true };
  }
  if (bounded.tools !== undefined && serializedBytes(bounded) > MAX_RECORD_BYTES) {
    bounded.tools = [{ truncated: true }];
  }
  if (bounded.input !== undefined && serializedBytes(bounded) > MAX_RECORD_BYTES) {
    bounded.input = truncatedContent(bounded.input);
  }
  if (bounded.output !== undefined && serializedBytes(bounded) > MAX_RECORD_BYTES) {
    bounded.output = truncatedContent(bounded.output);
  }
  return bounded;
}

export function sanitizeAiTelemetryValue(value: unknown): unknown {
  const visited = new WeakSet<object>();

  function walk(current: unknown, depth: number): unknown {
    if (current === null || current === undefined) return current;
    if (typeof current === "string") return sanitizeString(current);
    if (typeof current === "number" || typeof current === "boolean") return current;
    if (typeof current === "bigint") return current.toString();
    if (typeof current !== "object") return String(current);
    if (depth >= MAX_DEPTH) return "[MAX DEPTH]";
    if (current instanceof ArrayBuffer || ArrayBuffer.isView(current)) return BINARY_REDACTED;
    if (visited.has(current)) return CIRCULAR_REDACTED;

    visited.add(current);
    if (Array.isArray(current)) {
      return current.slice(0, MAX_ARRAY_ITEMS).map((item) => walk(item, depth + 1));
    }

    const entries = Object.entries(current).slice(0, MAX_OBJECT_KEYS);
    return Object.fromEntries(entries.map(([key, entryValue]) => [
      key,
      isSecretKey(key) ? REDACTED : walk(entryValue, depth + 1),
    ]));
  }

  return walk(value, 0);
}
