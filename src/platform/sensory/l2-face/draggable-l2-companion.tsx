"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { animate, motion, type PanInfo, useMotionValue, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

import {
  COMPANION_POSITION_KEY, companionBounds, nearestCompanionEdge, parseCompanionPosition, placeCompanion,
  settleCompanion, type CompanionPosition, type L2CompanionAnchor,
} from "./companion-position";

export type { L2CompanionAnchor } from "./companion-position";

/** Movement below this reads as a tap that happened to wobble, not a drag. */
const TAP_MOVEMENT_TOLERANCE = 4;

export function companionEdgePlacement(width: number, height: number, preference = readStoredPosition()) {
  return placeCompanion(preference, companionBounds(window.innerWidth, window.innerHeight, width, 0, height), width);
}

function readStoredPosition() {
  try {
    return parseCompanionPosition(window.localStorage.getItem(COMPANION_POSITION_KEY));
  } catch {
    return parseCompanionPosition(null);
  }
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

  const placeFromPreference = useCallback((preference: CompanionPosition, duration = 0.16) => {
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
    const bounds = companionBounds(window.innerWidth, window.innerHeight, rect.width, 0, rect.height);
    const position = settleCompanion(rect.left, rect.top, info.velocity.x, info.velocity.y, bounds);
    const next = placeCompanion(position, bounds, rect.width);
    moveTo(next.left, next.top);
    onAnchorChange?.(next);
    onDraggingChange?.(false);
    try {
      window.localStorage.setItem(COMPANION_POSITION_KEY, JSON.stringify(position));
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
    const { maxLeft } = companionBounds(window.innerWidth, window.innerHeight, rect.width);
    onAnchorChange?.({
      edge: nearestCompanionEdge(rect.left, rect.top, maxLeft),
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
