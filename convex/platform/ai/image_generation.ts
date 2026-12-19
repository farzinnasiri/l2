import { aiImageModelRoute, type AiImageWorkload } from "./models";
import { observeGeneration, type AiUsage } from "../observability/ai_telemetry_core";
import { openRouterCostUsd } from "./openrouter_cost";

const OPENROUTER_IMAGES_URL = "https://openrouter.ai/api/v1/images";

type OpenRouterImageResponse = {
  created?: number;
  data?: Array<{
    b64_json?: string;
    media_type?: string;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    cost?: number;
  };
  error?: {
    message?: string;
    code?: string | number;
  };
};

export type GeneratedImage = {
  base64: string;
  mediaType: string;
  model: string;
};

class OpenRouterImageError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "OpenRouterImageError";
    this.status = status;
    this.code = code;
  }
}

function openRouterApiKey() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is missing from the Convex environment.");
  return key;
}

function usage(result: OpenRouterImageResponse): AiUsage | undefined {
  if (!result.usage) return undefined;
  return {
    inputTokens: result.usage.prompt_tokens,
    outputTokens: result.usage.completion_tokens,
    costUsd: openRouterCostUsd(result.usage),
  };
}

export function parseOpenRouterImageResponse(
  result: OpenRouterImageResponse,
  status: number,
  model: string,
): GeneratedImage {
  const image = result.data?.[0];
  if (!image?.b64_json) {
    throw new OpenRouterImageError("OpenRouter returned no generated image.", status);
  }
  return {
    base64: image.b64_json,
    mediaType: image.media_type ?? "image/png",
    model,
  };
}

const OPERATION: Record<AiImageWorkload, string> = {
  sceneDescriptionImage: "scene_description_image_generate",
  zoneImage: "zone_image_generate",
};

export async function generateImage(
  workload: AiImageWorkload,
  prompt: string,
  accessPlanKey?: string,
): Promise<GeneratedImage> {
  const route = aiImageModelRoute(workload, accessPlanKey);
  if (route.provider !== "openrouter") {
    throw new Error("Image generation must use an OpenRouter model route.");
  }

  const parameters = {
    resolution: "1K",
    aspect_ratio: "4:3",
    n: 1,
  } as const;

  return await observeGeneration({
    operation: OPERATION[workload],
    provider: route.provider,
    model: route.model,
    input: { prompt },
    modelParameters: parameters,
    baseUrl: OPENROUTER_IMAGES_URL,
  }, async () => {
    const response = await fetch(OPENROUTER_IMAGES_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openRouterApiKey()}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://myl2.app",
        "X-Title": "L2",
      },
      body: JSON.stringify({
        model: route.model,
        prompt,
        ...parameters,
      }),
    });
    const result = await response.json() as OpenRouterImageResponse;
    if (!response.ok) {
      throw new OpenRouterImageError(
        result.error?.message ?? `OpenRouter image generation failed with status ${response.status}`,
        response.status,
        result.error?.code === undefined ? undefined : String(result.error.code),
      );
    }
    const value = parseOpenRouterImageResponse(result, response.status, route.model);
    return {
      value,
      output: {
        imageCount: result.data?.length ?? 0,
        mediaType: value.mediaType,
      },
      model: route.model,
      usage: usage(result),
      providerMetadata: {
        created: result.created,
        cost: result.usage?.cost,
      },
      httpStatus: response.status,
    };
  });
}
