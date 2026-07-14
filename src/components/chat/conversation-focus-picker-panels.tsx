"use client";

import { BookOpen, Bookmark, Check, CheckCircle2, Clock3, Filter, Plus, Search } from "lucide-react";
import type { Ref } from "react";
import type { Id } from "../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { CONVERSATION_FOCUS_LIMITS } from "@/constants/conversation-focus";
import { cn } from "@/lib/utils";
import type { ConversationFocusRequest } from "@/types/conversation-focus";

export type FocusKind = "terms" | "reading";
export type ReadingSourceFilter = "recent" | "daily" | "imports";
export type ReadingStatusFilter = "all" | "bookmarked" | "complete";
export type TermRow = { _id: Id<"terms">; term: string; meanings: Array<{ translation: string }> };
export type ReadingRowData = { _id: Id<"digestItems">; title: string; origin?: string; estimatedReadTime: number; readProgress: number; status: string; isBookmarked: boolean };

const sourceFilters: Array<{ id: ReadingSourceFilter; label: string }> = [
  { id: "recent", label: "Recent" },
  { id: "daily", label: "Daily Digest" },
  { id: "imports", label: "My reads" },
];

const statusFilters: Array<{ id: ReadingStatusFilter; label: string }> = [
  { id: "all", label: "Any status" },
  { id: "bookmarked", label: "Bookmarked" },
  { id: "complete", label: "Finished" },
];

export function TermsFocusPanel({ search, onSearchChange, suggested, terms, selected, onToggle, onAdd, addButtonRef }: {
  search: string;
  onSearchChange: (value: string) => void;
  suggested?: TermRow[];
  terms?: TermRow[];
  selected: Map<Id<"terms">, TermRow>;
  onToggle: (term: TermRow) => void;
  onAdd: () => void;
  addButtonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <>
      <div className="shrink-0 border-b px-4 py-3 sm:px-6">
        <SearchField value={search} onChange={onSearchChange} placeholder="Search saved terms" label="Search saved terms" />
        <div className="mt-2 flex min-h-11 items-center justify-between gap-3">
          <span className="text-xs font-medium text-muted-foreground"><strong className="text-foreground">{selected.size}</strong> of {CONVERSATION_FOCUS_LIMITS.maxTerms} selected</span>
          <Button ref={addButtonRef} type="button" variant="ghost" className="h-11 px-2.5 text-muted-foreground" onClick={onAdd}><Plus />Add term</Button>
        </div>
        {selected.size > 0 && <SelectedTermTray terms={Array.from(selected.values())} onRemove={onToggle} />}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5 sm:py-4">
        {!search.trim() && (
          <TermSection title="Suggested">
            {suggested === undefined ? <LoadingRows /> : <TermRows terms={suggested} selected={selected} onToggle={onToggle} />}
          </TermSection>
        )}
        <TermSection title={search.trim() ? "Search results" : "All saved terms"} className={cn(!search.trim() && "mt-5")}>
          {terms === undefined
            ? <LoadingRows />
            : <TermRows terms={terms} selected={selected} onToggle={onToggle} emptyLabel={search.trim() ? "No terms match your search." : "No other saved terms yet."} />}
        </TermSection>
      </div>
    </>
  );
}

export function ReadingsFocusPanel({ search, onSearchChange, sourceFilter, statusFilter, onSourceFilterChange, onStatusFilterChange, readings, selectedId, onSelect, onAdd, addButtonRef }: {
  search: string;
  onSearchChange: (value: string) => void;
  sourceFilter: ReadingSourceFilter;
  statusFilter: ReadingStatusFilter;
  onSourceFilterChange: (filter: ReadingSourceFilter) => void;
  onStatusFilterChange: (filter: ReadingStatusFilter) => void;
  readings?: ReadingRowData[];
  selectedId: Id<"digestItems"> | null;
  onSelect: (reading: ReadingRowData) => void;
  onAdd: () => void;
  addButtonRef?: Ref<HTMLButtonElement>;
}) {
  const activeStatus = statusFilters.find((item) => item.id === statusFilter);
  return (
    <>
      <div className="shrink-0 space-y-2 border-b px-4 py-3 sm:px-6">
        <SearchField value={search} onChange={onSearchChange} placeholder="Search readings" label="Search readings" />
        <div className="flex items-center gap-1">
          <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Reading source">
            {sourceFilters.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={sourceFilter === item.id}
                onClick={() => onSourceFilterChange(item.id)}
                className={cn(
                  "h-11 shrink-0 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  sourceFilter === item.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={cn("inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", statusFilter !== "all" && "bg-foreground text-background")}>
                  <Filter className="size-3.5" />{statusFilter === "all" ? "Filter" : activeStatus?.label}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-[110]">
                <DropdownMenuRadioGroup value={statusFilter} onValueChange={(value) => onStatusFilterChange(value as ReadingStatusFilter)}>
                  {statusFilters.map((item) => <DropdownMenuRadioItem className="h-11" key={item.id} value={item.id}>{item.label}</DropdownMenuRadioItem>)}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Button ref={addButtonRef} type="button" variant="ghost" size="icon" className="size-11 shrink-0 text-muted-foreground" onClick={onAdd} aria-label="Add a reading"><Plus /></Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5 sm:py-4">
        <div className="space-y-1" role="radiogroup" aria-label="Choose a reading" aria-busy={readings === undefined}>
          {readings === undefined
            ? <LoadingRows />
            : readings.length
              ? readings.map((item) => <ReadingRow key={item._id} item={item} selected={selectedId === item._id} onSelect={onSelect} />)
              : <EmptyList label={search.trim() ? "No readings match your search." : "No readings in this view yet."} />}
        </div>
      </div>
    </>
  );
}

export function ConversationFocusPickerFooter({ kind, selectedTermCount, selectedReadingTitle, disabled, saving, pendingReplacement, onCancelReplacement, onConfirmReplacement, onApply }: {
  kind: FocusKind;
  selectedTermCount: number;
  selectedReadingTitle: string | null;
  disabled: boolean;
  saving: boolean;
  pendingReplacement: ConversationFocusRequest | null;
  onCancelReplacement: () => void;
  onConfirmReplacement: () => void;
  onApply: () => void;
}) {
  if (pendingReplacement) {
    return (
      <div className="shrink-0 border-t bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-5">
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="h-11" onClick={onCancelReplacement}>Keep current</Button>
          <Button type="button" className="h-11" disabled={saving} onClick={onConfirmReplacement}>{saving ? "Replacing…" : "Replace focus"}</Button>
        </div>
      </div>
    );
  }
  const summary = kind === "terms"
    ? selectedTermCount ? `${selectedTermCount} term${selectedTermCount === 1 ? "" : "s"} selected` : "Choose up to five terms"
    : selectedReadingTitle ?? "Choose one reading";
  const actionLabel = saving
    ? "Bringing into chat…"
    : kind === "terms" && selectedTermCount ? `Bring ${selectedTermCount} into chat` : "Bring into chat";
  return (
    <div className="shrink-0 border-t bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 truncate text-xs text-muted-foreground">{summary}</p>
        <Button type="button" className="h-11 w-full disabled:bg-muted disabled:text-muted-foreground sm:w-auto sm:min-w-40" disabled={disabled} onClick={onApply}>{actionLabel}</Button>
      </div>
    </div>
  );
}

function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (value: string) => void; placeholder: string; label: string }) {
  return <div className="relative"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="h-11 rounded-lg border-border/80 bg-background pl-10 shadow-none" /></div>;
}

function SelectedTermTray({ terms, onRemove }: { terms: TermRow[]; onRemove: (term: TermRow) => void }) {
  return <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Selected terms">{terms.map((term) => <button key={term._id} type="button" onClick={() => onRemove(term)} aria-label={`Remove ${term.term}`} className="relative h-8 shrink-0 rounded-full border border-primary/20 px-2.5 text-xs font-medium text-primary after:absolute after:-inset-y-1.5 after:inset-x-0 hover:bg-primary/5">{term.term} <span aria-hidden>×</span></button>)}</div>;
}

function TermSection({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return <section className={className}><h3 className="mb-1.5 px-3 text-xs font-semibold text-muted-foreground">{title}</h3>{children}</section>;
}

function TermRows({ terms, selected, onToggle, emptyLabel = "No saved terms yet." }: { terms: TermRow[]; selected: Map<Id<"terms">, TermRow>; onToggle: (term: TermRow) => void; emptyLabel?: string }) {
  if (!terms.length) return <EmptyList label={emptyLabel} />;
  return <div className="space-y-1">{terms.map((term) => {
    const active = selected.has(term._id);
    return (
      <label key={term._id} className={cn("flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 transition-[background-color,border-color,transform] duration-[var(--duration-press)] hover:bg-muted/60 active:scale-[0.99]", active && "border-primary/20 bg-primary/[0.045]")}>
        <input type="checkbox" className="peer sr-only" checked={active} onChange={() => onToggle(term)} />
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-md border border-border bg-background transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2", active && "border-primary bg-primary text-primary-foreground")}>{active && <Check className="size-3.5" strokeWidth={3} />}</span>
        <span className="min-w-0"><strong className="block truncate text-[15px] leading-tight">{term.term}</strong><span className="mt-0.5 block truncate text-xs text-muted-foreground">{term.meanings[0]?.translation || "No translation"}</span></span>
      </label>
    );
  })}</div>;
}

function ReadingRow({ item, selected, onSelect }: { item: ReadingRowData; selected: boolean; onSelect: (reading: ReadingRowData) => void }) {
  const minutes = Math.max(1, Math.ceil(item.estimatedReadTime / 60));
  return (
    <label className={cn("flex min-h-[4.5rem] cursor-pointer items-center gap-3 rounded-lg border border-transparent px-3 py-3 transition-[background-color,border-color,transform] duration-[var(--duration-press)] hover:bg-muted/60 active:scale-[0.99]", selected && "border-primary/20 bg-primary/[0.045]")}>
      <input type="radio" name="conversation-focus-reading" className="peer sr-only" checked={selected} onChange={() => onSelect(item)} />
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2", selected && "bg-primary/10 text-primary")}><BookOpen className="size-[1.125rem]" /></span>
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
    </label>
  );
}

function EmptyList({ label }: { label: string }) {
  return <div className="grid min-h-28 place-items-center rounded-xl border border-dashed px-4 text-center text-sm text-muted-foreground">{label}</div>;
}

function LoadingRows() {
  return <div className="space-y-2" aria-label="Loading">{[0, 1, 2].map((index) => <div key={index} className="flex min-h-14 animate-pulse items-center gap-3 rounded-lg px-3"><span className="size-6 rounded-md bg-muted" /><span className="flex-1 space-y-2"><span className="block h-3 w-2/5 rounded bg-muted" /><span className="block h-2.5 w-3/5 rounded bg-muted" /></span></div>)}</div>;
}
