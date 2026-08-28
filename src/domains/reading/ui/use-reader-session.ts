"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useTTS } from "@/platform/audio/tts-context";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { createWideEvent } from "@/platform/observability/wide-events";
import { READING_CONFIG } from "@/domains/reading/config";
import type { Reading, ReadingMode, ReadingSelection } from "../model";
import { clearSelectionHighlight, showSelectionHighlight } from "./selection-highlight";
import { extractSentenceSelectionContext } from "../selection";
import { playbackPosition } from "../playback";

const MAX_SELECTION_WORDS = 5;

export type ReadingPhase = "start" | "listening" | "reading" | "end";

type ReaderSessionInput = {
  reading: Reading;
  learningActivityId?: Id<"masteryMissions">;
  onUnreadStateChange: () => Promise<void>;
  onDiscuss?: (
    source: "reading_header" | "reading_complete" | "reading_selection",
    selection?: { text: string; context: string },
  ) => void | Promise<void>;
};

export function useReaderSession({
  reading,
  learningActivityId,
  onUnreadStateChange,
  onDiscuss,
}: ReaderSessionInput) {
  const { user } = useAuth();
  const { stop: stopTTS, activeSourceSegmentId } = useTTS();
  const updateReadProgress = useMutation(api.domains.reading.interface.updateProgress);
  const toggleBookmark = useMutation(api.domains.reading.interface.toggleBookmark);
  const { playSound } = useSoundEffects();
  const lastPersistedCheckpoint = useRef<string | null>(null);
  const completionStarted = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const [phase, setPhase] = useState<ReadingPhase>("start");
  const [mode, setMode] = useState<ReadingMode>(READING_CONFIG.defaultReadingMode);
  const [showTranslation, setShowTranslation] = useState(false);
  const [listenFirstComplete, setListenFirstComplete] = useState(false);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [paragraphIndex, setParagraphIndex] = useState(0);
  const [selection, setSelection] = useState<ReadingSelection | null>(null);

  useEffect(() => () => stopTTS(), [stopTTS]);

  const clearSelection = useCallback(() => {
    clearSelectionHighlight();
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  }, []);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const handleSelectionChange = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        const browserSelection = window.getSelection();
        if (!browserSelection || browserSelection.isCollapsed) return;
        const text = browserSelection.toString().trim();
        if (!text || text.split(/\s+/).filter(Boolean).length > MAX_SELECTION_WORDS) return;
        if (!contentRef.current) return;
        const range = browserSelection.getRangeAt(0);
        if (!contentRef.current.contains(range.commonAncestorContainer)) return;

        let contextElement = range.commonAncestorContainer as HTMLElement;
        while (contextElement && contextElement.tagName !== "P") {
          contextElement = contextElement.parentElement as HTMLElement;
        }
        const fullText = contextElement?.textContent || text;
        const selectionStart = fullText.indexOf(text);
        const rect = range.getBoundingClientRect();
        showSelectionHighlight(range);
        setSelection({
          text,
          context: selectionStart === -1
            ? text
            : extractSentenceSelectionContext(fullText, selectionStart, text.length),
          position: {
            x: rect.left + rect.width / 2,
            top: rect.top,
            bottom: rect.bottom,
          },
        });
      }, 400);
    };
    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      clearTimeout(timeoutId);
      clearSelectionHighlight();
    };
  }, []);

  const allSentences = useMemo(
    () => reading.paragraphs.flatMap((paragraph, candidateParagraphIndex) =>
      paragraph.sentences.map((sentence) => ({
        sentence,
        paragraphIndex: candidateParagraphIndex,
      }))),
    [reading.paragraphs],
  );
  const totalSentences = allSentences.length;
  const totalParagraphs = reading.paragraphs.length;

  useEffect(() => {
    if (phase !== "reading" || !activeSourceSegmentId) return;
    const position = playbackPosition(activeSourceSegmentId);
    if (!position) return;
    if (mode === "sentence") {
      const nextIndex = allSentences.findIndex(({ paragraphIndex: candidateParagraph, sentence }) =>
        candidateParagraph === position.paragraphIndex && sentence.index === position.sentenceIndex);
      if (nextIndex >= 0) setSentenceIndex(nextIndex);
    } else if (mode === "paragraph") {
      setParagraphIndex(position.paragraphIndex);
    }
  }, [activeSourceSegmentId, allSentences, mode, phase]);

  const calculateProgress = useCallback(() => {
    if (phase === "start" || phase === "listening") return 0;
    if (phase === "end") return 100;
    if (mode === "sentence") return Math.round((sentenceIndex / totalSentences) * 100);
    if (mode === "paragraph") return Math.round((paragraphIndex / totalParagraphs) * 100);
    return 0;
  }, [mode, paragraphIndex, phase, sentenceIndex, totalParagraphs, totalSentences]);
  const progress = calculateProgress();

  const persistProgress = useCallback(async (nextProgress: number, currentIndex: number) => {
    await updateReadProgress({
      id: reading.id as Id<"digestItems">,
      progress: nextProgress,
      currentSentenceIndex: currentIndex,
      learningActivityId: learningActivityId,
    });
  }, [learningActivityId, reading.id, updateReadProgress]);

  const discuss = async (
    source: "reading_header" | "reading_complete" | "reading_selection",
    selected?: { text: string; context: string },
  ) => {
    if (!onDiscuss) return;
    if (user?.uid && phase === "reading") {
      await persistProgress(
        calculateProgress(),
        mode === "sentence" ? sentenceIndex : paragraphIndex,
      );
    }
    await onDiscuss(source, selected);
  };

  useEffect(() => {
    if (!user?.uid || phase !== "reading") return;
    const currentProgress = calculateProgress();
    const currentIndex = mode === "sentence" ? sentenceIndex : paragraphIndex;
    const checkpoint = `${reading.id}:${currentProgress}:${currentIndex}`;
    if (lastPersistedCheckpoint.current === checkpoint) return;
    const debounce = setTimeout(() => {
      lastPersistedCheckpoint.current = checkpoint;
      void persistProgress(currentProgress, currentIndex).catch((error) => {
        if (lastPersistedCheckpoint.current === checkpoint) lastPersistedCheckpoint.current = null;
        console.error("Could not save reading progress", error);
      });
    }, 500);
    return () => clearTimeout(debounce);
  }, [calculateProgress, mode, paragraphIndex, persistProgress, phase, reading.id, sentenceIndex, user?.uid]);

  const handleBookmark = async () => {
    if (!user?.uid) return;
    await toggleBookmark({ id: reading.id as Id<"digestItems"> });
    playSound(reading.isBookmarked ? "interaction.toggle" : "interaction.confirm");
  };

  const toggleTranslation = useCallback(() => {
    playSound("interaction.toggle");
    setShowTranslation((visible) => !visible);
  }, [playSound]);

  const handleStart = useCallback(() => {
    playSound("navigation.forward");
    createWideEvent("content_read_start")
      .set("content.id", reading.id)
      .set("content.medium", reading.medium || "unknown")
      .set("content.word_count", reading.wordCount)
      .set("content.sentences_count", totalSentences)
      .set("content.paragraphs_count", totalParagraphs)
      .set("reading.mode", mode)
      .set("reading.estimated_time_seconds", reading.estimatedReadTime)
      .success()
      .emit();
    setPhase("reading");
  }, [mode, playSound, reading.estimatedReadTime, reading.id, reading.medium, reading.wordCount, totalParagraphs, totalSentences]);

  const handleListenFirst = useCallback(() => {
    stopTTS();
    setListenFirstComplete(false);
    setPhase("listening");
  }, [stopTTS]);

  const handleListenFirstComplete = useCallback(() => {
    setListenFirstComplete(true);
  }, []);

  const handleRevealReading = useCallback(() => {
    stopTTS();
    handleStart();
  }, [handleStart, stopTTS]);

  const handleFinish = async () => {
    if (completionStarted.current) return;
    completionStarted.current = true;
    playSound("hero.complete");
    setPhase("end");
    if (!user?.uid) return;
    const checkpoint = `${reading.id}:100:0`;
    lastPersistedCheckpoint.current = checkpoint;
    try {
      await persistProgress(100, 0);
      await onUnreadStateChange();
    } catch (error) {
      completionStarted.current = false;
      if (lastPersistedCheckpoint.current === checkpoint) lastPersistedCheckpoint.current = null;
      console.error("Could not complete reading", error);
    }
  };

  const goNextSentence = () => sentenceIndex < totalSentences - 1
    ? setSentenceIndex(sentenceIndex + 1)
    : void handleFinish();
  const goPrevSentence = () => sentenceIndex > 0 && setSentenceIndex(sentenceIndex - 1);
  const goNextParagraph = () => paragraphIndex < totalParagraphs - 1
    ? setParagraphIndex(paragraphIndex + 1)
    : void handleFinish();
  const goPrevParagraph = () => paragraphIndex > 0 && setParagraphIndex(paragraphIndex - 1);

  return {
    clearSelection,
    contentRef,
    discuss,
    getCurrentParagraph: () => reading.paragraphs[paragraphIndex],
    getCurrentSentence: () => allSentences[sentenceIndex],
    goNextParagraph,
    goNextSentence,
    goPrevParagraph,
    goPrevSentence,
    handleBookmark,
    handleFinish,
    handleListenFirst,
    handleListenFirstComplete,
    handleRevealReading,
    handleStart,
    listenFirstComplete,
    mode,
    paragraphIndex,
    phase,
    progress,
    readTimeMinutes: Math.max(1, Math.ceil(reading.estimatedReadTime / 60)),
    selection,
    sentenceIndex,
    setMode,
    showTranslation,
    totalParagraphs,
    totalSentences,
    toggleTranslation,
  };
}
