const EDGE_GAP = 16;

export const COMPANION_POSITION_KEY = "l2:companion-position";
export type CompanionPosition = { edge: "left" | "right" | "top"; offsetRatio: number };
export type L2CompanionAnchor = { edge: CompanionPosition["edge"]; left: number; top: number; size: number };

const defaultPosition: CompanionPosition = { edge: "right", offsetRatio: 0.28 };

export function parseCompanionPosition(stored: string | null, fallback = defaultPosition): CompanionPosition {
  try {
    const value = JSON.parse(stored ?? "null") as (Partial<CompanionPosition> & {
      side?: "left" | "right";
      topRatio?: number;
    }) | null;
    if ((value?.edge === "left" || value?.edge === "right" || value?.edge === "top")
      && typeof value.offsetRatio === "number" && Number.isFinite(value.offsetRatio)) {
      return { edge: value.edge, offsetRatio: Math.max(0, Math.min(1, value.offsetRatio)) };
    }
    if ((value?.side === "left" || value?.side === "right")
      && typeof value.topRatio === "number" && Number.isFinite(value.topRatio)) {
      return { edge: value.side, offsetRatio: Math.max(0, Math.min(1, value.topRatio)) };
    }
  } catch {
    // A blocked or malformed local preference should not hide the companion.
  }
  return fallback;
}

export function companionBounds(width: number, height: number, size: number, bottomClearance = 0, faceHeight = size) {
  return {
    gap: EDGE_GAP,
    maxLeft: Math.max(EDGE_GAP, width - size - EDGE_GAP),
    maxTop: Math.max(EDGE_GAP, height - faceHeight - Math.max(faceHeight, EDGE_GAP, bottomClearance)),
  };
}

export function placeCompanion(position: CompanionPosition, bounds: ReturnType<typeof companionBounds>, size: number): L2CompanionAnchor {
  "worklet";
  const { gap, maxLeft, maxTop } = bounds;
  return {
    edge: position.edge,
    left: position.edge === "left" ? gap : position.edge === "right" ? maxLeft : gap + (maxLeft - gap) * position.offsetRatio,
    top: position.edge === "top" ? gap : gap + (maxTop - gap) * position.offsetRatio,
    size,
  };
}

export function nearestCompanionEdge(left: number, top: number, maxLeft: number): CompanionPosition["edge"] {
  "worklet";
  const fromLeft = Math.abs(left - EDGE_GAP);
  const fromRight = Math.abs(maxLeft - left);
  const fromTop = Math.abs(top - EDGE_GAP);
  return fromTop < Math.min(fromLeft, fromRight) ? "top" : fromLeft <= fromRight ? "left" : "right";
}

export function settleCompanion(
  left: number, top: number, velocityX: number, velocityY: number, bounds: ReturnType<typeof companionBounds>,
): CompanionPosition {
  "worklet";
  const { gap, maxLeft, maxTop } = bounds;
  const projectedLeft = Math.max(gap, Math.min(maxLeft, left + velocityX * 0.12));
  const projectedTop = Math.max(gap, Math.min(maxTop, top + velocityY * 0.08));
  const edge = nearestCompanionEdge(projectedLeft, projectedTop, maxLeft);
  const offsetRatio = edge === "top"
    ? (projectedLeft - gap) / (maxLeft - gap || 1)
    : (projectedTop - gap) / (maxTop - gap || 1);
  return { edge, offsetRatio };
}
