"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { animate, motion, type PanInfo, useMotionValue, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";


const EDGE_GAP = 16;
const DEFAULT_TOP_RATIO = 0.28;
const POSITION_KEY = "l2:companion-position";
/** Movement below this reads as a tap that happened to wobble, not a drag. */
const TAP_MOVEMENT_TOLERANCE = 4;

type StoredPosition = {
  edge: "left" | "right" | "top";
  offsetRatio: number;
};

function nearestEdge(left: number, top: number, maxLeft: number): StoredPosition["edge"] {
  const distances: Array<[StoredPosition["edge"], number]> = [
    ["left", Math.abs(left - EDGE_GAP)],
    ["right", Math.abs(maxLeft - left)],
    ["top", Math.abs(top - EDGE_GAP)],
  ];
  return distances.reduce((nearest, candidate) => candidate[1] < nearest[1] ? candidate : nearest)[0];
}

function maxSideTop(companionHeight: number): number {
  // Keep side-docked positions visibly owned by a side edge instead of allowing
  // the lower corners to read as an unsupported bottom-edge attachment.
  const bottomExclusion = Math.max(EDGE_GAP, companionHeight);
  return Math.max(EDGE_GAP, window.innerHeight - companionHeight - bottomExclusion);
}

export type L2CompanionAnchor = {
  edge: StoredPosition["edge"];
  left: number;
  top: number;
  size: number;
};

export function companionEdgePlacement(width: number, height: number, preference = readStoredPosition()) {
  const availableWidth = Math.max(0, window.innerWidth - width - EDGE_GAP * 2);
  const availableSideHeight = Math.max(0, maxSideTop(height) - EDGE_GAP);
  const left = preference.edge === "top"
    ? EDGE_GAP + availableWidth * preference.offsetRatio
    : preference.edge === "left"
      ? EDGE_GAP
      : EDGE_GAP + availableWidth;
  const top = preference.edge === "top" ? EDGE_GAP : EDGE_GAP + availableSideHeight * preference.offsetRatio;
  return { left, top, edge: preference.edge, size: width };
}

function readStoredPosition(): StoredPosition {
  try {
    const value = JSON.parse(window.localStorage.getItem(POSITION_KEY) ?? "null") as (Partial<StoredPosition> & {
      side?: "left" | "right";
      topRatio?: number;
    }) | null;
    if ((value?.edge === "left" || value?.edge === "right" || value?.edge === "top") && typeof value.offsetRatio === "number") {
      return { edge: value.edge, offsetRatio: Math.max(0, Math.min(1, value.offsetRatio)) };
    }
    if ((value?.side === "left" || value?.side === "right") && typeof value.topRatio === "number") {
      return { edge: value.side, offsetRatio: Math.max(0, Math.min(1, value.topRatio)) };
    }
  } catch {
    // A blocked or malformed local preference should not hide the companion.
  }
  return { edge: "right", offsetRatio: DEFAULT_TOP_RATIO };
}

export function DraggableL2Companion({
  children,
  className,
  controls,
  expanded,
  label = "Move L2 companion",
  onActivate,
  onAnchorChange,
  onDraggingChange,
}: {
  children: React.ReactNode;
  className?: string;
  controls?: string;
  expanded?: boolean;
  label?: string;
  onActivate?: () => void;
  onAnchorChange?: (anchor: L2CompanionAnchor) => void;
  onDraggingChange?: (dragging: boolean) => void;
}) {
  const boundsRef = useRef<HTMLDivElement>(null);
  const companionRef = useRef<HTMLDivElement>(null);
  const movementSequenceRef = useRef(0);
  const movedWhileDraggingRef = useRef(false);
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(-200);
  const y = useMotionValue(-200);
  const [dragEnabled, setDragEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [settling, setSettling] = useState(false);
  const hiddenWhileExpanded = Boolean(expanded && !dragEnabled);

  const moveTo = useCallback((nextX: number, nextY: number, duration = 0.16) => {
    const movementSequence = ++movementSequenceRef.current;
    x.stop();
    y.stop();
    setSettling(true);

    if (reduceMotion || duration <= 0) {
      x.set(nextX);
      y.set(nextY);
      setSettling(false);
      return;
    }

    void Promise.all([
      animate(x, nextX, { duration, ease: MOTION_EASE_OUT }),
      animate(y, nextY, { duration, ease: MOTION_EASE_OUT }),
    ]).then(() => {
      if (movementSequenceRef.current === movementSequence) setSettling(false);
    });
  }, [reduceMotion, x, y]);

  const placeFromPreference = useCallback((preference: StoredPosition, duration = 0.16) => {
    const width = companionRef.current?.offsetWidth ?? 82;
    const height = companionRef.current?.offsetHeight ?? 82;
    const next = companionEdgePlacement(width, height, preference);
    moveTo(next.left, next.top, duration);
    onAnchorChange?.({ edge: next.edge, left: next.left, top: next.top, size: next.size });
  }, [moveTo, onAnchorChange]);

  useLayoutEffect(() => {
    setDragEnabled(window.innerWidth >= 640);
    placeFromPreference(readStoredPosition(), 0);
    setReady(true);
  }, [placeFromPreference]);

  useEffect(() => {
    const handleResize = () => {
      placeFromPreference(readStoredPosition(), 0);
      setDragEnabled(window.innerWidth >= 640);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [placeFromPreference]);

  const settle = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const element = companionRef.current;
    if (!element) {
      onDraggingChange?.(false);
      return;
    }
    if (Math.hypot(info.offset.x, info.offset.y) < TAP_MOVEMENT_TOLERANCE) {
      placeFromPreference(readStoredPosition());
      onDraggingChange?.(false);
      return;
    }
    const rect = element.getBoundingClientRect();
    const maxLeft = Math.max(EDGE_GAP, window.innerWidth - rect.width - EDGE_GAP);
    const maxTop = maxSideTop(rect.height);
    const projectedLeft = Math.max(EDGE_GAP, Math.min(maxLeft, rect.left + info.velocity.x * 0.12));
    const projectedTop = rect.top + info.velocity.y * 0.08;
    const boundedTop = Math.max(EDGE_GAP, Math.min(maxTop, projectedTop));
    const edge = nearestEdge(projectedLeft, boundedTop, maxLeft);
    const x = edge === "left" ? EDGE_GAP : edge === "right" ? maxLeft : projectedLeft;
    const y = edge === "top" ? EDGE_GAP : boundedTop;
    const offsetRatio = edge === "top"
      ? maxLeft === EDGE_GAP ? 0 : (x - EDGE_GAP) / (maxLeft - EDGE_GAP)
      : maxTop === EDGE_GAP ? 0 : (y - EDGE_GAP) / (maxTop - EDGE_GAP);
    moveTo(x, y);
    onAnchorChange?.({ edge, left: x, top: y, size: rect.width });
    onDraggingChange?.(false);
    try {
      window.localStorage.setItem(POSITION_KEY, JSON.stringify({ edge, offsetRatio } satisfies StoredPosition));
    } catch {
      // Position persistence is optional; dragging still works without storage.
    }
  };

  const activateFromKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!onActivate || settling || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onActivate();
  };

  /**
   * `onTap` fires on pointer-up whenever the pointer is still over the element,
   * which it always is at the end of a drag — so dropping L2 somewhere would
   * otherwise also open the conversation. A ref rather than state because the
   * tap handler runs in the same tick as the drop and would read a stale value.
   */
  const activateFromTap = () => {
    if (movedWhileDraggingRef.current) {
      movedWhileDraggingRef.current = false;
      return;
    }
    if (settling) return;
    onActivate?.();
  };

  const trackDrag = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (Math.hypot(info.offset.x, info.offset.y) >= TAP_MOVEMENT_TOLERANCE) {
      movedWhileDraggingRef.current = true;
    }
    const rect = companionRef.current?.getBoundingClientRect();
    if (!rect) return;
    const maxLeft = Math.max(EDGE_GAP, window.innerWidth - rect.width - EDGE_GAP);
    onAnchorChange?.({
      edge: nearestEdge(rect.left, rect.top, maxLeft),
      left: rect.left,
      top: rect.top,
      size: rect.width,
    });
  };

  return (
    <div ref={boundsRef} className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden={!ready}>
      <motion.div
        key={dragEnabled ? "draggable" : "static"}
        ref={companionRef}
        drag={dragEnabled}
        dragConstraints={boundsRef}
        dragElastic={0.08}
        dragMomentum={false}
        onDragStart={dragEnabled ? () => {
          movementSequenceRef.current += 1;
          movedWhileDraggingRef.current = false;
          x.stop();
          y.stop();
          setSettling(false);
          onDraggingChange?.(true);
        } : undefined}
        onDrag={dragEnabled ? trackDrag : undefined}
        onDragEnd={dragEnabled ? settle : undefined}
        onTap={activateFromTap}
        onKeyDown={activateFromKeyboard}
        style={{ x, y }}
        initial={false}
        animate={{ opacity: ready && !hiddenWhileExpanded ? 1 : 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.16, ease: MOTION_EASE_OUT }}
        className={cn(
          "pointer-events-auto absolute left-0 top-0 touch-none select-none rounded-full drop-shadow-[0_8px_18px_color-mix(in_oklch,var(--foreground)_16%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4",
          dragEnabled && "cursor-grab active:cursor-grabbing",
          hiddenWhileExpanded && "pointer-events-none",
          className,
        )}
        role="button"
        tabIndex={hiddenWhileExpanded ? -1 : 0}
        aria-hidden={hiddenWhileExpanded || undefined}
        aria-label={label}
        aria-controls={controls}
        aria-expanded={expanded}
        title={
          onActivate
            ? dragEnabled
              ? "Press to open L2. Drag to the left, right, or top edge."
              : "Press to open L2."
            : dragEnabled
              ? "Drag L2 to the left, right, or top edge"
              : undefined
        }
      >
        {children}
      </motion.div>
    </div>
  );
}
