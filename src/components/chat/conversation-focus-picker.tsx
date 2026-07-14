"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, Plus, Search, Tags } from "lucide-react";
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
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Language = "it" | "de" | "es";
type Kind = "terms" | "reading";
type ReadingFilter = "recent" | "daily" | "imports" | "bookmarked" | "complete";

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
    if (!open || currentFocus?.status !== "active" || currentFocus.kind !== "terms") return;
    setSelectedIds(currentFocus.terms.map((term) => term.id));
  }, [currentFocus, open]);

  const filteredReadings = useMemo(() => (readings ?? []).filter((item) => {
    const matchesSearch = !search.trim() || item.title.toLowerCase().includes(search.trim().toLowerCase());
    if (!matchesSearch) return false;
    if (readingFilter === "daily") return item.origin !== "imported";
    if (readingFilter === "imports") return item.origin === "imported";
    if (readingFilter === "bookmarked") return item.isBookmarked;
    if (readingFilter === "complete") return item.status === "complete";
    return true;
  }), [readingFilter, readings, search]);

  const persistFocus = async (focus: ConversationFocusRequest) => {
    setSaving(true);
    try {
      await setFocus({ sessionId, focus });
      toast.success(focus.kind === "terms" ? "Terms brought into chat" : "Reading brought into chat");
      onOpenChange(false);
      setKind(null);
      setSearch("");
      setSelectedIds([]);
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
      : current.length < CONVERSATION_FOCUS_LIMITS.maxTerms ? [...current, id] : current);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="top-auto bottom-0 translate-y-0 rounded-b-none rounded-t-[1.75rem] sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 sm:rounded-[1.5rem] sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{kind ? kind === "terms" ? "Choose saved terms" : "Choose a reading" : "Bring into chat"}</DialogTitle>
            <DialogDescription>{kind ? "L2 will use this as context for the conversation." : "Choose what you want to explore with L2."}</DialogDescription>
          </DialogHeader>

          {!kind ? (
            <div className="grid gap-3 py-3 sm:grid-cols-2">
              <button type="button" onClick={() => setKind("terms")} className="flex items-center gap-3 rounded-2xl border p-4 text-left transition-[border-color,background-color,transform] duration-[var(--duration-press)] hover:border-primary/40 hover:bg-primary/5 active:scale-[0.97]">
                <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><Tags className="size-5" /></span>
                <span><strong className="block">Saved terms</strong><span className="text-sm text-muted-foreground">Choose up to five</span></span>
              </button>
              <button type="button" onClick={() => setKind("reading")} className="flex items-center gap-3 rounded-2xl border p-4 text-left transition-[border-color,background-color,transform] duration-[var(--duration-press)] hover:border-primary/40 hover:bg-primary/5 active:scale-[0.97]">
                <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><BookOpen className="size-5" /></span>
                <span><strong className="block">A reading</strong><span className="text-sm text-muted-foreground">Digest or your own</span></span>
              </button>
            </div>
          ) : (
            <div className="min-h-0 space-y-3">
              <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={kind === "terms" ? "Search terms" : "Search readings"} className="pl-9" /></div>
              {kind === "terms" ? (
                <>
                  {selectedIds.length > 0 && <p className="text-xs font-medium text-primary">{selectedIds.length} / {CONVERSATION_FOCUS_LIMITS.maxTerms} selected</p>}
                  {!search && suggested?.terms.length ? <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Suggested for this conversation</p><TermRows terms={suggested.terms} selected={selectedIds} onToggle={toggleTerm} /></div> : null}
                  <div className="max-h-[38vh] overflow-y-auto"><TermRows terms={terms ?? []} selected={selectedIds} onToggle={toggleTerm} /></div>
                  <div className="flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={() => setTermModalOpen(true)}><Plus className="size-4" /> Add a term</Button><Button type="button" className="flex-1" disabled={!selectedIds.length || saving} onClick={() => void apply({ kind: "terms", source: "composer", language, termIds: selectedIds })}>Bring into chat</Button></div>
                </>
              ) : (
                <>
                  <div className="flex gap-1 overflow-x-auto pb-1">{(["recent", "daily", "imports", "bookmarked", "complete"] as const).map((filter) => <Button key={filter} type="button" size="sm" variant={readingFilter === filter ? "default" : "ghost"} className="shrink-0 rounded-full capitalize" onClick={() => setReadingFilter(filter)}>{filter === "imports" ? "My reads" : filter}</Button>)}</div>
                  <div className="max-h-[42vh] space-y-1 overflow-y-auto">{filteredReadings.map((item) => <button key={item._id} type="button" className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition-[background-color,transform] duration-[var(--duration-press)] hover:bg-muted active:scale-[0.97]" onClick={() => void apply({ kind: "reading", source: "composer", language, readingId: item._id })}><BookOpen className="size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{item.title}</strong><span className="text-xs text-muted-foreground">{item.origin === "imported" ? "My read" : "Daily Digest"} · {Math.max(1, Math.ceil(item.estimatedReadTime / 60))} min · {item.readProgress}%</span></span></button>)}</div>
                  <Button type="button" variant="outline" className="w-full" onClick={() => setReadingModalOpen(true)}><Plus className="size-4" /> Add reading</Button>
                </>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={() => { setKind(null); setSearch(""); }}>Back</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <AddTermModal uid={userId} open={termModalOpen} onOpenChange={setTermModalOpen} trigger={null} onTermAdded={(term) => { const id = term.id as Id<"terms">; setSelectedIds((current) => current.includes(id) || current.length >= CONVERSATION_FOCUS_LIMITS.maxTerms ? current : [...current, id]); }} />
      <AddReadingDialog open={readingModalOpen} onOpenChange={setReadingModalOpen} trigger={null} onImported={(readingId) => void apply({ kind: "reading", source: "composer", language, readingId: readingId as Id<"digestItems"> })} />
      <AlertDialog open={Boolean(pendingReplacement)} onOpenChange={(next) => { if (!next) setPendingReplacement(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Replace conversation focus?</AlertDialogTitle><AlertDialogDescription>The conversation will keep its messages, but L2 will use the new material from your next turn onward.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Keep current focus</AlertDialogCancel><AlertDialogAction onClick={() => { const focus = pendingReplacement; setPendingReplacement(null); if (focus) void persistFocus(focus); }}>Replace focus</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function TermRows({ terms, selected, onToggle }: { terms: Array<{ _id: Id<"terms">; term: string; meanings: Array<{ translation: string }> }>; selected: Id<"terms">[]; onToggle: (id: Id<"terms">) => void }) {
  const seen = new Set<string>();
  return <div className="space-y-1">{terms.filter((term) => !seen.has(term._id) && Boolean(seen.add(term._id))).map((term) => { const active = selected.includes(term._id); return <button key={term._id} type="button" onClick={() => onToggle(term._id)} className={cn("flex w-full items-center gap-3 rounded-xl p-3 text-left transition-[background-color,transform] duration-[var(--duration-press)] hover:bg-muted active:scale-[0.97]", active && "bg-primary/8")}><span className={cn("grid size-5 place-items-center rounded-full border", active && "border-primary bg-primary text-primary-foreground")} >{active && <Check className="size-3" />}</span><span className="min-w-0"><strong className="block truncate text-sm">{term.term}</strong><span className="block truncate text-xs text-muted-foreground">{term.meanings[0]?.translation}</span></span></button>; })}</div>;
}
