"use client";

import { ArrowDown, ArrowUp, BookOpen, Bookmark, Check, CheckCircle2, Clock3, List, Plus, Search, Star, X } from "lucide-react";
import type { Ref } from "react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNextButton,
  PaginationPreviousButton,
} from "@/components/ui/pagination";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CONVERSATION_FOCUS_LIMITS } from "@/domains/coaching/policy";
import type { PracticeMode } from "@/domains/practice/config";
import { PRACTICE_MODE_OPTIONS } from "@/domains/practice/ui/practice-mode-options";
import { cn } from "@/lib/utils";
import type { ConversationFocusRequest } from "@/domains/coaching/model-focus";

export type FocusKind = "terms" | "reading";
export type ReadingSourceFilter = "recent" | "daily" | "imports";
export type ReadingStatusFilter = "all" | "bookmarked" | "complete";
export type TermScope = "all" | "favorites";
export type TermSortBy = "createdAt" | "status" | "reviewCount";
export type TermSortDir = "asc" | "desc";
export type TermRow = { _id: Id<"terms">; term: string; meanings: Array<{ translation: string }> };
export type ReadingRowData = { _id: Id<"digestItems">; title: string; origin?: string; estimatedReadTime: number; readProgress: number; status: string; isBookmarked: boolean };

const sourceFilters: Array<{ id: ReadingSourceFilter; label: string }> = [
  { id: "recent", label: "Recent" },
  { id: "daily", label: "Daily reading" },
  { id: "imports", label: "My reads" },
];

const statusFilters: Array<{ id: ReadingStatusFilter; label: string }> = [
  { id: "all", label: "Any status" },
  { id: "bookmarked", label: "Bookmarked" },
  { id: "complete", label: "Finished" },
];

export function TermsFocusPanel({ search, onSearchChange, scope, onScopeChange, sortBy, onSortByChange, sortDir, onSortDirChange, terms, page, pageCount, totalTerms, onPageChange, selected, onToggle, onAutoSelect, autoSelectingMode, onAdd, addButtonRef }: {
  search: string;
  onSearchChange: (value: string) => void;
  scope: TermScope;
  onScopeChange: (value: TermScope) => void;
  sortBy: TermSortBy;
  onSortByChange: (value: TermSortBy) => void;
  sortDir: TermSortDir;
  onSortDirChange: (value: TermSortDir) => void;
  terms?: TermRow[];
  page: number;
  pageCount: number;
  totalTerms?: number;
  onPageChange: (page: number) => void;
  selected: Map<Id<"terms">, TermRow>;
  onToggle: (term: TermRow) => void;
  onAutoSelect: (mode: PracticeMode) => void;
  autoSelectingMode: PracticeMode | null;
  onAdd: () => void;
  addButtonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <>
      <div className="shrink-0 space-y-3 border-b px-4 py-3 sm:px-6">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <span className="text-xs font-medium text-muted-foreground"><strong className="text-foreground">{selected.size}</strong> of {CONVERSATION_FOCUS_LIMITS.maxTerms} selected</span>
          <Button ref={addButtonRef} type="button" variant="ghost" className="h-10 px-2.5 text-muted-foreground" onClick={onAdd}><Plus />Add term</Button>
        </div>
        {selected.size > 0 && <SelectedTermTray terms={Array.from(selected.values())} onRemove={onToggle} />}
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 px-0.5">
            <p className="text-xs font-semibold text-foreground">Choose 5 for me</p>
            <p className="text-[11px] text-muted-foreground">Replaces your selection</p>
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1" aria-label="Automatic term selection mode">
            {PRACTICE_MODE_OPTIONS
              .filter((option) => option.scope === "all")
              .map(({ key, mode, label, description, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => onAutoSelect(mode)}
                disabled={autoSelectingMode !== null}
                aria-label={`${label}: ${description}`}
                title={description}
                className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                <Icon className={cn("size-3.5 shrink-0", autoSelectingMode === mode && "animate-pulse text-primary motion-reduce:animate-none")} />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>
        <SearchField value={search} onChange={onSearchChange} placeholder="Search saved terms" label="Search saved terms" />
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Tabs value={scope} onValueChange={(value) => onScopeChange(value as TermScope)}>
            <TabsList className="grid h-10 w-full grid-cols-2 rounded-lg">
              <TabsTrigger value="all" className="gap-1.5"><List className="size-3.5" />All</TabsTrigger>
              <TabsTrigger value="favorites" className="gap-1.5"><Star className="size-3.5" />Favorites</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="grid grid-cols-[minmax(0,1fr)_2.5rem] gap-1.5 sm:flex">
            <Select value={sortBy} onValueChange={(value) => onSortByChange(value as TermSortBy)}>
              <SelectTrigger className="h-10 w-full bg-background sm:w-[8.5rem]"><SelectValue placeholder="Sort by" /></SelectTrigger>
              <SelectContent className="z-[110]">
                <SelectItem value="createdAt">Date created</SelectItem>
                <SelectItem value="status">Level</SelectItem>
                <SelectItem value="reviewCount">Review count</SelectItem>
              </SelectContent>
            </Select>
            <Button type="button" variant="outline" size="icon" className="size-10 shrink-0" onClick={() => onSortDirChange(sortDir === "asc" ? "desc" : "asc")} aria-label={sortDirectionLabel(sortBy, sortDir)} title={sortDirectionLabel(sortBy, sortDir)}>
              {sortDir === "asc" ? <ArrowUp /> : <ArrowDown />}
            </Button>
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5 sm:py-4">
        <TermSection title={search.trim() ? "Search results" : scope === "favorites" ? "Favorite terms" : "Saved terms"}>
          {terms === undefined
            ? <LoadingRows />
            : <TermRows terms={terms} selected={selected} onToggle={onToggle} emptyLabel={search.trim() ? "No terms match your search." : scope === "favorites" ? "No favorite terms yet." : "No saved terms yet."} />}
        </TermSection>
        {totalTerms !== undefined && totalTerms > 10 && (
          <Pagination className="mt-4">
            <PaginationContent>
              <PaginationItem><PaginationPreviousButton onClick={() => onPageChange(Math.max(1, page - 1))} disabled={page === 1} /></PaginationItem>
              <span className="min-w-12 text-center text-xs font-medium text-muted-foreground">{page} / {pageCount}</span>
              <PaginationItem><PaginationNextButton onClick={() => onPageChange(Math.min(pageCount, page + 1))} disabled={page >= pageCount} /></PaginationItem>
            </PaginationContent>
          </Pagination>
        )}
      </div>
    </>
  );
}

export function ReadingsFocusPanel({ search, onSearchChange, sourceFilter, statusFilter, onSourceFilterChange, onStatusFilterChange, readings, selectedId, onSelect }: {
  search: string;
  onSearchChange: (value: string) => void;
  sourceFilter: ReadingSourceFilter;
  statusFilter: ReadingStatusFilter;
  onSourceFilterChange: (filter: ReadingSourceFilter) => void;
  onStatusFilterChange: (filter: ReadingStatusFilter) => void;
  readings?: ReadingRowData[];
  selectedId: Id<"digestItems"> | null;
  onSelect: (reading: ReadingRowData) => void;
}) {
  return (
    <>
      <div className="shrink-0 space-y-3 border-b px-4 py-3 sm:px-6">
        <SearchField value={search} onChange={onSearchChange} placeholder="Search readings" label="Search readings" />
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Reading source">
            {sourceFilters.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={sourceFilter === item.id}
                onClick={() => onSourceFilterChange(item.id)}
                className={cn(
                  "h-9 min-w-0 rounded-md px-2 text-xs font-medium transition-[background-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  sourceFilter === item.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="block truncate">{item.label}</span>
              </button>
            ))}
          </div>
          <Select value={statusFilter} onValueChange={(value) => onStatusFilterChange(value as ReadingStatusFilter)}>
            <SelectTrigger className="h-11 w-full bg-background sm:h-11"><SelectValue placeholder="Any status" /></SelectTrigger>
            <SelectContent className="z-[110]">{statusFilters.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent>
          </Select>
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
    ? "Bringing into conversation…"
    : kind === "terms" && selectedTermCount ? `Bring ${selectedTermCount} into conversation` : "Bring into conversation";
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
  return <div className="relative"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="h-11 rounded-lg border-border/80 bg-background pl-10 pr-10 shadow-none" />{value && <button type="button" onClick={() => onChange("")} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Clear ${label.toLowerCase()}`}><X className="size-4" /></button>}</div>;
}

function sortDirectionLabel(sortBy: TermSortBy, sortDir: TermSortDir) {
  if (sortBy === "createdAt") return sortDir === "asc" ? "Oldest first" : "Newest first";
  if (sortBy === "status") return sortDir === "asc" ? "Lowest level first" : "Highest level first";
  return sortDir === "asc" ? "Lowest review count first" : "Highest review count first";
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
          <span>{item.origin === "imported" ? "My read" : "Daily reading"}</span>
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
