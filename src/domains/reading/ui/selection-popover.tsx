"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bookmark, Check, Loader2, MessageCircle, Search, Volume2, VolumeX, X } from "lucide-react";
import { toast } from "sonner";
import { useAction, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { cn } from "@/lib/utils";
import type { ContextAwareMeaning, ReadingSelection } from "@/domains/reading/model";
import type { Id } from "../../../../convex/_generated/dataModel";
import { captureReadingLabInteraction } from "@/domains/reading/client/reading-lab-observability";
import { useTTS } from "@/platform/audio/tts-context";

interface ReadingSelectionPopoverProps {
  selectedText: string;
  contextSentence: string;
  position: ReadingSelection["position"];
  onClose: () => void;
  onAskAI?: (selection: { text: string; context: string }) => void;
  readingLabSessionId?: Id<"readingLabPieces">;
}

type PopoverMode = "actions" | "explain";

const CARD_WIDTH = 390;
const EDGE_GUTTER = 18;
const SELECTION_GAP = 12;
const COMPACT_HEIGHT = 60;
const PERSISTENT_SELECTION_HIGHLIGHT = "l2-text-selection";

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getAnchorPosition(position: ReadingSelection["position"], expanded: boolean, canAskL2: boolean) {
  if (typeof window === "undefined") return { left: position.x, top: position.bottom + SELECTION_GAP };

  const collapsedWidth = canAskL2 ? 430 : 315;
  const width = expanded
    ? Math.min(CARD_WIDTH, window.innerWidth - EDGE_GUTTER * 2)
    : Math.min(collapsedWidth, window.innerWidth - EDGE_GUTTER * 2);
  const left = clamp(position.x, EDGE_GUTTER + width / 2, window.innerWidth - EDGE_GUTTER - width / 2);
  const availableAbove = Math.max(0, position.top - SELECTION_GAP - EDGE_GUTTER);
  const availableBelow = Math.max(0, window.innerHeight - position.bottom - SELECTION_GAP - EDGE_GUTTER);
  const placeAbove = expanded
    ? availableAbove > availableBelow
    : availableAbove >= COMPACT_HEIGHT;
  const maxHeight = placeAbove ? availableAbove : availableBelow;

  return placeAbove
    ? { left, bottom: window.innerHeight - position.top + SELECTION_GAP, maxHeight }
    : { left, top: position.bottom + SELECTION_GAP, maxHeight };
}

export function ReadingSelectionPopover({
  selectedText,
  contextSentence,
  position,
  onClose,
  onAskAI,
  readingLabSessionId,
}: ReadingSelectionPopoverProps) {
  const { user } = useAuth();
  const { learningProfileId } = useLanguage();
  const { playSound } = useSoundEffects();
  const {
    play: playSelectedText,
    stop: stopSelectedText,
    isPlaying: isTTSPlaying,
    isLoading: isTTSLoading,
    currentText: currentTTSText,
  } = useTTS();
  const getTermMeaning = useAction(api.platform.ai.interface.getTermMeaning);
  const getQuickGloss = useAction(api.domains.reading.gloss_actions_interface.getQuickGloss);
  const addOrAppendMeaning = useMutation(api.domains.vocabulary.interface.addOrAppendMeaning);
  const saveReadingLabTerm = useMutation(api.domains.reading.gloss_interface.saveTerm);

  const [mode, setMode] = useState<PopoverMode>("actions");
  const [meaning, setMeaning] = useState<ContextAwareMeaning | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestMeaningRequestRef = useRef("");
  const closeAfterSaveTimerRef = useRef<number | null>(null);

  const expanded = mode === "explain";
  const anchor = useMemo(() => getAnchorPosition(position, expanded, Boolean(onAskAI)), [position, expanded, onAskAI]);
  const explanatoryText = meaning?.grammaticalContext?.trim() ?? "";
  const resolvedTerm = meaning?.term ?? selectedText;
  const selectionKey = `${selectedText}\n${contextSentence}`;
  const isSelectedTextActive = currentTTSText === selectedText;
  const isSelectedTextPlaying = isSelectedTextActive && isTTSPlaying;
  const isSelectedTextLoading = isSelectedTextActive && isTTSLoading;
  const isExplainedTermActive = currentTTSText === resolvedTerm;
  const isExplainedTermPlaying = isExplainedTermActive && isTTSPlaying;
  const isExplainedTermLoading = isExplainedTermActive && isTTSLoading;

  useLayoutEffect(() => {
    if (typeof CSS === "undefined" || !("highlights" in CSS) || typeof Highlight === "undefined") return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0).cloneRange();
    if (range.collapsed) return;
    const highlight = new Highlight(range);
    CSS.highlights.set(PERSISTENT_SELECTION_HIGHLIGHT, highlight);
    return () => {
      if (CSS.highlights.get(PERSISTENT_SELECTION_HIGHLIGHT) === highlight) {
        CSS.highlights.delete(PERSISTENT_SELECTION_HIGHLIGHT);
      }
    };
  }, [selectionKey]);

  const fetchMeaning = useCallback(async (): Promise<ContextAwareMeaning | null> => {
    if (meaning) return meaning;
    if (loading) return null;
    const requestKey = selectionKey;
    latestMeaningRequestRef.current = requestKey;
    try {
      setLoading(true);
      setError(null);
      const result = readingLabSessionId
        ? await getQuickGloss({ readingLabSessionId, selectedText, contextSentence })
        : await getTermMeaning({ term: selectedText, contextSentence });
      if (latestMeaningRequestRef.current !== requestKey) return null;
      setMeaning(result);
      return result;
    } catch (err) {
      if (latestMeaningRequestRef.current !== requestKey) return null;
      console.error("Failed to get meaning:", err);
      setError("Could not explain this selection.");
      return null;
    } finally {
      if (latestMeaningRequestRef.current === requestKey) {
        setLoading(false);
      }
    }
  }, [contextSentence, getQuickGloss, getTermMeaning, loading, meaning, readingLabSessionId, selectedText, selectionKey]);

  useEffect(() => {
    latestMeaningRequestRef.current = "";
    setMode("actions");
    setMeaning(null);
    setLoading(false);
    setSaved(false);
    setError(null);
    if (closeAfterSaveTimerRef.current !== null) {
      window.clearTimeout(closeAfterSaveTimerRef.current);
      closeAfterSaveTimerRef.current = null;
    }
  }, [selectionKey]);

  useEffect(() => () => {
    if (closeAfterSaveTimerRef.current !== null) {
      window.clearTimeout(closeAfterSaveTimerRef.current);
    }
  }, []);

  const openExplain = () => {
    if (readingLabSessionId) captureReadingLabInteraction(readingLabSessionId, "gloss_open");
    setMode("explain");
    void fetchMeaning();
  };

  const handleAskAI = () => {
    if (!onAskAI) return;
    if (readingLabSessionId) captureReadingLabInteraction(readingLabSessionId, "ask_l2");
    onAskAI({ text: selectedText, context: contextSentence });
    onClose();
  };

  const handleExplanationListen = () => {
    if (!resolvedTerm || isExplainedTermLoading) return;
    if (isExplainedTermPlaying) {
      stopSelectedText();
      playSound("interaction.toggle");
      return;
    }
    playSound("interaction.confirm");
    void playSelectedText(resolvedTerm);
  };

  const handleListen = () => {
    if (isSelectedTextPlaying) {
      stopSelectedText();
      playSound("interaction.toggle");
      return;
    }
    if (isSelectedTextLoading) return;
    playSound("interaction.confirm");
    void playSelectedText(selectedText);
    if (readingLabSessionId) captureReadingLabInteraction(readingLabSessionId, "selection_listen");
  };

  const handleSave = useCallback(() => {
    if (!user?.uid || !learningProfileId || saved) return;

    setSaved(true);
    playSound("interaction.confirm");
    closeAfterSaveTimerRef.current = window.setTimeout(onClose, 450);

    void (async () => {
      try {
        const resolvedMeaning = meaning ?? await fetchMeaning();
        if (!resolvedMeaning) {
          toast.error("Term wasn’t saved. Select it to try again.");
          return;
        }
        const termMeaning = {
          translation: resolvedMeaning.translation,
          grammaticalContext: resolvedMeaning.grammaticalContext,
          contextPhrase: contextSentence,
          contextTranslation: resolvedMeaning.contextTranslation,
        };
        const result = readingLabSessionId
          ? await saveReadingLabTerm({
              readingLabSessionId,
              selectedText,
              contextSentence,
              term: resolvedMeaning.term,
              meaning: termMeaning,
            })
          : await addOrAppendMeaning({
              learningProfileId,
              term: resolvedMeaning.term,
              meaning: termMeaning,
            });

        if (readingLabSessionId) captureReadingLabInteraction(readingLabSessionId, "term_saved", {
          "term.created": result.created,
          "term.duplicate": result.duplicate,
        });
      } catch (err) {
        console.error("Failed to save term:", err);
        toast.error("Term wasn’t saved. Select it to try again.");
      }
    })();
  }, [addOrAppendMeaning, contextSentence, fetchMeaning, learningProfileId, meaning, onClose, playSound, readingLabSessionId, saveReadingLabTerm, saved, selectedText, user?.uid]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-text-selection-popover]")) return;
      onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        data-text-selection-popover
        layout
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        style={{
          left: anchor.left,
          top: anchor.top,
          bottom: anchor.bottom,
          width: expanded ? Math.min(CARD_WIDTH, window.innerWidth - EDGE_GUTTER * 2) : "auto",
        }}
        className={cn(
          "fixed z-[260] -translate-x-1/2 overflow-hidden border border-border/60 bg-card/96 text-card-foreground shadow-2xl backdrop-blur-xl",
          expanded ? "rounded-[1.75rem]" : "rounded-full",
        )}
      >
        {mode === "actions" ? (
          <motion.div layout className="flex max-w-[calc(100vw-2.25rem)] items-center gap-1.5 overflow-x-auto p-1.5">
            <button
              type="button"
              onClick={openExplain}
              className="flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]"
            >
              <Search className="size-4 text-primary" />
              Explain
            </button>
            <span className="h-7 w-px bg-border" />
            <button
              type="button"
              onClick={handleListen}
              disabled={isTTSLoading && !isSelectedTextActive}
              aria-label={isSelectedTextPlaying ? "Stop selected text" : "Listen to selected text"}
              className="flex items-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98] disabled:opacity-50"
            >
              {isSelectedTextLoading
                ? <Loader2 className="size-4 animate-spin text-primary" />
                : isSelectedTextPlaying
                  ? <VolumeX className="size-4 text-primary" />
                  : <Volume2 className="size-4 text-primary" />}
              {isSelectedTextPlaying ? "Stop" : "Listen"}
            </button>
            <span className="h-7 w-px bg-border" />
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saved || !user || !learningProfileId}
              aria-label={saved ? `${resolvedTerm} saved` : `Save ${resolvedTerm}`}
              className="flex items-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98] disabled:opacity-50"
            >
              {saved
                  ? <Check className="size-4 text-primary" />
                  : <Bookmark className="size-4 text-primary" />}
              {saved ? "Saved" : "Save"}
            </button>
            {onAskAI && (
              <>
                <span className="h-7 w-px bg-border" />
                <button
                  type="button"
                  onClick={handleAskAI}
                  className="flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]"
                >
                  <MessageCircle className="size-4 text-primary" />
                  Ask L2
                </button>
              </>
            )}
          </motion.div>
        ) : (
          <motion.div layout style={{ maxHeight: anchor.maxHeight }} className="overflow-y-auto">
            <div className="flex items-center justify-between gap-3 border-b border-border/50 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <Search className="size-4 shrink-0 text-primary" />
                <span className="truncate text-sm font-bold">{resolvedTerm}</span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {meaning && (
                  <button
                    type="button"
                    onClick={handleExplanationListen}
                    disabled={isTTSLoading && !isExplainedTermActive}
                    aria-label={isExplainedTermPlaying ? `Stop ${resolvedTerm}` : `Listen to ${resolvedTerm}`}
                    className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50"
                  >
                    {isExplainedTermLoading
                      ? <Loader2 className="size-3.5 animate-spin" />
                      : isExplainedTermPlaying
                        ? <VolumeX className="size-3.5" />
                        : <Volume2 className="size-3.5" />}
                    {isExplainedTermPlaying ? "Stop" : "Listen"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close explanation"
                  className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 px-4 py-4">
              {loading && (
                <div className="space-y-3 py-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    Explaining selection
                  </div>
                  <div className="h-8 rounded-lg bg-muted/70" />
                  <div className="h-20 rounded-2xl bg-muted/50" />
                </div>
              )}

              {error && !loading && (
                <div className="rounded-2xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              {meaning && !loading && (
                <>
                  <div>
                    <p className="text-2xl font-black leading-tight tracking-tight">{meaning.translation}</p>
                    {explanatoryText && (
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">{explanatoryText}</p>
                    )}
                  </div>

                  <div className="rounded-2xl bg-muted/45 px-4 py-3">
                    <p className="line-clamp-3 text-sm italic leading-6 text-muted-foreground">
                      &ldquo;{contextSentence}&rdquo;
                    </p>
                    {meaning.contextTranslation && (
                      <p className="mt-2 text-xs font-medium leading-5 text-muted-foreground/80">
                        → {meaning.contextTranslation}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={saved || !user || !learningProfileId}
                      className={cn(
                        "flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        saved
                          ? "bg-primary/10 text-primary"
                          : "bg-primary text-primary-foreground hover:bg-primary/90",
                        !user && "cursor-not-allowed opacity-55",
                      )}
                    >
                      {saved ? (
                        <Check className="size-4" />
                      ) : (
                        <Bookmark className="size-4" />
                      )}
                      {saved ? "Saved" : "Save"}
                    </button>
                    {onAskAI && (
                      <button
                        type="button"
                        onClick={handleAskAI}
                        className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-border/70 px-3.5 text-sm font-semibold text-primary transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      >
                        Ask L2 more <span aria-hidden="true">→</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}
