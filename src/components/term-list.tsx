"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { collection, query, orderBy, getDocs, limit, startAfter, getCountFromServer, DocumentData, QueryDocumentSnapshot, doc, updateDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Term } from "@/types";
import { TermCard } from "./term-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown, Loader2, List, Star, X } from "lucide-react";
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

export function TermList({ uid, latestTerm }: { uid: string, latestTerm?: Term | null }) {
    const [terms, setTerms] = useState<Term[]>([]);
    const [favorites, setFavorites] = useState<Term[]>([]);

    // Explicit loading state to fix "0 results = loading" glitch
    const [initialLoadComplete, setInitialLoadComplete] = useState(false);

    const [loadingFavorites, setLoadingFavorites] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [termToDelete, setTermToDelete] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<"all" | "favorites">("all");

    // Client-side Cache for Search Mode
    const [allItems, setAllItems] = useState<Term[] | null>(null);

    useEffect(() => {
        if (latestTerm) {
            setTerms(prev => {
                if (prev.some(t => t.id === latestTerm.id)) return prev;
                return [latestTerm, ...prev];
            });
            setAllItems(prev => {
                if (!prev) return null;
                if (prev.some(t => t.id === latestTerm.id)) return prev;
                return [latestTerm, ...prev];
            });
        }
    }, [latestTerm]);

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

    // Derived loading state for backward compatibility/skeleton logic
    const isLoading = !initialLoadComplete;

    // Reset cache when collection changes
    useEffect(() => {
        setAllItems(null);
        setTerms([]);
        setInitialLoadComplete(false);
    }, [getCollectionName]);

    // Main Data Fetch Effect - handles initial load, sort changes, and search
    useEffect(() => {
        async function fetchData() {
            try {
                const collectionRef = collection(db, "users", uid, getCollectionName());

                // CASE 1: SEARCH MODE (Client-Side Cache)
                if (isSearchMode) {
                    let sourceData: Term[] = [];

                    // If cache exists, use it. Else fetch ALL.
                    if (allItems) {
                        sourceData = allItems;
                    } else {
                        // First time searching? Fetch everything.
                        // Ideally we show a spinner inside the list, not full skeleton if we can avoid it.
                        // But if terms were empty, we might need to show something.
                        if (terms.length === 0) setInitialLoadComplete(false);

                        const q = query(collectionRef, orderBy("createdAt", "desc"));
                        const snapshot = await getDocs(q);
                        sourceData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Term));

                        // Populate cache
                        setAllItems(sourceData);
                    }

                    // Client-side filter & sort
                    const filtered = sourceData.filter(t =>
                        t.term.toLowerCase().includes(search.toLowerCase()) ||
                        t.meanings?.some(m => m.translation.toLowerCase().includes(search.toLowerCase()))
                    );

                    setTerms(filtered);
                    setTotalItems(filtered.length);
                    setHasMore(false); // No lazy loading in search mode
                    setInitialLoadComplete(true);
                    return;
                }

                // CASE 2: BROWSE MODE (Buffered Lazy Loading)

                // Get Total Count on initial load
                if (!initialLoadComplete && terms.length === 0) {
                    const countSnap = await getCountFromServer(collectionRef);
                    setTotalItems(countSnap.data().count);
                }

                const q = query(
                    collectionRef,
                    orderBy(sortBy || "createdAt", sortDir),
                    limit(BUFFER_SIZE)
                );

                const snapshot = await getDocs(q);
                const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Term));

                setTerms(data);
                setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);
                setHasMore(snapshot.docs.length === BUFFER_SIZE);

                // Reset pagination on filter change
                setCurrentPage(1);
                setInitialLoadComplete(true);

            } catch (e) {
                console.error(e);
                setError("Failed to load terms");
                setInitialLoadComplete(true);
            }
        }

        // Debounce search slightly to avoid churning if useEffect dependencies invoke rapidly
        // But for local cache it's fast enough.
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [uid, getCollectionName, sortBy, sortDir, isSearchMode, search]);
    // removed allItems from dep array to avoid loops, explicit logic handles it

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

    // Lazy Loading Trigger (Only for Browse Mode)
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

    // Update helpers for Cache
    const updateCache = (action: 'delete' | 'update' | 'create', payload: Term | string) => {
        if (!allItems) return; // Process only if cache exists

        if (action === 'delete') {
            const id = payload as string;
            setAllItems(prev => prev ? prev.filter(t => t.id !== id) : null);
        } else if (action === 'update') {
            const term = payload as Term;
            setAllItems(prev => prev ? prev.map(t => t.id === term.id ? term : t) : null);
        }
    };


    // Derived UI State

    // Sort handling for Search Mode (Client Side)
    let displayTerms = terms;
    if (isSearchMode) {
        displayTerms = [...terms].sort((a, b) => {
            let diff = 0;
            if (sortBy === 'createdAt') {
                const dateA = a.createdAt ? new Date((a.createdAt as any).seconds * 1000).getTime() : 0;
                const dateB = b.createdAt ? new Date((b.createdAt as any).seconds * 1000).getTime() : 0;
                diff = dateA - dateB;
            } else {
                diff = ((a as any)[sortBy] || 0) - ((b as any)[sortBy] || 0);
            }
            return sortDir === 'asc' ? diff : -diff;
        });
    }

    const totalPagesDisplay = Math.ceil(totalItems / ITEMS_PER_PAGE);

    const paginatedView = displayTerms.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );


    if (isLoading) {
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
                // If not found in current 'terms' (search filtered), we might need to find it in 'allItems' or just rely on what we have.
                // It should be in terms if we just clicked it.
                if (term) {
                    setFavorites(prev => [...prev, { ...term, favorite: true }]);
                    // Update Cache
                    updateCache('update', { ...term, favorite: true });
                } else if (allItems) {
                    // Try to find in cache
                    const cachedTerm = allItems.find(t => t.id === id);
                    if (cachedTerm) {
                        setFavorites(prev => [...prev, { ...cachedTerm, favorite: true }]);
                        updateCache('update', { ...cachedTerm, favorite: true });
                    }
                }
            } else {
                setFavorites(prev => prev.filter(t => t.id !== id));
                // Update Cache
                // We need to find the object to update it in cache
                if (allItems) {
                    const cachedTerm = allItems.find(t => t.id === id);
                    if (cachedTerm) updateCache('update', { ...cachedTerm, favorite: false });
                }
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
                    <div className="relative sm:w-[200px] w-full">
                        <Input
                            placeholder="Search terms..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="pr-9 bg-background w-full"
                        />
                        {search && (
                            <button
                                onClick={() => setSearch("")}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                                aria-label="Clear search"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>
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
                            title={
                                sortBy === 'createdAt'
                                    ? (sortDir === 'asc' ? 'Oldest first' : 'Newest first')
                                    : sortBy === 'status'
                                        ? (sortDir === 'asc' ? 'Lowest level first' : 'Highest level first')
                                        : (sortDir === 'asc' ? 'Lowest first' : 'Highest first')
                            }
                        >
                            {sortDir === 'asc'
                                ? <ArrowUp className="h-4 w-4" />
                                : <ArrowDown className="h-4 w-4" />
                            }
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
                                        updateCache('delete', termToDelete); // Update Cache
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
                                            updateCache('delete', id); // Update Cache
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
                                                updateCache('delete', id); // Update cache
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
