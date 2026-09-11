"use client";

import { useCallback, useEffect, useRef } from "react";
import { animate, useReducedMotion } from "framer-motion";
import {
  clampHomeSheetClosed,
  HOME_SHEET_GESTURE_PX,
  homeSheetTransformY,
  nextHomeSheetPage,
  resistedHomeSheetDelta,
} from "@/domains/coaching/ui/home-progress-sheet";

function sheetMetrics() {
  const header = document.querySelector<HTMLElement>("[data-app-header]");
  return {
    viewportHeight: window.innerHeight,
    headerHeight: header?.getBoundingClientRect().height ?? 88,
  };
}

export function useHomeProgressSheet(enabled: boolean, landingRef: { current: HTMLElement | null }) {
  const reduceMotion = useReducedMotion();
  const closedRef = useRef(1);
  const pageRef = useRef<"home" | "progress">("home");
  const settling = useRef<ReturnType<typeof animate> | null>(null);
  const wheelPause = useRef<number | null>(null);
  const lastWheel = useRef({ at: 0, delta: 0, previous: 0 });
  const lastPointer = useRef({ at: 0, delta: 0 });

  const apply = useCallback((closed: number) => {
    const landing = landingRef.current;
    const sheet = landing?.querySelector<HTMLElement>("[data-progress-page]");
    if (!landing || !sheet) return;
    closedRef.current = closed;
    const open = closed <= 0.04;
    const wasOpen = sheet.hasAttribute("data-open");
    sheet.style.transform = `translateY(${homeSheetTransformY({ closed, ...sheetMetrics() })}px)`;
    landing.dataset.homeSheet = open ? "progress" : "home";
    sheet.toggleAttribute("data-open", open);
    sheet.toggleAttribute("inert", !open);
    sheet.setAttribute("aria-hidden", open ? "false" : "true");
    if (open && !wasOpen) {
      landing.querySelector<HTMLElement>("[data-progress-grabber]")?.focus({ preventScroll: true });
    } else if (!open && wasOpen) {
      landing.querySelector<HTMLElement>("[data-progress-open]")?.focus({ preventScroll: true });
    }
  }, [landingRef]);

  const settleTo = useCallback((page: "home" | "progress") => {
    pageRef.current = page;
    settling.current?.stop();
    const from = closedRef.current;
    const to = page === "home" ? 1 : 0;
    if (reduceMotion) {
      apply(to);
      return;
    }
    settling.current = animate(from, to, {
      type: "spring",
      mass: 0.8,
      stiffness: 320,
      damping: 32,
      onUpdate: apply,
    });
  }, [apply, reduceMotion]);

  const openProgress = useCallback(() => settleTo("progress"), [settleTo]);

  useEffect(() => {
    if (!enabled) {
      pageRef.current = "home";
      closedRef.current = 1;
      return;
    }
    apply(1);
    const landing = landingRef.current;
    const sheet = landing?.querySelector<HTMLElement>("[data-progress-page]");
    const body = landing?.querySelector<HTMLElement>("[data-progress-body]");
    if (!landing || !sheet) return;

    const pull = (deltaPx: number) => {
      settling.current?.stop();
      const resisted = resistedHomeSheetDelta(deltaPx, closedRef.current);
      apply(clampHomeSheetClosed(closedRef.current - resisted / HOME_SHEET_GESTURE_PX));
    };

    const finish = (velocity: number) => {
      settleTo(nextHomeSheetPage({ page: pageRef.current, closed: closedRef.current, velocity }));
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest("[role='dialog']")) return;
      const inner = body;
      const atProgress = pageRef.current === "progress" && closedRef.current <= 0.04;
      if (atProgress && inner && inner.scrollTop > 0) return;
      if (atProgress && inner && event.deltaY > 0 && inner.scrollHeight > inner.clientHeight) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      const raw = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 16 : event.deltaY;
      const decaying = Math.abs(lastWheel.current.previous) > 1 && Math.abs(raw) < Math.abs(lastWheel.current.previous) * 0.82;
      const delta = decaying ? raw * 0.12 : raw;
      const now = performance.now();
      lastWheel.current = { at: now, delta: raw, previous: raw };
      pull(delta);
      if (wheelPause.current) window.clearTimeout(wheelPause.current);
      wheelPause.current = window.setTimeout(() => {
        const dt = Math.max(16, performance.now() - lastWheel.current.at);
        finish(lastWheel.current.delta / dt);
      }, 80);
    };

    landing.addEventListener("wheel", onWheel, { passive: false, capture: true });
    const onResize = () => apply(closedRef.current);
    window.addEventListener("resize", onResize);
    return () => {
      landing.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("resize", onResize);
      if (wheelPause.current) window.clearTimeout(wheelPause.current);
      settling.current?.stop();
    };
  }, [apply, enabled, landingRef, settleTo]);

  useEffect(() => {
    if (!enabled) return;
    const landing = landingRef.current;
    const sheet = landing?.querySelector<HTMLElement>("[data-progress-page]");
    const body = landing?.querySelector<HTMLElement>("[data-progress-body]");
    if (!landing || !sheet) return;
    let pointer: { id: number; y: number } | null = null;

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[role='dialog']")) return;
      const onGrabber = Boolean(target.closest("[data-progress-grabber]"));
      if (!onGrabber) return;
      const atProgress = pageRef.current === "progress" && closedRef.current <= 0.04;
      if (atProgress && body && body.scrollTop > 0 && body.contains(target)) return;
      pointer = { id: event.pointerId, y: event.clientY };
      settling.current?.stop();
    };
    const onMove = (event: PointerEvent) => {
      if (!pointer || pointer.id !== event.pointerId) return;
      const delta = pointer.y - event.clientY;
      pointer.y = event.clientY;
      lastPointer.current = { at: performance.now(), delta };
      apply(clampHomeSheetClosed(closedRef.current - resistedHomeSheetDelta(delta, closedRef.current) / HOME_SHEET_GESTURE_PX));
      event.preventDefault();
    };
    const onUp = (event: PointerEvent) => {
      if (!pointer || pointer.id !== event.pointerId) return;
      pointer = null;
      const dt = Math.max(16, performance.now() - lastPointer.current.at);
      settleTo(nextHomeSheetPage({ page: pageRef.current, closed: closedRef.current, velocity: lastPointer.current.delta / dt }));
    };

    landing.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      landing.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [apply, enabled, landingRef, settleTo]);

  return { openProgress };
}
