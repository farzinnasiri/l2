"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, type PanInfo, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const EDGE_GAP = 16;
const DEFAULT_TOP_RATIO = 0.28;
const POSITION_KEY = "l2:companion-position";

type StoredPosition = {
  side: "left" | "right";
  topRatio: number;
};

function readStoredPosition(): StoredPosition {
  try {
    const value = JSON.parse(window.localStorage.getItem(POSITION_KEY) ?? "null") as Partial<StoredPosition> | null;
    if ((value?.side === "left" || value?.side === "right") && typeof value.topRatio === "number") {
      return { side: value.side, topRatio: Math.max(0, Math.min(1, value.topRatio)) };
    }
  } catch {
    // A blocked or malformed local preference should not hide the companion.
  }
  return { side: "right", topRatio: DEFAULT_TOP_RATIO };
}

export function DraggableL2Companion({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const boundsRef = useRef<HTMLDivElement>(null);
  const companionRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const [position, setPosition] = useState({ x: -200, y: -200 });
  const [ready, setReady] = useState(false);

  const placeFromPreference = useCallback((preference: StoredPosition) => {
    const width = companionRef.current?.offsetWidth ?? 82;
    const height = companionRef.current?.offsetHeight ?? 82;
    const availableHeight = Math.max(0, window.innerHeight - height - EDGE_GAP * 2);
    setPosition({
      x: preference.side === "left" ? EDGE_GAP : Math.max(EDGE_GAP, window.innerWidth - width - EDGE_GAP),
      y: EDGE_GAP + availableHeight * preference.topRatio,
    });
  }, []);

  useEffect(() => {
    const preference = readStoredPosition();
    placeFromPreference(preference);
    setReady(true);
    const handleResize = () => placeFromPreference(readStoredPosition());
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [placeFromPreference]);

  const settle = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const element = companionRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const projectedCenterX = rect.left + rect.width / 2 + info.velocity.x * 0.12;
    const side: StoredPosition["side"] = projectedCenterX < window.innerWidth / 2 ? "left" : "right";
    const projectedTop = rect.top + info.velocity.y * 0.08;
    const maxTop = Math.max(EDGE_GAP, window.innerHeight - rect.height - EDGE_GAP);
    const y = Math.max(EDGE_GAP, Math.min(maxTop, projectedTop));
    const x = side === "left" ? EDGE_GAP : Math.max(EDGE_GAP, window.innerWidth - rect.width - EDGE_GAP);
    const topRatio = maxTop === EDGE_GAP ? 0 : (y - EDGE_GAP) / (maxTop - EDGE_GAP);
    setPosition({ x, y });
    try {
      window.localStorage.setItem(POSITION_KEY, JSON.stringify({ side, topRatio } satisfies StoredPosition));
    } catch {
      // Position persistence is optional; dragging still works without storage.
    }
  };

  return (
    <div ref={boundsRef} className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden={!ready}>
      <motion.div
        ref={companionRef}
        drag
        dragConstraints={boundsRef}
        dragElastic={0.08}
        dragMomentum={!reduceMotion}
        onDragEnd={settle}
        animate={{ x: position.x, y: position.y, opacity: ready ? 1 : 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "pointer-events-auto absolute left-0 top-0 touch-none select-none cursor-grab rounded-full drop-shadow-[0_8px_18px_color-mix(in_oklch,var(--foreground)_16%,transparent)] active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4",
          className,
        )}
        role="button"
        tabIndex={0}
        aria-label="Move L2 companion"
        title="Grab L2 and toss me to either side"
      >
        {children}
      </motion.div>
    </div>
  );
}
