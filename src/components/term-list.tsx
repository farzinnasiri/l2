"use client";

import { useEffect, useState } from "react";
import { collection, query, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Term } from "@/types";
import { TermCard } from "./term-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown } from "lucide-react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationNext,
    PaginationPrevious,
} from "@/components/ui/pagination"
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/components/language-context";

import { useFilter } from "@/components/filter-context";

export function TermList({ uid }: { uid: string }) {
    const [terms, setTerms] = useState<Term[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Global Filter State
    const {
        search, setSearch,
        sortBy, setSortBy,
        sortDir, setSortDir,
        currentPage, setCurrentPage
    } = useFilter();

    const ITEMS_PER_PAGE = 10;

    const { getCollectionName } = useLanguage();

    useEffect(() => {
        const q = query(
            collection(db, "users", uid, getCollectionName()),
            orderBy("createdAt", "desc") // Initial fetch always gets latest, we sort client-side for flexibility
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Term));
            setTerms(data);
            setLoading(false);
        }, (err) => {
            console.error(err);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [uid]);

    // Derived State: Filter -> Sort -> Paginate
    const filtered = terms.filter(t =>
        t.term.toLowerCase().includes(search.toLowerCase()) ||
        t.termTranslation.toLowerCase().includes(search.toLowerCase())
    );

    const sorted = [...filtered].sort((a, b) => {
        let diff = 0;
        if (sortBy === 'createdAt') {
            // Handle Firestore timestamps vs dates if needed, but assuming strict comparison works for now
            // or convert to millis. Term type says createdAt is Timestamp usually.
            // Let's coerce to numbers if possible or compare standard.
            const dateA = a.createdAt ? new Date((a.createdAt as any).seconds * 1000).getTime() : 0;
            const dateB = b.createdAt ? new Date((b.createdAt as any).seconds * 1000).getTime() : 0;
            diff = dateA - dateB;
        } else {
            diff = (a[sortBy] || 0) - (b[sortBy] || 0);
        }
        return sortDir === 'asc' ? diff : -diff;
    });

    const totalPages = Math.ceil(sorted.length / ITEMS_PER_PAGE);
    const paginated = sorted.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    // Reset page when filter changes
    useEffect(() => {
        setCurrentPage(1);
    }, [search, sortBy, sortDir]);

    if (loading) {
        return (
            <div className="space-y-3">
                <Skeleton className="h-10 w-full mb-4" />
                <div className="space-y-3">
                    {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-10">
                <p className="text-red-500 mb-2">{error}</p>
                <Button onClick={() => window.location.reload()}>Retry</Button>
            </div>
        )
    }

    return (
        <div className="space-y-4">
            {/* Controls Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center justify-between bg-card p-3 rounded-lg border shadow-sm">
                <Input
                    placeholder="Search terms..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="max-w-xs bg-background"
                />

                <div className="flex items-center gap-2">
                    <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                        <SelectTrigger className="w-[140px]">
                            <SelectValue placeholder="Sort by" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="createdAt">Date Created</SelectItem>
                            <SelectItem value="status">Level (Status)</SelectItem>
                            <SelectItem value="reviewCount">Review Count</SelectItem>
                        </SelectContent>
                    </Select>

                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setSortDir(prev => prev === 'asc' ? 'desc' : 'asc')}
                        title={`Sort ${sortDir === 'asc' ? 'Ascending' : 'Descending'}`}
                    >
                        {sortDir === 'asc' ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                    </Button>
                </div>
            </div>

            {/* List */}
            {sorted.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground bg-secondary/20 rounded-lg border border-dashed">
                    <p>No terms found</p>
                </div>
            ) : (
                <div className="space-y-2">
                    {paginated.map(term => <TermCard key={term.id} term={term} />)}
                </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
                <Pagination>
                    <PaginationContent>
                        <PaginationItem>
                            <PaginationPrevious
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                            />
                        </PaginationItem>

                        {/* Simple Page Indicator */}
                        <div className="flex items-center text-sm font-medium mx-2">
                            Page {currentPage} of {totalPages}
                        </div>

                        <PaginationItem>
                            <PaginationNext
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                            />
                        </PaginationItem>
                    </PaginationContent>
                </Pagination>
            )}
        </div>
    )
}
