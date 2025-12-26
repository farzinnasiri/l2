"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { collection, query, orderBy, getDocs, limit, startAfter, getCountFromServer, DocumentData, QueryDocumentSnapshot, doc, updateDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Term } from "@/types";
import { TermCard } from "./term-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown, Loader2, List, Star } from "lucide-react";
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/components/language-context";

import { DeleteAlertDialog } from "@/components/delete-alert-dialog";
import { toast } from "sonner";
import { useFilter } from "@/components/filter-context";
import { motion } from "framer-motion";

export function TermList({ uid }: { uid: string }) {
    const [terms, setTerms] = useState<Term[]>([]);
    const [favorites, setFavorites] = useState<Term[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingFavorites, setLoadingFavorites] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [termToDelete, setTermToDelete] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<"all" | "favorites">("all");

    // Filter Context
    const {
        search, setSearch,
        sortBy, setSortBy,
        sortDir, setSortDir,
        currentPage, setCurrentPage
    } = useFilter();

    const ITEMS_PER_PAGE = 10;
    const BUFFER_SIZE = 20; // Load 2 pages at a time

    const { getCollectionName } = useLanguage();

    // Pagination State
    const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
    const [hasMore, setHasMore] = useState(true);
    const [totalItems, setTotalItems] = useState(0);

    // Search Mode State
    const isSearchMode = search.length > 0;

    // Main Data Fetch Effect - handles initial load, sort changes, and search
    useEffect(() => {
        async function fetchData() {
            // Only show loading skeleton on initial load (no data yet)
            const isInitialLoad = terms.length === 0;
            if (isInitialLoad) {
                setLoading(true);
            }

            try {
                const collectionRef = collection(db, "users", uid, getCollectionName());

                // Get Total Count on initial load
                if (isInitialLoad && !isSearchMode) {
                    const countSnap = await getCountFromServer(collectionRef);
                    setTotalItems(countSnap.data().count);
                }

                // Query Configuration
                let q;

                if (isSearchMode) {
                    // SEARCH MODE: Fallback to downloading all for client-side functionality.
                    q = query(collectionRef, orderBy("createdAt", "desc"));
                } else {
                    // BROWSE MODE: Buffered Lazy Loading
                    q = query(
                        collectionRef,
                        orderBy(sortBy || "createdAt", sortDir),
                        limit(BUFFER_SIZE)
                    );
                }

                const snapshot = await getDocs(q);
                const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Term));

                // Client-side filtering for Search Mode
                if (isSearchMode) {
                    const filtered = data.filter(t =>
                        t.term.toLowerCase().includes(search.toLowerCase()) ||
                        t.meanings?.some(m => m.translation.toLowerCase().includes(search.toLowerCase()))
                    );
                    setTerms(filtered);
                    setTotalItems(filtered.length);
                    setHasMore(false);
                } else {
                    setTerms(data);
                    setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);
                    setHasMore(snapshot.docs.length === BUFFER_SIZE);
                }

                // Reset pagination on filter change
                setCurrentPage(1);
                setLoading(false);
            } catch (e) {
                console.error(e);
                setError("Failed to load terms");
                setLoading(false);
            }
        }

        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [uid, getCollectionName, sortBy, sortDir, isSearchMode, search]);
    // This effectively implements "Server Side Search" trigger (although we download all).

    // Fetch favorites when tab is active or when activeTab changes to favorites
    const fetchFavorites = useCallback(async (showLoading = true) => {
        if (showLoading) setLoadingFavorites(true);
        try {
            const collectionRef = collection(db, "users", uid, getCollectionName());
            // Simple query without orderBy to avoid needing multiple composite indexes
            // Sorting is done client-side based on user's sort preference
            const q = query(
                collectionRef,
                where("favorite", "==", true)
            );
            const snapshot = await getDocs(q);
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Term));
            setFavorites(data);
        } catch (e) {
            console.error("Error fetching favorites", e);
        } finally {
            if (showLoading) setLoadingFavorites(false);
        }
    }, [uid, getCollectionName]);

    // Fetch favorites when switching to favorites tab
    useEffect(() => {
        if (activeTab === "favorites") {
            fetchFavorites(favorites.length === 0);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab, fetchFavorites]);
    // Lazy Loading Trigger
    const fetchNextBatch = useCallback(async () => {
        if (!hasMore || loadingMore || isSearchMode) return;

        setLoadingMore(true);
        try {
            const collectionRef = collection(db, "users", uid, getCollectionName());
            const q = query(
                collectionRef,
                orderBy(sortBy || "createdAt", sortDir),
                startAfter(lastDoc),
                limit(BUFFER_SIZE)
            );

            const snapshot = await getDocs(q);
            const newTerms = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Term));

            setTerms(prev => [...prev, ...newTerms]);
            setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);
            setHasMore(snapshot.docs.length === BUFFER_SIZE);
        } catch (e) {
            console.error("Error fetching more", e);
        } finally {
            setLoadingMore(false);
        }
    }, [uid, getCollectionName, sortBy, sortDir, lastDoc, hasMore, loadingMore, isSearchMode]);

    // Check if we need to pre-fetch next batch
    useEffect(() => {
        if (isSearchMode) return;

        // Calculate which item index we are viewing
        const lastVisibleIndex = currentPage * ITEMS_PER_PAGE;
        const bufferRemaining = terms.length - lastVisibleIndex;

        // If we are within 2 pages (20 items) of the end of the buffer, fetch more
        if (bufferRemaining < 20 && hasMore) {
            fetchNextBatch();
        }
    }, [currentPage, terms.length, hasMore, isSearchMode, fetchNextBatch]);


    // Derived UI State
    // We already have 'terms' (buffered or filtered).
    // Now we paginate the VIEW of these terms.

    // IMPORTANT: Pagination logic depends on mode
    // In Search Mode: Client side pagination of 'terms'.
    // In Browse Mode: 'currenPage' slices 'terms'.

    // Sort is handled by Firestore in Browse Mode.
    // In Search Mode, we might need client-side sort if we downloaded unordered?
    // We fetched with orderBy("createdAt", "desc") for search.
    // If user wants to sort by "Level" in search, we need to client-side sort the 'terms' array.

    let displayTerms = terms;
    if (isSearchMode) {
        displayTerms = [...terms].sort((a, b) => {
            let diff = 0;
            if (sortBy === 'createdAt') {
                const dateA = a.createdAt ? new Date((a.createdAt as any).seconds * 1000).getTime() : 0;
                const dateB = b.createdAt ? new Date((b.createdAt as any).seconds * 1000).getTime() : 0;
                diff = dateA - dateB;
            } else {
                diff = (a[sortBy] || 0) - (b[sortBy] || 0);
            }
            return sortDir === 'asc' ? diff : -diff;
        });
    }

    const totalPagesDisplay = Math.ceil(totalItems / ITEMS_PER_PAGE);
    // Safety check for current page
    // if currentPage > available pages in buffer, we wait for lazy load?
    // The UI should prevent going to a page if it's not loaded yet?
    // Actually, 'totalItems' might typically be larger than 'terms.length'.
    // If user clicks Page 100, and we only have 20 items loaded... Problem.
    // Solution: Limit "Next" button to what is reachable or loaded?
    // Better: Infinite Scroll style "Load More" would be easier, but user wanted "Pages".
    // Hybrid: We allow clicking "Next" if:
    // 1. It's within the currently loaded buffer range
    // 2. OR if we know there are more items (hasMore) and effectively "force" a load?
    // Current logic pre-fetches, so the user *should* have the data by the time they click Next.

    const paginatedView = displayTerms.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );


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

    // Filter for favorites tab
    const tabFilteredTerms = activeTab === "favorites"
        ? displayTerms.filter(t => t.favorite)
        : displayTerms;

    const tabTotalItems = activeTab === "favorites"
        ? tabFilteredTerms.length
        : totalItems;

    const tabTotalPages = Math.ceil(tabTotalItems / ITEMS_PER_PAGE);

    const tabPaginatedView = tabFilteredTerms.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    // Handle favorite toggle
    const handleFavorite = async (id: string, favorite: boolean) => {
        try {
            await updateDoc(doc(db, "users", uid, getCollectionName(), id), { favorite });
            // Update main terms state
            setTerms(prev => prev.map(t => t.id === id ? { ...t, favorite } : t));
            // Update favorites state
            if (favorite) {
                const term = terms.find(t => t.id === id);
                if (term) setFavorites(prev => [...prev, { ...term, favorite: true }]);
            } else {
                setFavorites(prev => prev.filter(t => t.id !== id));
            }
            toast.success(favorite ? "Added to favorites" : "Removed from favorites");
        } catch (e) {
            console.error(e);
            toast.error("Failed to update favorite");
        }
    };

    return (
        <div className="space-y-4">
            {/* Tabs - Primary Selector */}
            <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as "all" | "favorites"); setCurrentPage(1); }}>
                <TabsList className="w-full h-12 bg-muted p-1 rounded-lg border-0">
                    <TabsTrigger value="all" className="rounded-md relative data-[state=active]:bg-transparent data-[state=active]:shadow-none transition-none">
                        {activeTab === "all" && (
                            <motion.div
                                layoutId="active-pill"
                                className="absolute inset-0 bg-background rounded-md shadow-sm"
                                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                            />
                        )}
                        <span className="relative z-10 flex items-center gap-2">
                            <List className="h-4 w-4" />
                            All
                        </span>
                    </TabsTrigger>
                    <TabsTrigger value="favorites" className="rounded-md relative data-[state=active]:bg-transparent data-[state=active]:shadow-none transition-none">
                        {activeTab === "favorites" && (
                            <motion.div
                                layoutId="active-pill"
                                className="absolute inset-0 bg-background rounded-md shadow-sm"
                                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                            />
                        )}
                        <span className="relative z-10 flex items-center gap-2">
                            <Star className="h-4 w-4" />
                            Favorites
                        </span>
                    </TabsTrigger>
                </TabsList>

                {/* Search and Sort Controls */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center justify-between bg-card/50 p-2 rounded-lg border mt-4">
                    <Input
                        placeholder="Search terms..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="sm:w-[200px] bg-background"
                    />
                    <div className="flex items-center gap-2">
                        <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                            <SelectTrigger className="w-[140px]">
                                <SelectValue placeholder="Sort by" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="createdAt">Date Created</SelectItem>
                                <SelectItem value="status">Level</SelectItem>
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
                <TabsContent value="all" className="mt-0 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:slide-in-from-left-4 duration-300">
                    {tabPaginatedView.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground bg-secondary/20 rounded-lg border border-dashed">
                            <p>No terms found</p>
                        </div>
                    ) : (
                        <div className="space-y-2 relative">
                            <DeleteAlertDialog
                                open={!!termToDelete}
                                setOpen={(v) => !v && setTermToDelete(null)}
                                onConfirm={async () => {
                                    if (!termToDelete) return;
                                    try {
                                        const { deleteDoc, doc } = await import("firebase/firestore");
                                        await deleteDoc(doc(db, "users", uid, getCollectionName(), termToDelete));

                                        setTerms(prev => prev.filter(t => t.id !== termToDelete));
                                        setTotalItems(prev => prev - 1);
                                        toast.success("Term deleted");
                                    } catch (e) {
                                        console.error(e);
                                        toast.error("Failed to delete");
                                    } finally {
                                        setTermToDelete(null);
                                    }
                                }}
                            />

                            {tabPaginatedView.map(term => (
                                <TermCard
                                    key={term.id}
                                    term={term}
                                    onFavorite={handleFavorite}
                                    onDelete={async (id) => {
                                        // Immediate delete as per user request (swipe is confirmation)
                                        try {
                                            const { deleteDoc, doc } = await import("firebase/firestore");
                                            await deleteDoc(doc(db, "users", uid, getCollectionName(), id));

                                            setTerms(prev => prev.filter(t => t.id !== id));
                                            setTotalItems(prev => prev - 1);
                                            toast.success("Term deleted");
                                        } catch (e) {
                                            console.error(e);
                                            toast.error("Failed to delete");
                                        }
                                    }}
                                />
                            ))}
                            {loadingMore && (
                                <div className="absolute bottom-0 left-0 w-full flex justify-center p-2 bg-gradient-to-t from-background to-transparent">
                                    <Loader2 className="animate-spin h-6 w-6 text-primary" />
                                </div>
                            )}
                        </div>
                    )}
                </TabsContent>

                <TabsContent value="favorites" className="mt-0 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:slide-in-from-right-4 duration-300">
                    {loadingFavorites ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
                        </div>
                    ) : favorites.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground bg-secondary/20 rounded-lg border border-dashed">
                            <Star className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p>No favorites yet</p>
                            <p className="text-sm mt-1">Swipe right on a term to add it to favorites</p>
                        </div>
                    ) : (
                        <div className="space-y-2 relative">
                            {[...favorites]
                                // Apply search filter
                                .filter(t =>
                                    !search ||
                                    t.term.toLowerCase().includes(search.toLowerCase()) ||
                                    t.meanings?.some(m => m.translation.toLowerCase().includes(search.toLowerCase()))
                                )
                                // Apply sort
                                .sort((a, b) => {
                                    let diff = 0;
                                    if (sortBy === 'createdAt') {
                                        const dateA = a.createdAt ? new Date((a.createdAt as any).seconds * 1000).getTime() : 0;
                                        const dateB = b.createdAt ? new Date((b.createdAt as any).seconds * 1000).getTime() : 0;
                                        diff = dateA - dateB;
                                    } else {
                                        diff = ((a as any)[sortBy] || 0) - ((b as any)[sortBy] || 0);
                                    }
                                    return sortDir === 'asc' ? diff : -diff;
                                }).map(term => (
                                    <TermCard
                                        key={term.id}
                                        term={term}
                                        onFavorite={handleFavorite}
                                        onDelete={async (id) => {
                                            try {
                                                const { deleteDoc, doc } = await import("firebase/firestore");
                                                await deleteDoc(doc(db, "users", uid, getCollectionName(), id));

                                                setTerms(prev => prev.filter(t => t.id !== id));
                                                setFavorites(prev => prev.filter(t => t.id !== id));
                                                setTotalItems(prev => prev - 1);
                                                toast.success("Term deleted");
                                            } catch (e) {
                                                console.error(e);
                                                toast.error("Failed to delete");
                                            }
                                        }}
                                    />
                                ))}
                        </div>
                    )}
                </TabsContent>

                {/* Pagination Controls */}
                {tabTotalItems > ITEMS_PER_PAGE && (
                    <Pagination>
                        <PaginationContent>
                            <PaginationItem>
                                <PaginationPrevious
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                                />
                            </PaginationItem>

                            {/* Page X of Y */}
                            <div className="flex items-center text-sm font-medium mx-2 min-w-[3rem] justify-center">
                                {currentPage} / {tabTotalPages > 0 ? tabTotalPages : "?"}
                            </div>

                            <PaginationItem>
                                <PaginationNext
                                    onClick={() => setCurrentPage(p => Math.min(tabTotalPages, p + 1))}
                                    className={currentPage >= tabTotalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                                />
                            </PaginationItem>
                        </PaginationContent>
                    </Pagination>
                )}
            </Tabs>
        </div>
    )
}
