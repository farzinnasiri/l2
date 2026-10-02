"use client";

import { useCallback, useEffect, useRef } from "react";

/** Shared following behavior; older history stays put until the learner sends or returns to latest. */
export function useConversationScroll() {
  const messageViewportRef = useRef<HTMLDivElement>(null);
  const followLatestMessagesRef = useRef(true);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const resizeFrameRef = useRef(0);

  const scrollMessagesToLatest = useCallback(() => {
    const viewport = messageViewportRef.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, []);

  const handleMessageScroll = useCallback(() => {
    const viewport = messageViewportRef.current;
    if (!viewport) return;
    const distanceFromLatest = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
    followLatestMessagesRef.current = distanceFromLatest <= 32;
  }, []);

  const setMessageViewport = useCallback((viewport: HTMLDivElement | null) => {
    resizeObserverRef.current?.disconnect();
    window.cancelAnimationFrame(resizeFrameRef.current);
    messageViewportRef.current = viewport;
    if (!viewport) return;
    resizeObserverRef.current = new ResizeObserver(() => {
      if (!followLatestMessagesRef.current || !viewport.clientHeight) return;
      window.cancelAnimationFrame(resizeFrameRef.current);
      resizeFrameRef.current = window.requestAnimationFrame(scrollMessagesToLatest);
    });
    resizeObserverRef.current.observe(viewport);
  }, [scrollMessagesToLatest]);

  useEffect(() => () => {
    resizeObserverRef.current?.disconnect();
    window.cancelAnimationFrame(resizeFrameRef.current);
  }, []);

  return { messageViewportRef, setMessageViewport, followLatestMessagesRef, scrollMessagesToLatest, handleMessageScroll };
}
