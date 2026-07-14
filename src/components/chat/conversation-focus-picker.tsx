"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  Clock3,
  Plus,
  Search,
  Tags,
} from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AddTermModal } from "@/components/add-term-modal";
import { AddReadingDialog } from "@/components/digest/add-reading-dialog";
import { CONVERSATION_FOCUS_LIMITS } from "@/constants/conversation-focus";
import type { ConversationFocusPreview, ConversationFocusRequest } from "@/types/conversation-focus";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Language = "it" | "de" | "es";
type Kind = "terms" | "reading";
type ReadingFilter = "recent" | "daily" | "imports" | "bookmarked" | "complete";
type TermRow = { _id: Id<"terms">; term: string; meanings: Array<{ translation: string }> };

const readingFilters: Array<{ id: ReadingFilter; label: string }> = [
  { id: "recent", label: "Recent" },
  { id: "daily", label: "Daily Digest" },
  { id: "imports", label: "My reads" },
  { id: "bookmarked", label: "Bookmarked" },
  { id: "complete", label: "Finished" },
];

export function ConversationFocusPicker({ open, onOpenChange, sessionId, language, currentFocus, userId, onApplied }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: Id<"chatSessions">;
  language: Language;
  currentFocus?: ConversationFocusPreview | null;
  userId: string;
  onApplied?: () => void;
}) {
  const [kind, setKind] = useState<Kind | null>(null);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Id<"terms">[]>([]);
  const [selectedReadingId, setSelectedReadingId] = useState<Id<"digestItems"> | null>(null);
  const [readingFilter, setReadingFilter] = useState<ReadingFilter>("recent");
  const [termModalOpen, setTermModalOpen] = useState(false);
  const [readingModalOpen, setReadingModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingReplacement, setPendingReplacement] = useState<ConversationFocusRequest | null>(null);
  const setFocus = useMutation(api.chat.setConversationFocus);
  const suggested = useQuery(api.practice.selectSessionTerms, { language, sessionSize: 5, mode: "smart" });
  const terms = useQuery(api.terms.list, { language, search, sortBy: "createdAt", sortDir: "desc" });
  const readings = useQuery(api.digest.list, { filter: "all" });

  useEffect(() => {
    if (!open || currentFocus?.status !== "active") return;
    if (currentFocus.kind === "terms") setSelectedIds(currentFocus.terms.map((term) => term.id));
    if (currentFocus.kind === "reading") setSelectedReadingId(currentFocus.readingId);
  }, [currentFocus, open]);

  const suggestedIds = useMemo(
    () => new Set((suggested?.terms ?? []).map((term) => term._id)),
    [suggested],
  );
  const allTerms = useMemo(
    () => (terms ?? []).filter((term) => search.trim() || !suggestedIds.has(term._id)),
    [search, suggestedIds, terms],
  );
  const selectedTerms = useMemo(() => {
    const byId = new Map<string, TermRow>();
    for (const term of [...(suggested?.terms ?? []), ...(terms ?? [])]) byId.set(term._id, term);
    return selectedIds.map((id) => byId.get(id)).filter((term): term is TermRow => Boolean(term));
  }, [selectedIds, suggested, terms]);
  const filteredReadings = useMemo(() => (readings ?? []).filter((item) => {
    const matchesSearch = !search.trim() || item.title.toLowerCase().includes(search.trim().toLowerCase());
    if (!matchesSearch) return false;
    if (readingFilter === "daily") return item.origin !== "imported";
    if (readingFilter === "imports") return item.origin === "imported";
    if (readingFilter === "bookmarked") return item.isBookmarked;
    if (readingFilter === "complete") return item.status === "complete";
    return true;
  }), [readingFilter, readings, search]);

  const resetPicker = () => {
    setKind(null);
    setSearch("");
    setSelectedIds([]);
    setSelectedReadingId(null);
    setReadingFilter("recent");
  };
  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) resetPicker();
  };
  const persistFocus = async (focus: ConversationFocusRequest) => {
    setSaving(true);
    try {
      await setFocus({ sessionId, focus });
      toast.success(focus.kind === "terms" ? "Terms brought into chat" : "Reading brought into chat");
      handleOpenChange(false);
      onApplied?.();
    } catch (error) {
      console.error("Could not set conversation focus", error);
      toast.error(error instanceof Error ? error.message : "Could not bring this into chat");
    } finally {
      setSaving(false);
    }
  };
  const apply = async (focus: ConversationFocusRequest) => {
    if (currentFocus?.status === "active" && currentFocus.kind !== focus.kind) {
      setPendingReplacement(focus);
      return;
    }
    await persistFocus(focus);
  };
  const toggleTerm = (id: Id<"terms">) => {
    if (!selectedIds.includes(id) && selectedIds.length >= CONVERSATION_FOCUS_LIMITS.maxTerms) {
      toast.info(`Choose up to ${CONVERSATION_FOCUS_LIMITS.maxTerms} terms.`);
      return;
    }
    setSelectedIds((current) => current.includes(id)
      ? current.filter((selected) => selected !== id)
      : [...current, id]);
  };
  const goBack = () => {
    setKind(null);
    setSearch("");
  };
  const selectedReading = readings?.find((reading) => reading._id === selectedReadingId);

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          overlayClassName="z-[100] bg-foreground/40"
          className={cn(
            "bottom-0 top-auto z-[101] flex max-h-[calc(100dvh-0.75rem)] w-full max-w-none translate-y-0 flex-col gap-0 overflow-hidden rounded-b-none rounded-t-[1.25rem] border-x-0 border-b-0 p-0 shadow-xl sm:bottom-auto sm:top-1/2 sm:max-w-2xl sm:-translate-y-1/2 sm:rounded-2xl sm:border",
            kind ? "h-[min(86dvh,44rem)] sm:h-[min(76dvh,40rem)]" : "h-auto",
          )}
        >
          <PickerHeader kind={kind} onBack={goBack} />

          {!kind ? (
            <FocusKindChooser onChoose={setKind} />
          ) : kind === "terms" ? (
            <>
              <div className="border-b px-5 py-3 sm:px-7">
                <SearchField value={search} onChange={setSearch} placeholder="Search your saved terms" />
                <SelectedTermTray terms={selectedTerms} count={selectedIds.length} onRemove={toggleTerm} />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:grid sm:grid-cols-[0.85fr_1.15fr] sm:gap-5 sm:px-7 sm:py-5">
                {!search && (
                  <TermSection title="Suggested for this conversation" hint="A smart mix from your library">
                    {suggested === undefined ? <LoadingRows /> : <TermRows terms={suggested.terms} selected={selectedIds} onToggle={toggleTerm} />}
                  </TermSection>
                )}
                <TermSection title={search ? "Search results" : "More from your library"} hint={search ? undefined : "Recently saved"} className={cn(!search && "mt-6 sm:mt-0")}>
                  {terms === undefined ? <LoadingRows /> : <TermRows terms={allTerms} selected={selectedIds} onToggle={toggleTerm} emptyLabel={search ? "No terms match your search." : "No more saved terms yet."} />}
                </TermSection>
              </div>
              <PickerFooter
                secondaryLabel="Add a term"
                onSecondary={() => setTermModalOpen(true)}
                primaryLabel={selectedIds.length === 1 ? "Bring term into chat" : `Bring ${selectedIds.length || "terms"} into chat`}
                primaryDisabled={!selectedIds.length || saving}
                onPrimary={() => void apply({ kind: "terms", source: "composer", language, termIds: selectedIds })}
              />
            </>
          ) : (
            <>
              <div className="space-y-3 border-b px-5 py-3 sm:px-7">
                <SearchField value={search} onChange={setSearch} placeholder="Search your readings" />
                <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Reading filters">
                  {readingFilters.map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      aria-pressed={readingFilter === filter.id}
                      onClick={() => setReadingFilter(filter.id)}
                      className={cn(
                        "h-11 shrink-0 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        readingFilter === filter.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-7 sm:py-5">
                <div className="space-y-1.5" role="listbox" aria-label="Readings" aria-busy={readings === undefined}>
                  {readings === undefined ? <LoadingRows /> : filteredReadings.map((item) => (
                    <ReadingRow
                      key={item._id}
                      item={item}
                      selected={selectedReadingId === item._id}
                      onSelect={() => setSelectedReadingId(item._id)}
                    />
                  ))}
                  {!filteredReadings.length && <EmptyList label={search ? "No readings match your search." : "No readings in this view yet."} />}
                </div>
              </div>
              <PickerFooter
                secondaryLabel="Add a reading"
                onSecondary={() => setReadingModalOpen(true)}
                primaryLabel={selectedReading ? "Bring reading into chat" : "Choose a reading"}
                primaryDisabled={!selectedReadingId || saving}
                onPrimary={() => selectedReadingId && void apply({ kind: "reading", source: "composer", language, readingId: selectedReadingId })}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
      <AddTermModal uid={userId} open={termModalOpen} onOpenChange={setTermModalOpen} trigger={null} onTermAdded={(term) => {
        const id = term.id as Id<"terms">;
        setSelectedIds((current) => current.includes(id) || current.length >= CONVERSATION_FOCUS_LIMITS.maxTerms ? current : [...current, id]);
      }} />
      <AddReadingDialog open={readingModalOpen} onOpenChange={setReadingModalOpen} trigger={null} onImported={(readingId) => void apply({ kind: "reading", source: "composer", language, readingId: readingId as Id<"digestItems"> })} />
      <AlertDialog open={Boolean(pendingReplacement)} onOpenChange={(next) => { if (!next) setPendingReplacement(null); }}>
        <AlertDialogContent className="z-[120]">
          <AlertDialogHeader><AlertDialogTitle>Replace conversation focus?</AlertDialogTitle><AlertDialogDescription>The conversation will keep its messages, but L2 will use the new material from your next turn onward.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Keep current focus</AlertDialogCancel><AlertDialogAction onClick={() => { const focus = pendingReplacement; setPendingReplacement(null); if (focus) void persistFocus(focus); }}>Replace focus</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function PickerHeader({ kind, onBack }: { kind: Kind | null; onBack: () => void }) {
  return (
    <div className="shrink-0 border-b px-5 pb-4 pt-5 sm:px-6 sm:pb-5 sm:pt-6">
      {kind && (
        <button type="button" onClick={onBack} className="mb-3 inline-flex h-8 items-center gap-1.5 rounded-md pr-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
          <ArrowLeft className="size-4" />
          Back
        </button>
      )}
      <DialogHeader className="gap-1 pr-8 text-left">
        <DialogTitle className="text-xl leading-tight tracking-[-0.015em] sm:text-2xl">
          {kind === "terms" ? "Choose saved terms" : kind === "reading" ? "Choose a reading" : "Bring into chat"}
        </DialogTitle>
        <DialogDescription className="max-w-xl text-sm leading-relaxed">
          {kind === "terms" ? "Select up to five. L2 will help you understand and use them naturally." : kind === "reading" ? "Pick one to discuss with L2." : "Choose something you want to explore with L2."}
        </DialogDescription>
      </DialogHeader>
    </div>
  );
}

function FocusKindChooser({ onChoose }: { onChoose: (kind: Kind) => void }) {
  return (
    <div className="min-h-0 flex-1 divide-y overflow-y-auto px-5 py-2 sm:px-6 sm:py-3">
      <FocusKindButton
        icon={Tags}
        title="Saved terms"
        description="Choose one to five terms"
        onClick={() => onChoose("terms")}
      />
      <FocusKindButton
        icon={BookOpen}
        title="A reading"
        description="Daily Digest or one of your reads"
        onClick={() => onChoose("reading")}
      />
    </div>
  );
}

function FocusKindButton({ icon: Icon, title, description, onClick }: {
  icon: typeof Tags;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="group flex min-h-[5.75rem] w-full items-center gap-4 px-1 py-4 text-left transition-colors hover:text-primary active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 sm:px-2">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary"><Icon className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <strong className="block text-[15px] font-semibold text-foreground">{title}</strong>
        <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
      </span>
      <span className="text-lg text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden>→</span>
    </button>
  );
}

function SearchField({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <div className="relative"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="h-11 rounded-lg border-border/80 bg-background pl-10 shadow-none" /></div>;
}

function SelectedTermTray({ terms, count, onRemove }: { terms: TermRow[]; count: number; onRemove: (id: Id<"terms">) => void }) {
  return (
    <div className="mt-3 flex min-h-8 items-center gap-2">
      <span className={cn("shrink-0 text-xs font-semibold", count ? "text-primary" : "text-muted-foreground")}>{count} of {CONVERSATION_FOCUS_LIMITS.maxTerms}</span>
      <div className="flex min-w-0 gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {terms.map((term) => <button key={term._id} type="button" onClick={() => onRemove(term._id)} aria-label={`Remove ${term.term}`} className="relative h-8 shrink-0 rounded-full border border-primary/20 px-2.5 text-xs font-medium text-primary after:absolute after:-inset-y-1.5 after:inset-x-0 hover:bg-primary/5">{term.term} <span aria-hidden>×</span></button>)}
        {!count && <span className="text-xs text-muted-foreground">Select the terms you want L2 to notice.</span>}
      </div>
    </div>
  );
}

function TermSection({ title, hint, className, children }: { title: string; hint?: string; className?: string; children: React.ReactNode }) {
  return <section className={className}><div className="mb-2 flex items-baseline justify-between gap-2 px-2"><h3 className="text-xs font-bold uppercase tracking-[0.1em] text-foreground">{title}</h3>{hint && <span className="hidden text-[11px] text-muted-foreground lg:inline">{hint}</span>}</div>{children}</section>;
}

function TermRows({ terms, selected, onToggle, emptyLabel = "No saved terms yet." }: { terms: TermRow[]; selected: Id<"terms">[]; onToggle: (id: Id<"terms">) => void; emptyLabel?: string }) {
  if (!terms.length) return <EmptyList label={emptyLabel} />;
  const seen = new Set<string>();
  return <div className="space-y-1">{terms.filter((term) => !seen.has(term._id) && Boolean(seen.add(term._id))).map((term) => {
    const active = selected.includes(term._id);
    return (
      <button key={term._id} type="button" aria-pressed={active} onClick={() => onToggle(term._id)} className={cn("group flex min-h-14 w-full items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-left transition-[background-color,border-color,transform] duration-[var(--duration-press)] hover:bg-muted/60 active:scale-[0.99]", active && "border-primary/20 bg-primary/[0.045]")}>
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border border-border bg-background transition-colors", active && "border-primary bg-primary text-primary-foreground")} >{active && <Check className="size-3.5" strokeWidth={3} />}</span>
        <span className="min-w-0"><strong className="block truncate text-[15px] leading-tight">{term.term}</strong><span className="mt-0.5 block truncate text-xs text-muted-foreground">{term.meanings[0]?.translation || "No translation"}</span></span>
      </button>
    );
  })}</div>;
}

function ReadingRow({ item, selected, onSelect }: {
  item: { _id: Id<"digestItems">; title: string; origin?: string; estimatedReadTime: number; readProgress: number; status: string; isBookmarked: boolean };
  selected: boolean;
  onSelect: () => void;
}) {
  const minutes = Math.max(1, Math.ceil(item.estimatedReadTime / 60));
  return (
    <button type="button" role="option" aria-selected={selected} onClick={onSelect} className={cn("group flex min-h-[4.5rem] w-full items-center gap-3 rounded-lg border border-transparent px-3.5 py-3 text-left transition-[background-color,border-color,transform] duration-[var(--duration-press)] hover:bg-muted/60 active:scale-[0.99]", selected && "border-primary/20 bg-primary/[0.045]")}>
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground transition-colors", selected && "bg-primary/10 text-primary")}><BookOpen className="size-[1.125rem]" /></span>
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-[15px] leading-tight">{item.title}</strong>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span>{item.origin === "imported" ? "My read" : "Daily Digest"}</span>
          <span className="inline-flex items-center gap-1"><Clock3 className="size-3" />{minutes} min</span>
          {item.isBookmarked && <Bookmark className="size-3 fill-current" aria-label="Bookmarked" />}
          {item.status === "complete" ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="size-3" />Finished</span> : item.readProgress > 0 ? <span>{item.readProgress}% read</span> : null}
        </span>
      </span>
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border border-border bg-background", selected && "border-primary bg-primary text-primary-foreground")}>{selected && <Check className="size-3.5" strokeWidth={3} />}</span>
    </button>
  );
}

function PickerFooter({ secondaryLabel, onSecondary, primaryLabel, primaryDisabled, onPrimary }: { secondaryLabel: string; onSecondary: () => void; primaryLabel: string; primaryDisabled: boolean; onPrimary: () => void }) {
  return (
    <div className="shrink-0 border-t bg-background px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-7 sm:pb-5 sm:pt-4">
      <div className="grid grid-cols-[auto_1fr] gap-2 sm:ml-auto sm:max-w-md">
        <Button type="button" variant="outline" aria-label={secondaryLabel} className="h-11 rounded-lg px-3.5 sm:px-5" onClick={onSecondary}><Plus className="size-4" /><span className="hidden min-[390px]:inline">{secondaryLabel}</span></Button>
        <Button type="button" className="h-11 rounded-lg" disabled={primaryDisabled} onClick={onPrimary}>{primaryLabel}</Button>
      </div>
    </div>
  );
}

function EmptyList({ label }: { label: string }) {
  return <div className="grid min-h-28 place-items-center rounded-2xl border border-dashed px-4 text-center text-sm text-muted-foreground">{label}</div>;
}

function LoadingRows() {
  return (
    <div className="space-y-2" aria-label="Loading">
      {[0, 1, 2].map((index) => <div key={index} className="flex min-h-14 animate-pulse items-center gap-3 rounded-lg px-3"><span className="size-6 rounded-full bg-muted" /><span className="flex-1 space-y-2"><span className="block h-3 w-2/5 rounded bg-muted" /><span className="block h-2.5 w-3/5 rounded bg-muted" /></span></div>)}
    </div>
  );
}
