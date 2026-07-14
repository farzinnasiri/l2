"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Tags } from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { AddTermModal } from "@/components/add-term-modal";
import { AddReadingDialog } from "@/components/digest/add-reading-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CONVERSATION_FOCUS_LIMITS } from "@/constants/conversation-focus";
import type { ConversationFocusPreview, ConversationFocusRequest } from "@/types/conversation-focus";
import {
  ConversationFocusPickerFooter,
  ReadingsFocusPanel,
  TermsFocusPanel,
  type FocusKind,
  type ReadingSourceFilter,
  type ReadingStatusFilter,
  type TermRow,
} from "@/components/chat/conversation-focus-picker-panels";

type Language = "it" | "de" | "es";
type DigestQueryFilter = "all" | "imports" | "bookmarked" | "archived";

export function ConversationFocusPicker({ open, onOpenChange, sessionId, language, currentFocus, userId, onApplied }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: Id<"chatSessions">;
  language: Language;
  currentFocus?: ConversationFocusPreview | null;
  userId: string;
  onApplied?: () => void;
}) {
  const [kind, setKind] = useState<FocusKind>("terms");
  const [search, setSearch] = useState("");
  const [selectedTerms, setSelectedTerms] = useState<Map<Id<"terms">, TermRow>>(new Map());
  const [selectedReading, setSelectedReading] = useState<{ id: Id<"digestItems">; title: string } | null>(null);
  const [readingSourceFilter, setReadingSourceFilter] = useState<ReadingSourceFilter>("recent");
  const [readingStatusFilter, setReadingStatusFilter] = useState<ReadingStatusFilter>("all");
  const [termModalOpen, setTermModalOpen] = useState(false);
  const [readingModalOpen, setReadingModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingReplacement, setPendingReplacement] = useState<ConversationFocusRequest | null>(null);
  const [returnFocusTo, setReturnFocusTo] = useState<FocusKind | null>(null);
  const termAddButtonRef = useRef<HTMLButtonElement>(null);
  const readingAddButtonRef = useRef<HTMLButtonElement>(null);
  const setFocus = useMutation(api.chat.setConversationFocus);
  const pickerVisible = open && !termModalOpen && !readingModalOpen;
  const termsActive = pickerVisible && !pendingReplacement && kind === "terms";
  const readingsActive = pickerVisible && !pendingReplacement && kind === "reading";
  const digestQueryFilter: DigestQueryFilter = readingStatusFilter === "bookmarked"
      ? "bookmarked"
      : readingStatusFilter === "complete"
        ? "archived"
        : readingSourceFilter === "imports" ? "imports" : "all";
  const suggested = useQuery(
    api.practice.selectSessionTerms,
    termsActive ? { language, sessionSize: 5, mode: "smart" } : "skip",
  );
  const terms = useQuery(
    api.terms.list,
    termsActive ? { language, sortBy: "createdAt", sortDir: "desc" } : "skip",
  );
  const readings = useQuery(
    api.digest.list,
    readingsActive ? { filter: digestQueryFilter } : "skip",
  );

  useEffect(() => {
    if (!open || currentFocus?.status !== "active") return;
    setKind(currentFocus.kind);
    if (currentFocus.kind === "terms") {
      setSelectedTerms(new Map(currentFocus.terms.map((term) => [term.id, {
        _id: term.id,
        term: term.term,
        meanings: term.translations.map((translation) => ({ translation })),
      }])));
    } else {
      setSelectedReading({ id: currentFocus.readingId, title: currentFocus.title });
    }
  }, [currentFocus, open]);

  const suggestedIds = useMemo(
    () => new Set((suggested?.terms ?? []).map((term) => term._id)),
    [suggested],
  );
  const libraryTerms = useMemo(
    () => (terms ?? []).filter((term) => {
      const query = search.trim().toLowerCase();
      if (query && !term.term.toLowerCase().includes(query) && !term.meanings.some((meaning) => meaning.translation.toLowerCase().includes(query))) return false;
      return Boolean(query) || !suggestedIds.has(term._id);
    }),
    [search, suggestedIds, terms],
  );
  const filteredReadings = useMemo(() => (readings ?? []).filter((item) => {
    if (search.trim() && !item.title.toLowerCase().includes(search.trim().toLowerCase())) return false;
    if (readingSourceFilter === "daily") return item.origin !== "imported";
    if (readingSourceFilter === "imports") return item.origin === "imported";
    return true;
  }), [readingSourceFilter, readings, search]);
  const selectedReadingDoc = readings?.find((reading) => reading._id === selectedReading?.id);
  const selectedReadingTitle = selectedReading?.title ?? null;

  useEffect(() => {
    if (!selectedReadingDoc || selectedReading?.title === selectedReadingDoc.title) return;
    setSelectedReading({ id: selectedReadingDoc._id, title: selectedReadingDoc.title });
  }, [selectedReading, selectedReadingDoc]);

  useEffect(() => {
    if (!pickerVisible || !returnFocusTo) return;
    const frame = window.requestAnimationFrame(() => {
      (returnFocusTo === "terms" ? termAddButtonRef : readingAddButtonRef).current?.focus();
      setReturnFocusTo(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pickerVisible, returnFocusTo]);

  const resetPicker = () => {
    setKind("terms");
    setSearch("");
    setSelectedTerms(new Map());
    setSelectedReading(null);
    setReadingSourceFilter("recent");
    setReadingStatusFilter("all");
    setPendingReplacement(null);
    setReturnFocusTo(null);
  };
  const closePicker = () => {
    onOpenChange(false);
    resetPicker();
  };
  const persistFocus = async (focus: ConversationFocusRequest) => {
    setSaving(true);
    try {
      await setFocus({ sessionId, focus });
      toast.success(focus.kind === "terms" ? "Terms brought into chat" : "Reading brought into chat");
      closePicker();
      onApplied?.();
    } catch (error) {
      console.error("Could not set conversation focus", error);
      toast.error(error instanceof Error ? error.message : "Could not bring this into chat");
    } finally {
      setSaving(false);
    }
  };
  const apply = (focus: ConversationFocusRequest) => {
    if (currentFocus?.status === "active" && currentFocus.kind !== focus.kind) {
      setPendingReplacement(focus);
      return;
    }
    void persistFocus(focus);
  };
  const changeKind = (next: string) => {
    setKind(next as FocusKind);
    setSearch("");
    setPendingReplacement(null);
  };
  const toggleTerm = (term: TermRow) => {
    setSelectedTerms((current) => {
      const next = new Map(current);
      if (next.has(term._id)) next.delete(term._id);
      else if (next.size < CONVERSATION_FOCUS_LIMITS.maxTerms) next.set(term._id, term);
      else toast.info(`Choose up to ${CONVERSATION_FOCUS_LIMITS.maxTerms} terms.`);
      return next;
    });
  };
  const selectedTermIds = Array.from(selectedTerms.keys());
  const primaryDisabled = saving || (kind === "terms" ? selectedTermIds.length === 0 : !selectedReading);

  return (
    <>
      <Dialog open={pickerVisible} onOpenChange={(next) => { if (!next && pickerVisible) closePicker(); }}>
        <DialogContent
          overlayClassName="z-[100] bg-foreground/40"
          className="inset-0 z-[101] flex h-[100dvh] max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 shadow-xl md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(78dvh,42rem)] md:max-h-[42rem] md:max-w-xl md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:border"
        >
          <Tabs value={kind} onValueChange={changeKind} className="min-h-0 flex-1 gap-0">
            <div className="shrink-0 border-b px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
              <DialogHeader className="gap-1 pr-12 text-left">
                <DialogTitle className="text-xl tracking-[-0.015em]">Bring into chat</DialogTitle>
                <DialogDescription>Choose material for this conversation.</DialogDescription>
              </DialogHeader>
              <TabsList className="mt-4 grid w-full grid-cols-2">
                <TabsTrigger value="terms" disabled={Boolean(pendingReplacement)}><Tags />Saved terms</TabsTrigger>
                <TabsTrigger value="reading" disabled={Boolean(pendingReplacement)}><BookOpen />Readings</TabsTrigger>
              </TabsList>
            </div>

            {pendingReplacement ? (
              <div className="grid min-h-0 flex-1 place-items-center px-6 text-center" aria-live="polite">
                <div className="max-w-sm">
                  <p className="text-lg font-semibold">Replace the current focus?</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Your messages stay. L2 will use the new material from your next turn.</p>
                </div>
              </div>
            ) : <><TabsContent value="terms" className="m-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
              <TermsFocusPanel
                search={search}
                onSearchChange={setSearch}
                suggested={suggested?.terms}
                terms={terms === undefined ? undefined : libraryTerms}
                selected={selectedTerms}
                onToggle={toggleTerm}
                onAdd={() => setTermModalOpen(true)}
                addButtonRef={termAddButtonRef}
              />
            </TabsContent>

            <TabsContent value="reading" className="m-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
              <ReadingsFocusPanel
                search={search}
                onSearchChange={setSearch}
                sourceFilter={readingSourceFilter}
                statusFilter={readingStatusFilter}
                onSourceFilterChange={setReadingSourceFilter}
                onStatusFilterChange={setReadingStatusFilter}
                readings={readings === undefined ? undefined : filteredReadings}
                selectedId={selectedReading?.id ?? null}
                onSelect={(reading) => setSelectedReading({ id: reading._id, title: reading.title })}
                onAdd={() => setReadingModalOpen(true)}
                addButtonRef={readingAddButtonRef}
              />
            </TabsContent></>}

            <ConversationFocusPickerFooter
              kind={kind}
              selectedTermCount={selectedTermIds.length}
              selectedReadingTitle={selectedReadingTitle}
              disabled={primaryDisabled}
              saving={saving}
              pendingReplacement={pendingReplacement}
              onCancelReplacement={() => setPendingReplacement(null)}
              onConfirmReplacement={() => pendingReplacement && void persistFocus(pendingReplacement)}
              onApply={() => {
                if (kind === "terms") apply({ kind: "terms", source: "composer", language, termIds: selectedTermIds });
                else if (selectedReading) apply({ kind: "reading", source: "composer", language, readingId: selectedReading.id });
              }}
            />
          </Tabs>
        </DialogContent>
      </Dialog>

      <AddTermModal
        uid={userId}
        languageOverride={language}
        open={termModalOpen}
        onOpenChange={(next) => {
          setTermModalOpen(next);
          if (!next) setReturnFocusTo("terms");
        }}
        trigger={null}
        onTermAdded={(term) => {
          const row: TermRow = { _id: term.id as Id<"terms">, term: term.term, meanings: term.meanings };
          setSelectedTerms((current) => current.size >= CONVERSATION_FOCUS_LIMITS.maxTerms
            ? current
            : new Map(current).set(row._id, row));
        }}
      />
      <AddReadingDialog
        open={readingModalOpen}
        onOpenChange={(next) => {
          setReadingModalOpen(next);
          if (!next) setReturnFocusTo("reading");
        }}
        trigger={null}
        onImported={(readingId) => {
          const id = readingId as Id<"digestItems">;
          setReadingModalOpen(false);
          setKind("reading");
          setReadingSourceFilter("imports");
          setReadingStatusFilter("all");
          setSearch("");
          setSelectedReading({ id, title: "New reading" });
          apply({ kind: "reading", source: "composer", language, readingId: id });
        }}
      />
    </>
  );
}
