/** The price in USD that OpenRouter puts in a response's usage, when it is a usable number. */
export function openRouterCostUsd(usage: unknown) {
  if (!usage || typeof usage !== "object") return undefined;
  const cost = (usage as { cost?: unknown }).cost;
  return typeof cost === "number" && Number.isFinite(cost) && cost >= 0 ? cost : undefined;
}
