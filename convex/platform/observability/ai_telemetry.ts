"use node";

import { captureAiGeneration } from "@posthog/ai";
import { PostHog } from "posthog-node";
import {
  withAiTrace,
  type AiTelemetryAdapter,
  type AiTrace,
  type AiTraceContext,
} from "../../../src/platform/observability/ai-telemetry";
import { createPostHogAiTelemetryAdapter } from "../../../src/platform/observability/ai-telemetry/adapters/posthog";

const noopAdapter: AiTelemetryAdapter = {
  async captureGeneration() {},
};

let configuredAdapter: AiTelemetryAdapter | undefined;

function telemetryAdapter(): AiTelemetryAdapter {
  if (configuredAdapter) return configuredAdapter;
  const projectToken = process.env.POSTHOG_PROJECT_TOKEN;
  const host = process.env.POSTHOG_HOST;
  if (!projectToken || !host) return noopAdapter;

  const client = new PostHog(projectToken, {
    host,
    flushAt: 100,
    flushInterval: 0,
  });
  configuredAdapter = createPostHogAiTelemetryAdapter(
    async (options) => await captureAiGeneration(client, options),
    async () => await client.flush(),
  );
  return configuredAdapter;
}

export async function withL2AiTrace<T>(
  context: AiTraceContext,
  work: (trace: AiTrace) => Promise<T>,
): Promise<T> {
  return await withAiTrace(context, telemetryAdapter(), work);
}
