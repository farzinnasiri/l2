"use client";

import { useEffect, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { isGroundTap, orbit, releaseOrbit, zoomOrbit, type CameraIntent } from "./camera-intent";

type GestureEvent = UIEvent & { scale: number };

/**
 * Native pointer capture keeps a drag alive outside the canvas; UI and joystick never enter here.
 * Mouse: drag to orbit, wheel to zoom. Trackpad: pinch (ctrl+wheel) zooms, two-finger swipe
 * sideways turns, vertical zooms. Touch: one finger orbits, two fingers pinch.
 */
export function CameraInput({ intentRef, enabled, reducedMotion }: { intentRef: RefObject<CameraIntent>; enabled: boolean; reducedMotion: boolean }) {
  const gl = useThree(state => state.gl);
  useEffect(() => {
    const canvas = gl.domElement, intent = intentRef.current;
    const pointers = new Map<number, { x: number; y: number; t: number }>();
    let startX = 0, startY = 0, started = 0, travel = 0, peakPointers = 0, pinch = 0, gestureScale = 1;
    const now = () => performance.now() / 1000;
    const gap = () => { const [a, b] = [...pointers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
    const down = (event: PointerEvent) => {
      if (!enabled || (event.pointerType === "mouse" && event.button !== 0)) return;
      if (!pointers.size) { startX = event.clientX; startY = event.clientY; started = performance.now(); travel = 0; peakPointers = 0; intent.spin = 0; }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, t: event.timeStamp });
      peakPointers = Math.max(peakPointers, pointers.size); pinch = gap(); intent.tap = false;
      if (pointers.size > 1) intent.dragging = true;
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      event.preventDefault();
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, t: event.timeStamp });
      if (pointers.size > 1) {
        const next = gap();
        if (pinch && next) zoomOrbit(intent, pinch / next, now());
        pinch = next; return;
      }
      // A finger remaining after a pinch cannot become a ground tap or a new drag.
      if (peakPointers > 1) return;
      travel = Math.max(travel, Math.hypot(event.clientX - startX, event.clientY - startY));
      if (travel > 6) {
        const fromX = intent.dragging ? previous.x : startX, fromY = intent.dragging ? previous.y : startY;
        orbit(intent, event.clientX - fromX, event.clientY - fromY, now(), (event.timeStamp - previous.t) / 1000);
        intent.dragging = true;
      }
    };
    const up = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      travel = Math.max(travel, Math.hypot(event.clientX - startX, event.clientY - startY));
      intent.tap = event.type === "pointerup" && isGroundTap(travel, performance.now() - started, peakPointers);
      pointers.delete(event.pointerId); pinch = gap();
      if (!pointers.size) {
        if (intent.dragging) releaseOrbit(intent, reducedMotion);
        intent.dragging = false;
        if (!intent.tap) intent.lastInput = now();
      }
    };
    const wheel = (event: WheelEvent) => {
      if (!enabled) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
      const dx = event.deltaX * unit, dy = event.deltaY * unit;
      if (event.ctrlKey) {
        // macOS trackpad pinch arrives as ctrl+wheel with small deltas.
        zoomOrbit(intent, Math.exp(Math.max(-0.3, Math.min(0.3, dy * 0.012))), now());
        return;
      }
      if (Math.abs(dx) > Math.abs(dy)) { orbit(intent, -dx * 0.6, 0, now()); return; }
      zoomOrbit(intent, Math.exp(Math.max(-0.3, Math.min(0.3, dy * 0.0025))), now());
    };
    // Safari reports trackpad pinch as gesture events instead of ctrl+wheel.
    const gestureStart = (event: Event) => { event.preventDefault(); gestureScale = (event as GestureEvent).scale || 1; };
    const gestureChange = (event: Event) => {
      if (!enabled) return;
      event.preventDefault();
      const scale = (event as GestureEvent).scale || 1;
      zoomOrbit(intent, gestureScale / scale, now()); gestureScale = scale;
    };
    const lostCapture = (event: PointerEvent) => { if (pointers.has(event.pointerId)) reset(); };
    const reset = () => { pointers.clear(); intent.dragging = false; intent.tap = false; };
    canvas.addEventListener("pointerdown", down, true);
    canvas.addEventListener("pointermove", move, { capture: true, passive: false });
    canvas.addEventListener("pointerup", up, true);
    canvas.addEventListener("pointercancel", up, true);
    canvas.addEventListener("lostpointercapture", lostCapture);
    canvas.addEventListener("wheel", wheel, { passive: false });
    canvas.addEventListener("gesturestart", gestureStart, { passive: false } as AddEventListenerOptions);
    canvas.addEventListener("gesturechange", gestureChange, { passive: false } as AddEventListenerOptions);
    window.addEventListener("blur", reset);
    return () => {
      reset(); canvas.removeEventListener("pointerdown", down, true); canvas.removeEventListener("pointermove", move, true);
      canvas.removeEventListener("pointerup", up, true); canvas.removeEventListener("pointercancel", up, true);
      canvas.removeEventListener("lostpointercapture", lostCapture); canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("gesturestart", gestureStart); canvas.removeEventListener("gesturechange", gestureChange);
      window.removeEventListener("blur", reset);
    };
  }, [gl, intentRef, enabled, reducedMotion]);
  return null;
}
