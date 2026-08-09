"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bookmark, Check, Loader2, MessageCircle, Search, X } from "lucide-react";
import { toast } from "sonner";
import { useAction, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { cn } from "@/lib/utils";
import type { ContextAwareMeaning } from "@/domains/reading/model";
import type { Id } from "../../../../convex/_generated/dataModel";
import { captureReadingLabInteraction } from "@/domains/reading/client/reading-lab-observability";

interface ReadingSelectionPopoverProps {
  selectedText: string;
  contextSentence: string;
  position: { x: number; y: number };
  onClose: () => void;
  onAskAI?: (selection: { text: string; context: string }) => void;
  showAskAI?: boolean;
  readingLabSessionId?: Id<"readingLabPieces">;
}

type PopoverMode = "actions" | "explain";

const CARD_WIDTH = 390;
const EDGE_GUTTER = 18;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getAnchorPosition(position: { x: number; y: number }, expanded: boolean) {
  if (typeof window === "undefined") return { left: position.x, top: position.y };

  const width = expanded ? Math.min(CARD_WIDTH, window.innerWidth - EDGE_GUTTER * 2) : 260;
  const left = clamp(position.x, EDGE_GUTTER + width / 2, window.innerWidth - EDGE_GUTTER - width / 2);
  const desiredTop = expanded ? position.y + 18 : position.y - 18;
  const top = expanded
    ? clamp(desiredTop, 88, window.innerHeight - 440)
    : clamp(desiredTop, 88, window.innerHeight - 150);

  return { left, top };
}

export function ReadingSelectionPopover({
  selectedText,
  contextSentence,
  position,
  onClose,
  onAskAI,
  showAskAI = true,
  readingLabSessionId,
}: ReadingSelectionPopoverProps) {
  const { user } = useAuth();
  const { learningProfileId } = useLanguage();
  const { playSound } = useSoundEffects();
  const getTermMeaning = useAction(api.platform.ai.interface.getTermMeaning);
  const getQuickGloss = useAction(api.domains.reading.gloss_actions_interface.getQuickGloss);
  const addOrAppendMeaning = useMutation(api.domains.vocabulary.interface.addOrAppendMeaning);
  const saveReadingLabTerm = useMutation(api.domains.reading.gloss_interface.saveTerm);

  const [mode, setMode] = useState<PopoverMode>("actions");
  const [meaning, setMeaning] = useState<ContextAwareMeaning | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestMeaningRequestRef = useRef("");

  const expanded = mode === "explain";
  const anchor = useMemo(() => getAnchorPosition(position, expanded), [position, expanded]);
  const explanatoryText = meaning?.grammaticalContext?.trim() ?? "";
  const resolvedTerm = meaning?.term ?? selectedText;
  const selectionKey = `${selectedText}\n${contextSentence}`;

  const fetchMeaning = useCallback(async () => {
    if (meaning || loading) return;
    const requestKey = selectionKey;
    latestMeaningRequestRef.current = requestKey;
    try {
      setLoading(true);
      setError(null);
      const result = readingLabSessionId
        ? await getQuickGloss({ readingLabSessionId, selectedText, contextSentence })
        : await getTermMeaning({ term: selectedText, contextSentence });
      if (latestMeaningRequestRef.current !== requestKey) return;
      setMeaning(result);
    } catch (err) {
      if (latestMeaningRequestRef.current !== requestKey) return;
      console.error("Failed to get meaning:", err);
      setError("Could not explain this selection.");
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
    setSaving(false);
    setSaved(false);
    setError(null);
  }, [selectionKey]);

  const openExplain = () => {
    if (readingLabSessionId) captureReadingLabInteraction(readingLabSessionId, "gloss_open");
    setMode("explain");
    void fetchMeaning();
  };

  const handleAskAI = () => {
    if (onAskAI) {
      if (readingLabSessionId) captureReadingLabInteraction(readingLabSessionId, "ask_l2");
      onAskAI({ text: selectedText, context: contextSentence });
      onClose();
      return;
    }
    toast.info("Ask AI is coming next.");
  };

  const handleSave = useCallback(async () => {
    if (!user?.uid || !meaning || !learningProfileId) return;

    setSaving(true);
    try {
      const termMeaning = {
          translation: meaning.translation,
          grammaticalContext: meaning.grammaticalContext,
          contextPhrase: contextSentence,
          contextTranslation: meaning.contextTranslation,
      };
      const result = readingLabSessionId
        ? await saveReadingLabTerm({
            readingLabSessionId,
            selectedText,
            contextSentence,
            term: meaning.term,
            meaning: termMeaning,
          })
        : await addOrAppendMeaning({
            learningProfileId,
            term: meaning.term,
            meaning: termMeaning,
          });

      if (result.duplicate) {
        toast.info("This context already saved for this term");
      } else if (result.created) {
        toast.success("Term saved to library");
      } else {
        toast.success("New meaning added to existing term");
      }

      setSaved(true);
      playSound("interaction.confirm");
      if (readingLabSessionId) captureReadingLabInteraction(readingLabSessionId, "term_saved", {
        "term.created": result.created,
        "term.duplicate": result.duplicate,
      });
      setTimeout(onClose, 700);
    } catch (err) {
      console.error("Failed to save term:", err);
      toast.error("Failed to save term");
    } finally {
      setSaving(false);
    }
  }, [addOrAppendMeaning, contextSentence, learningProfileId, meaning, onClose, playSound, readingLabSessionId, saveReadingLabTerm, selectedText, user?.uid]);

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
          width: expanded ? Math.min(CARD_WIDTH, window.innerWidth - EDGE_GUTTER * 2) : "auto",
        }}
        className={cn(
          "fixed z-[260] -translate-x-1/2 overflow-hidden border border-border/60 bg-card/96 text-card-foreground shadow-2xl backdrop-blur-xl",
          expanded ? "rounded-[1.75rem]" : "rounded-full",
        )}
      >
        {mode === "actions" ? (
          <motion.div layout className="flex items-center gap-1.5 p-1.5">
            <button
              type="button"
              onClick={openExplain}
              className="flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]"
            >
              <Search className="size-4 text-primary" />
              Explain
            </button>
            {showAskAI && (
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
          <motion.div layout className="max-h-[min(28rem,calc(100vh-8rem))] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 border-b border-border/50 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <Search className="size-4 shrink-0 text-primary" />
                <span className="truncate text-sm font-bold">{resolvedTerm}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close explanation"
                className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <X className="size-4" />
              </button>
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
                      onClick={handleSave}
                      disabled={saving || saved || !user}
                      className={cn(
                        "flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        saved
                          ? "bg-primary/10 text-primary"
                          : "bg-primary text-primary-foreground hover:bg-primary/90",
                        (saving || !user) && "cursor-not-allowed opacity-55",
                      )}
                    >
                      {saving ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : saved ? (
                        <Check className="size-4" />
                      ) : (
                        <Bookmark className="size-4" />
                      )}
                      {saving ? "Saving" : saved ? "Saved" : "Save"}
                    </button>
                    {showAskAI && (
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
