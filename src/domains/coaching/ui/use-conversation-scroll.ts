"use client";

import { useCallback, useEffect, useRef } from "react";

/** Ease-out cubic: quick start, soft landing. */
function easeOut(progress: number) {
  return 1 - (1 - progress) ** 3;
}

/** Longer distances take a little longer, within a short, readable range. */
function glideDuration(distance: number) {
  return Math.min(560, 240 + distance * 0.12);
}

/**
 * Shared following behavior; older history stays put until the learner sends or returns to latest.
 *
 * A new message glides the list up to it. The glide is our own frame loop rather than native smooth
 * scrolling: each frame aims at the live bottom, so a bubble that grows mid-glide is absorbed instead
 * of leaving the list short and snapping later, and it always lands exactly on the latest message.
 */
export function useConversationScroll() {
  const messageViewportRef = useRef<HTMLDivElement>(null);
  const followLatestMessagesRef = useRef(true);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const glideFrameRef = useRef<number | null>(null);
  const detachInputRef = useRef<(() => void) | null>(null);

  const stopGlide = useCallback(() => {
    if (glideFrameRef.current !== null) cancelAnimationFrame(glideFrameRef.current);
    glideFrameRef.current = null;
  }, []);

  const scrollMessagesToLatest = useCallback((behavior: ScrollBehavior = "instant") => {
    const viewport = messageViewportRef.current;
    if (!viewport) return;
    stopGlide();
    const from = viewport.scrollTop;
    const distance = viewport.scrollHeight - viewport.clientHeight - from;
    if (behavior !== "smooth" || Math.abs(distance) <= 1) {
      viewport.scrollTop = viewport.scrollHeight;
      return;
    }
    const startedAt = performance.now();
    const duration = glideDuration(Math.abs(distance));
    const step = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const target = viewport.scrollHeight - viewport.clientHeight;
      viewport.scrollTop = from + (target - from) * easeOut(progress);
      if (progress < 1) {
        glideFrameRef.current = requestAnimationFrame(step);
        return;
      }
      glideFrameRef.current = null;
      viewport.scrollTop = viewport.scrollHeight;
    };
    glideFrameRef.current = requestAnimationFrame(step);
  }, [stopGlide]);

  const handleMessageScroll = useCallback(() => {
    const viewport = messageViewportRef.current;
    // Mid-glide the list is briefly "far from latest" on purpose; that isn't the learner leaving.
    if (!viewport || glideFrameRef.current !== null) return;
    const distanceFromLatest = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
    followLatestMessagesRef.current = distanceFromLatest <= 32;
  }, []);

  const setMessageViewport = useCallback((viewport: HTMLDivElement | null) => {
    resizeObserverRef.current?.disconnect();
    detachInputRef.current?.();
    detachInputRef.current = null;
    stopGlide();
    messageViewportRef.current = viewport;
    if (!viewport) return;
    // The learner taking the wheel ends any glide; their scroll then decides whether we follow.
    viewport.addEventListener("wheel", stopGlide, { passive: true });
    viewport.addEventListener("touchstart", stopGlide, { passive: true });
    detachInputRef.current = () => {
      viewport.removeEventListener("wheel", stopGlide);
      viewport.removeEventListener("touchstart", stopGlide);
    };
    // Watch the viewport and the message list inside it. When a bubble grows (typing dots to text,
    // a translation opening), stay pinned to the latest message in the same frame: resize observer
    // callbacks run before paint, so the list never shows a frame below the fold and then jumps.
    // A glide in flight already aims at the live bottom, so it is left to finish.
    resizeObserverRef.current = new ResizeObserver(() => {
      if (!followLatestMessagesRef.current || !viewport.clientHeight || glideFrameRef.current !== null) return;
      viewport.scrollTop = viewport.scrollHeight;
    });
    resizeObserverRef.current.observe(viewport);
    for (const child of Array.from(viewport.children)) resizeObserverRef.current.observe(child);
  }, [stopGlide]);

  useEffect(() => () => {
    resizeObserverRef.current?.disconnect();
    detachInputRef.current?.();
    stopGlide();
  }, [stopGlide]);

  return { messageViewportRef, setMessageViewport, followLatestMessagesRef, scrollMessagesToLatest, handleMessageScroll };
}
