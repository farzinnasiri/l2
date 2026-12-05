"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

export function useMascotGaze<T extends HTMLElement = HTMLButtonElement>(enabled = true) {
  const reduceMotion = useReducedMotion();
  const faceRef = useRef<T>(null);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const idleTimer = useRef<number | null>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [watching, setWatching] = useState(false);

  useEffect(() => {
    if (!enabled || reduceMotion || !window.matchMedia("(pointer: fine)").matches) return;
    const reset = () => {
      setGaze({ x: 0, y: 0 });
      setWatching(false);
    };
    const handlePointerMove = (event: PointerEvent) => {
      const previous = lastPoint.current;
      if (!previous) {
        lastPoint.current = { x: event.clientX, y: event.clientY };
        return;
      }
      if (Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 26) return;
      lastPoint.current = { x: event.clientX, y: event.clientY };
      const rect = faceRef.current?.getBoundingClientRect();
      if (!rect) return;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      setGaze({
        x: Math.max(-1, Math.min(1, (event.clientX - centerX) / (window.innerWidth * 0.34))),
        y: Math.max(-1, Math.min(1, (event.clientY - centerY) / (window.innerHeight * 0.34))),
      });
      setWatching(true);
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(reset, 900);
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("blur", reset);
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    };
  }, [enabled, reduceMotion]);

  return { faceRef, gaze, watching };
}
