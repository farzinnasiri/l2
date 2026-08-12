"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Play, RotateCcw } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { TTSSegment, TTSSequenceOptions } from "@/platform/audio/tts-context";
import { useTTS } from "@/platform/audio/tts-context";
import { captureReadingPlaybackControl } from "@/domains/reading/client/playback-observability";
import { cn } from "@/lib/utils";

const ACTIVE_HIGHLIGHT = "reading-active-sentence";
const HOVER_HIGHLIGHT = "reading-hover-sentence";
const BLOCK_ELEMENTS = new Set([
  "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DIV", "FIGCAPTION", "FIGURE",
  "FOOTER", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR", "LI",
  "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "TABLE", "UL",
]);

type SegmentRange = { segmentId: string; range: Range };
type TextPoint = { node: Text; offset: number };

function normalizedText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function nearestBlock(node: Node, root: HTMLElement) {
  let element = node.parentElement;
  while (element && element !== root) {
    if (BLOCK_ELEMENTS.has(element.tagName)) return element;
    element = element.parentElement;
  }
  return root;
}

function renderedTextIndex(root: HTMLElement) {
  const points: TextPoint[] = [];
  let text = "";
  let previousNode: Text | null = null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.parentElement?.closest("[data-sentence-playback-control]")
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT;
    },
  });

  let current = walker.nextNode() as Text | null;
  while (current) {
    const value = current.data;
    if (
      previousNode
      && text.length > 0
      && !/\s$/.test(text)
      && value.length > 0
      && !/^\s/.test(value)
      && nearestBlock(previousNode, root) !== nearestBlock(current, root)
    ) {
      text += " ";
      points.push({ node: current, offset: 0 });
    }

    for (let offset = 0; offset < value.length; offset += 1) {
      const character = value[offset];
      if (/\s/.test(character)) {
        if (text.length > 0 && !/\s$/.test(text)) {
          text += " ";
          points.push({ node: current, offset });
        }
      } else {
        text += character;
        points.push({ node: current, offset });
      }
    }
    previousNode = current;
    current = walker.nextNode() as Text | null;
  }

  return { text: text.trimEnd(), points };
}

function segmentRanges(root: HTMLElement, segments: TTSSegment[]): SegmentRange[] {
  const index = renderedTextIndex(root);
  const ranges: SegmentRange[] = [];
  let searchFrom = 0;

  for (const segment of segments) {
    const text = normalizedText(segment.text);
    if (!text) continue;
    const start = index.text.indexOf(text, searchFrom);
    if (start < 0) continue;
    const first = index.points[start];
    const last = index.points[start + text.length - 1];
    if (!first || !last) continue;
    const range = document.createRange();
    range.setStart(first.node, first.offset);
    range.setEnd(last.node, last.offset + 1);
    ranges.push({ segmentId: segment.id, range });
    searchFrom = start + text.length;
  }

  return ranges;
}

function rangeAtPoint(ranges: SegmentRange[], x: number, y: number) {
  return ranges.find(({ range }) => [...range.getClientRects()].some((rect) => (
    x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
  )));
}

function useSentenceHighlight(name: string, range: Range | undefined) {
  useEffect(() => {
    if (typeof CSS === "undefined" || !("highlights" in CSS) || typeof Highlight === "undefined" || !range) return;
    const highlight = new Highlight(range);
    CSS.highlights.set(name, highlight);
    return () => {
      if (CSS.highlights.get(name) === highlight) CSS.highlights.delete(name);
    };
  }, [name, range]);
}

export function SentencePlaybackText({
  segments,
  visibleSegmentIds,
  children,
  className,
  onComplete,
  telemetryContext,
}: {
  segments: TTSSegment[];
  visibleSegmentIds?: string[];
  children: ReactNode;
  className?: string;
  onComplete?: () => void;
  telemetryContext?: TTSSequenceOptions["telemetryContext"];
}) {
  const reduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const [ranges, setRanges] = useState<SegmentRange[]>([]);
  const [hoveredSegmentId, setHoveredSegmentId] = useState<string | null>(null);
  const [touchedSegmentId, setTouchedSegmentId] = useState<string | null>(null);
  const [focusedSegmentId, setFocusedSegmentId] = useState<string | null>(null);
  const [controlTop, setControlTop] = useState(0);
  const {
    playSequence,
    speed,
    currentSpeed,
    activeSourceSegmentId,
  } = useTTS();

  const playableSegments = useMemo(
    () => segments.filter((segment) => segment.text.trim().length > 0),
    [segments],
  );
  const visibleIds = useMemo(
    () => visibleSegmentIds ? new Set(visibleSegmentIds) : null,
    [visibleSegmentIds],
  );
  const visibleSourceSegments = useMemo(
    () => playableSegments.filter((segment) => (
      !segment.sourceSegmentId && (!visibleIds || visibleIds.has(segment.id))
    )),
    [playableSegments, visibleIds],
  );
  const controlSegmentId = hoveredSegmentId
    ?? touchedSegmentId
    ?? focusedSegmentId
    ?? activeSourceSegmentId
    ?? visibleSourceSegments[0]?.id
    ?? null;
  const controlVisible = Boolean(
    hoveredSegmentId || touchedSegmentId || focusedSegmentId || activeSourceSegmentId,
  );
  const activeRange = ranges.find(({ segmentId }) => segmentId === activeSourceSegmentId)?.range;
  const hoverRange = ranges.find(({ segmentId }) => (
    segmentId === (hoveredSegmentId ?? touchedSegmentId ?? focusedSegmentId)
  ))?.range;

  useSentenceHighlight(ACTIVE_HIGHLIGHT, activeRange);
  useSentenceHighlight(HOVER_HIGHLIGHT, hoverRange);

  const rebuildRanges = useCallback(() => {
    if (!containerRef.current) return;
    setRanges(segmentRanges(containerRef.current, visibleSourceSegments));
  }, [visibleSourceSegments]);

  useLayoutEffect(() => {
    rebuildRanges();
  }, [rebuildRanges]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(rebuildRanges);
    observer.observe(container);
    return () => observer.disconnect();
  }, [rebuildRanges]);

  useLayoutEffect(() => {
    if (!controlSegmentId || !containerRef.current) return;
    const range = ranges.find(({ segmentId }) => segmentId === controlSegmentId)?.range;
    const rect = range?.getClientRects()[0];
    if (!rect) return;
    const containerRect = containerRef.current.getBoundingClientRect();
    setControlTop(rect.top - containerRect.top + Math.max((rect.height - 24) / 2, 0));
  }, [controlSegmentId, ranges]);

  useLayoutEffect(() => {
    if (!activeRange) return;
    const rect = activeRange.getBoundingClientRect();
    if (rect.top >= 160 && rect.bottom <= window.innerHeight - 160) return;
    activeRange.startContainer.parentElement?.scrollIntoView({
      block: "center",
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [activeRange, reduceMotion]);

  const playFrom = useCallback((segmentId: string) => {
    const index = playableSegments.findIndex((segment) => segment.id === segmentId);
    if (index < 0) return;
    captureReadingPlaybackControl("play_from_sentence", telemetryContext, segmentId);
    void playSequence(playableSegments, {
      speedOverride: activeSourceSegmentId === segmentId ? currentSpeed ?? speed : speed,
      startIndex: index,
      onComplete,
      telemetryContext,
    });
  }, [activeSourceSegmentId, currentSpeed, onComplete, playSequence, playableSegments, speed, telemetryContext]);

  const moveKeyboardTarget = (event: KeyboardEvent<HTMLButtonElement>, direction: -1 | 1) => {
    event.preventDefault();
    const currentIndex = visibleSourceSegments.findIndex((segment) => segment.id === controlSegmentId);
    const nextIndex = Math.min(
      Math.max(currentIndex + direction, 0),
      visibleSourceSegments.length - 1,
    );
    setFocusedSegmentId(visibleSourceSegments[nextIndex]?.id ?? null);
  };

  return (
    <>
      <style>{`
        ::highlight(${ACTIVE_HIGHLIGHT}) {
          background-color: color-mix(in oklab, var(--primary) 15%, transparent);
        }
        ::highlight(${HOVER_HIGHLIGHT}) {
          background-color: color-mix(in oklab, var(--primary) 6%, transparent);
        }
      `}</style>
      <div
        ref={containerRef}
        className={cn("relative pl-8 sm:-ml-8", className)}
        onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
          if (event.pointerType !== "mouse") return;
          if ((event.target as HTMLElement).closest("[data-sentence-playback-control]")) return;
          const hoveredRange = rangeAtPoint(ranges, event.clientX, event.clientY);
          if (hoveredRange) setHoveredSegmentId(hoveredRange.segmentId);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setHoveredSegmentId(null);
        }}
        onPointerUp={(event) => {
          if ((event.target as HTMLElement).closest("[data-sentence-playback-control]")) return;
          if (window.getSelection()?.toString().trim()) return;
          const target = rangeAtPoint(ranges, event.clientX, event.clientY)?.segmentId;
          if (!target) return;
          if (event.pointerType === "mouse") {
            if (hoveredSegmentId === target) playFrom(target);
            return;
          }
          if (touchedSegmentId === target) {
            playFrom(target);
            return;
          }
          setTouchedSegmentId(target);
        }}
      >
        {children}
        <button
          data-sentence-playback-control
          type="button"
          onClick={() => controlSegmentId && playFrom(controlSegmentId)}
          onFocus={() => setFocusedSegmentId(controlSegmentId)}
          onBlur={() => setFocusedSegmentId(null)}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp" || event.key === "ArrowLeft") moveKeyboardTarget(event, -1);
            if (event.key === "ArrowDown" || event.key === "ArrowRight") moveKeyboardTarget(event, 1);
          }}
          style={{ top: controlTop }}
          className={cn(
            "absolute left-2 grid size-6 place-items-center rounded-full bg-background/95 text-primary shadow-sm ring-1 ring-border/70 transition-[opacity,transform] duration-[160ms] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
            controlVisible
              ? "pointer-events-auto scale-100 opacity-100"
              : "pointer-events-none scale-90 opacity-0 focus:pointer-events-auto focus:scale-100 focus:opacity-100",
            reduceMotion && "transition-none",
          )}
          aria-label={activeSourceSegmentId === controlSegmentId
            ? "Replay from this sentence"
            : "Play from this sentence"}
          title={activeSourceSegmentId === controlSegmentId ? "Replay from here" : "Play from here"}
        >
          {activeSourceSegmentId === controlSegmentId
            ? <RotateCcw className="size-3.5" />
            : <Play className="ml-0.5 size-3.5 fill-current" />}
        </button>
      </div>
    </>
  );
}
