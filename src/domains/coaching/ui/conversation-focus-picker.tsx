"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Tags } from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { AddTermModal } from "@/domains/vocabulary/ui/add-term-modal";
import { termIdToDocument } from "@/domains/vocabulary/client/identifiers";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CONVERSATION_FOCUS_LIMITS } from "@/domains/coaching/policy";
import type { ConversationFocusPreview, ConversationFocusRequest } from "@/domains/coaching/model-focus";
import {
  ConversationFocusPickerFooter,
  ReadingsFocusPanel,
  TermsFocusPanel,
  type FocusKind,
  type PhraseFilter,
  type TermRow,
} from "@/domains/coaching/ui/conversation-focus-picker-panels";

const TERMS_PER_PAGE = 10;

export function ConversationFocusPicker({ open, onOpenChange, coachSessionId, learningProfileId, currentFocus }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coachSessionId: Id<"coachSessions">;
  learningProfileId: Id<"learningProfiles">;
  currentFocus?: ConversationFocusPreview | null;
}) {
  const [kind, setKind] = useState<FocusKind>("terms");
  const [phraseFilter, setPhraseFilter] = useState<PhraseFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedTerms, setSelectedTerms] = useState<Map<Id<"terms">, TermRow>>(new Map());
  const [selectedReading, setSelectedReading] = useState<{ id: Id<"digestItems">; title: string } | null>(null);
  const [termPage, setTermPage] = useState(1);
  const [termModalOpen, setTermModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingReplacement, setPendingReplacement] = useState<ConversationFocusRequest | null>(null);
  const [returnFocusToTerm, setReturnFocusToTerm] = useState(false);
  const termAddButtonRef = useRef<HTMLButtonElement>(null);
  const setFocus = useMutation(api.domains.coaching.interface.setConversationFocus);
  const pickerVisible = open && !termModalOpen;
  const termsActive = pickerVisible && !pendingReplacement && kind === "terms";
  const readingsActive = pickerVisible && !pendingReplacement && kind === "reading";
  const terms = useQuery(
    api.domains.vocabulary.interface.list,
    termsActive ? {
      learningProfileId,
      favoriteOnly: false,
      catalogOnly: phraseFilter === "everyday",
      label: phraseFilter.startsWith("label:") ? phraseFilter.slice(6) : undefined,
      sortBy: "createdAt",
      sortDir: "desc",
    } : "skip",
  );
  const availableLabels = useQuery(
    api.domains.vocabulary.interface.listLabels,
    termsActive ? { learningProfileId } : "skip",
  );
  const readings = useQuery(
    api.domains.reading.interface.list,
    readingsActive ? { learningProfileId, filter: "all" } : "skip",
  );

  useEffect(() => {
    if (!open || currentFocus?.status !== "active") return;
    setKind(currentFocus.kind === "reading" ? "reading" : "terms");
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

  const filteredTerms = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return terms;
    return terms?.filter((term) => term.termLower.includes(query) || term.meanings.some((meaning) => meaning.translation.toLowerCase().includes(query)));
  }, [search, terms]);
  const termPageCount = Math.max(1, Math.ceil((filteredTerms?.length ?? 0) / TERMS_PER_PAGE));
  const paginatedTerms = useMemo(
    () => filteredTerms?.slice((termPage - 1) * TERMS_PER_PAGE, termPage * TERMS_PER_PAGE),
    [filteredTerms, termPage],
  );
  const filteredReadings = useMemo(() => (readings ?? []).filter((item) => {
    if (!search.trim()) return true;
    return item.title.toLowerCase().includes(search.trim().toLowerCase());
  }), [readings, search]);
  const selectedReadingDoc = readings?.find((reading) => reading._id === selectedReading?.id);
  const selectedReadingTitle = selectedReading?.title ?? null;

  useEffect(() => {
    if (!selectedReadingDoc || selectedReading?.title === selectedReadingDoc.title) return;
    setSelectedReading({ id: selectedReadingDoc._id, title: selectedReadingDoc.title });
  }, [selectedReading, selectedReadingDoc]);

  useEffect(() => {
    setTermPage(1);
  }, [search]);

  useEffect(() => {
    if (termPage <= termPageCount) return;
    setTermPage(termPageCount);
  }, [termPage, termPageCount]);

  useEffect(() => {
    if (!pickerVisible || !returnFocusToTerm) return;
    const frame = window.requestAnimationFrame(() => {
      termAddButtonRef.current?.focus();
      setReturnFocusToTerm(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pickerVisible, returnFocusToTerm]);

  const resetPicker = () => {
    setKind("terms");
    setPhraseFilter("all");
    setSearch("");
    setSelectedTerms(new Map());
    setSelectedReading(null);
    setTermPage(1);
    setPendingReplacement(null);
    setReturnFocusToTerm(false);
  };
  const closePicker = () => {
    onOpenChange(false);
    resetPicker();
  };
  const persistFocus = async (focus: ConversationFocusRequest) => {
    setSaving(true);
    try {
      await setFocus({ coachSessionId, focus });
      toast.success(focus.kind === "terms" ? "Phrases are in this talk" : "Reading is in this talk");
      closePicker();
    } catch (error) {
      console.error("Could not set conversation focus", error);
      toast.error(error instanceof Error ? error.message : "Could not bring this into the conversation");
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
      else toast.info(`Choose up to ${CONVERSATION_FOCUS_LIMITS.maxTerms} phrases.`);
      return next;
    });
  };
  const selectedTermIds = Array.from(selectedTerms.keys());
  const primaryDisabled = saving || (kind === "terms" ? selectedTermIds.length === 0 : !selectedReading);
  const phraseFilters: Array<{ id: PhraseFilter; label: string }> = [
    { id: "all", label: "All" },
    { id: "everyday", label: "Everyday 1000" },
    ...(availableLabels ?? []).map((label) => ({ id: `label:${label}` as const, label })),
  ];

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
                <DialogTitle className="text-xl tracking-[-0.015em]">Bring into this talk</DialogTitle>
                <DialogDescription>You keep speaking. L2 keeps this language in mind.</DialogDescription>
              </DialogHeader>
              <TabsList className="mt-4 grid w-full grid-cols-2">
                <TabsTrigger value="terms" disabled={Boolean(pendingReplacement)}><Tags />Phrases</TabsTrigger>
                <TabsTrigger value="reading" disabled={Boolean(pendingReplacement)}><BookOpen />Reading</TabsTrigger>
              </TabsList>
            </div>

            {pendingReplacement ? (
              <div className="grid min-h-0 flex-1 place-items-center px-6 text-center" aria-live="polite">
                <div className="max-w-sm">
                  <p className="text-lg font-semibold">Replace what’s in this talk?</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Your messages stay. L2 will use the new language from your next turn.</p>
                </div>
              </div>
            ) : (
              <>
                <TabsContent value="terms" className="m-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
                  <TermsFocusPanel
                    search={search}
                    onSearchChange={setSearch}
                    filter={phraseFilter}
                    filters={phraseFilters}
                    onFilterChange={(next) => {
                      setPhraseFilter(next);
                      setTermPage(1);
                    }}
                    terms={paginatedTerms}
                    page={termPage}
                    pageCount={termPageCount}
                    totalTerms={filteredTerms?.length}
                    onPageChange={setTermPage}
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
                    readings={readings === undefined ? undefined : filteredReadings}
                    selectedId={selectedReading?.id ?? null}
                    onSelect={(reading) => setSelectedReading({ id: reading._id, title: reading.title })}
                  />
                </TabsContent>
              </>
            )}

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
                if (kind === "terms") apply({ kind: "terms", source: "composer", termIds: selectedTermIds });
                else if (kind === "reading" && selectedReading) apply({ kind: "reading", source: "composer", readingId: selectedReading.id });
              }}
            />
          </Tabs>
        </DialogContent>
      </Dialog>

      <AddTermModal
        open={termModalOpen}
        onOpenChange={(next) => {
          setTermModalOpen(next);
          if (!next) setReturnFocusToTerm(true);
        }}
        trigger={null}
        onTermAdded={(term) => {
          const row: TermRow = { _id: termIdToDocument(term.id), term: term.term, meanings: term.meanings };
          setSelectedTerms((current) => current.size >= CONVERSATION_FOCUS_LIMITS.maxTerms
            ? current
            : new Map(current).set(row._id, row));
        }}
      />
    </>
  );
}
