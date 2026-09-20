"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Term } from "@/domains/vocabulary/model";
import { TermCard } from "./term-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown, List, Star, X } from "lucide-react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationNextButton,
    PaginationPreviousButton,
} from "@/components/ui/pagination";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { Empty, EmptyDescription, EmptyHeader, EmptyIcon, EmptyTitle } from "@/components/ui/empty";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { toast } from "sonner";
import { useFilter } from "@/domains/vocabulary/client/filter-context";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Doc, Id } from "../../../../convex/_generated/dataModel";
import { termFromDoc } from "@/domains/vocabulary/client/projections";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FEATURES } from "@/constants/features";
import { useL2Coach, useL2Surface } from "@/domains/l2-presence/client/presence-context";
import type { OmnipresentCoachExperience } from "@/domains/l2-presence/model";
import { termIdToDocument } from "@/domains/vocabulary/client/identifiers";
import { captureEverydayJourneyInteraction } from "@/domains/vocabulary/client/everyday-journey-observability";
import { localDateContext } from "@/platform/local-date";

const termListCache = new Map<string, Term[]>();
const ITEMS_PER_PAGE = 10;

export function TermList({ latestTerm }: { latestTerm?: Term | null }) {
    const [activeTab, setActiveTab] = useState<"all" | "favorites" | "everyday">("all");
    const [today] = useState(localDateContext);
    const [pendingNextPage, setPendingNextPage] = useState(false);
    const { language, learningProfileId } = useLanguage();
    const {
        search, setSearch,
        sortBy, setSortBy,
        sortDir, setSortDir,
        currentPage, setCurrentPage,
    } = useFilter();
    const [querySearch, setQuerySearch] = useState(search);

    useEffect(() => {
        const timeout = window.setTimeout(() => setQuerySearch(search), 250);
        return () => window.clearTimeout(timeout);
    }, [search]);

    const everydayJourney = useQuery(
        api.domains.vocabulary.everyday_journey.get,
        FEATURES.EVERYDAY_1000_ENABLED && learningProfileId
            ? { learningProfileId, localDate: today.localDate }
            : "skip",
    );
    const everydayEnabled = FEATURES.EVERYDAY_1000_ENABLED && Boolean(everydayJourney);

    const { results: termDocs, status: paginationStatus, loadMore } = usePaginatedQuery(api.domains.vocabulary.interface.listPaginated, learningProfileId ? {
        learningProfileId,
        search: querySearch,
        favoriteOnly: activeTab === "favorites",
        catalogOnly: activeTab === "everyday",
        sortBy,
        sortDir,
    } : "skip", { initialNumItems: 20 });
    const updateTerm = useMutation(api.domains.vocabulary.interface.update);
    const removeTerm = useMutation(api.domains.vocabulary.interface.remove);
    const { playSound } = useSoundEffects();
    const { open: openL2Coach } = useL2Coach();
    const queryCacheKey = useMemo(() => JSON.stringify({ learningProfileId, language, search: querySearch, sortBy, sortDir, activeTab }), [learningProfileId, language, querySearch, sortBy, sortDir, activeTab]);
    const cachedTerms = termListCache.get(queryCacheKey) ?? null;
    const fetchedTerms = useMemo(() => termDocs.map((term: Doc<"terms">) => termFromDoc(term)), [termDocs]);
    const isLoading = (
        paginationStatus === "LoadingFirstPage"
        || (fetchedTerms.length === 0 && paginationStatus !== "Exhausted")
    ) && cachedTerms === null;

    useEffect(() => {
        if (
            paginationStatus !== "LoadingFirstPage"
            && (fetchedTerms.length > 0 || paginationStatus === "Exhausted")
        ) {
            termListCache.set(queryCacheKey, fetchedTerms);
        }
    }, [fetchedTerms, paginationStatus, queryCacheKey]);

    const allTerms = useMemo(() => {
        const mapped = paginationStatus === "LoadingFirstPage" && cachedTerms
            ? cachedTerms
            : fetchedTerms;
        const normalizedSearch = querySearch.trim().toLowerCase();
        const latestMatchesSearch = !normalizedSearch || (
            latestTerm?.term.toLowerCase().includes(normalizedSearch)
            || latestTerm?.meanings.some((meaning) =>
                meaning.translation.toLowerCase().includes(normalizedSearch),
            )
        );
        if (
            !latestTerm ||
            !latestMatchesSearch ||
            mapped.some((term) => term.id === latestTerm.id) ||
            (activeTab === "favorites" && !latestTerm.favorite) ||
            (activeTab === "everyday" && latestTerm.catalogTrack !== "everyday_1000")
        ) {
            return mapped;
        }
        return [latestTerm, ...mapped];
    }, [fetchedTerms, cachedTerms, latestTerm, activeTab, paginationStatus, querySearch]);
    const terms = allTerms;

    useEffect(() => {
        setCurrentPage(1);
        setPendingNextPage(false);
    }, [language, querySearch, sortBy, sortDir, activeTab, setCurrentPage]);

    useEffect(() => {
        if (!everydayEnabled && activeTab === "everyday") setActiveTab("all");
    }, [activeTab, everydayEnabled]);

    const totalPages = Math.max(1, Math.ceil(terms.length / ITEMS_PER_PAGE));
    const paginatedTerms = useMemo(() => terms.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE,
    ), [currentPage, terms]);
    const hasNextPage = currentPage < totalPages || paginationStatus === "CanLoadMore" || paginationStatus === "LoadingMore";

    useEffect(() => {
        const targetItems = (currentPage + (pendingNextPage ? 1 : 0)) * ITEMS_PER_PAGE;
        if (fetchedTerms.length >= targetItems || paginationStatus !== "CanLoadMore") return;
        const hasSparseFilter = Boolean(querySearch.trim()) || activeTab !== "all";
        loadMore(hasSparseFilter ? 100 : 20);
    }, [activeTab, currentPage, fetchedTerms.length, loadMore, paginationStatus, pendingNextPage, querySearch]);

    useEffect(() => {
        if (!pendingNextPage) return;
        if (currentPage < totalPages) {
            setCurrentPage((page) => page + 1);
            setPendingNextPage(false);
        } else if (paginationStatus === "Exhausted") {
            setPendingNextPage(false);
        }
    }, [currentPage, paginationStatus, pendingNextPage, setCurrentPage, totalPages]);
    const coachExperience = useMemo<OmnipresentCoachExperience>(() => ({
        scopeKey: "term-library",
        contextLabel: "Library",
        placeholder: "Ask about these terms…",
        expression: "neutral",
        surface: {
            kind: "term_library",
            filter: activeTab === "everyday" ? "all" : activeTab,
            termIds: paginatedTerms.map((term) => termIdToDocument(term.id)),
        },
        prompts: [
            { label: "What should I review?", message: "Which visible term should I review first, and why?", quickAction: "terms_prioritize" },
            { label: "Connect these terms", message: "Show me a useful connection among the visible terms.", quickAction: "terms_connect" },
        ],
    }), [activeTab, paginatedTerms]);

    useL2Surface(coachExperience);

    const handleLabels = async (id: string, labels: string[]) => {
        try {
            await updateTerm({ id: id as Id<"terms">, labels });
        } catch (error) {
            console.error(error);
            toast.error("Could not update labels");
        }
    };

    const handleFavorite = async (id: string, favorite: boolean) => {
        try {
            await updateTerm({ id: id as Id<"terms">, favorite });
            playSound("interaction.toggle");
            toast.success(favorite ? "Added to favorites" : "Removed from favorites");
        } catch (error) {
            console.error(error);
            playSound("notification.error");
            toast.error("Failed to update favorite");
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await removeTerm({ id: id as Id<"terms"> });
            playSound("notification.success");
            toast.success("Term deleted");
        } catch (error) {
            console.error(error);
            playSound("notification.error");
            toast.error("Failed to delete");
        }
    };

    return (
        <div className="space-y-4">
            <Tabs value={activeTab} onValueChange={(value) => {
                if (value === "everyday" && learningProfileId) {
                    captureEverydayJourneyInteraction(
                        String(learningProfileId),
                        "library_filter_selected",
                    );
                }
                setActiveTab(value as "all" | "favorites" | "everyday");
            }}>
                <TabsList className={`grid h-11 w-full ${everydayEnabled ? "grid-cols-3" : "grid-cols-2"} rounded-lg`}>
                    <TabsTrigger value="all">
                        <List data-icon="inline-start" className="h-4 w-4" />
                        All
                    </TabsTrigger>
                    <TabsTrigger value="favorites">
                        <Star data-icon="inline-start" className="h-4 w-4" />
                        Favorites
                    </TabsTrigger>
                    {everydayEnabled && (
                        <TabsTrigger value="everyday">
                            <List data-icon="inline-start" className="h-4 w-4" />
                            Everyday 1000
                        </TabsTrigger>
                    )}
                </TabsList>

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
                        <Select value={sortBy} onValueChange={(value: "createdAt" | "status" | "reviewCount") => {
                            setSortBy(value);
                        }}>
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
                            sound="interaction.toggle"
                            onClick={() => {
                                setSortDir(prev => prev === "asc" ? "desc" : "asc");
                            }}
                            title={
                                sortBy === "createdAt"
                                    ? (sortDir === "asc" ? "Oldest first" : "Newest first")
                                    : sortBy === "status"
                                        ? (sortDir === "asc" ? "Lowest level first" : "Highest level first")
                                        : (sortDir === "asc" ? "Lowest first" : "Highest first")
                            }
                        >
                            {sortDir === "asc"
                                ? <ArrowUp className="h-4 w-4" />
                                : <ArrowDown className="h-4 w-4" />
                            }
                        </Button>
                    </div>
                </div>

                {isLoading ? (
                    <TermListLoading />
                ) : (
                    <TermListBody
                        terms={paginatedTerms}
                        emptyTitle={<AdaptiveText id={activeTab === "favorites" ? "library.emptyFavoritesTitle" : "library.emptyTermsTitle"} />}
                        emptyDescription={activeTab === "favorites" ? <AdaptiveText id="library.emptyFavoritesBody" /> : undefined}
                        showStar={activeTab === "favorites"}
                        onFavorite={handleFavorite}
                        onLabels={handleLabels}
                        onDelete={handleDelete}
                        onTalk={FEATURES.CONVERSATION_FOCUS_ENABLED && FEATURES.OMNIPRESENT_COACH_AI_ENABLED ? (id) => {
                            const term = paginatedTerms.find((candidate) => candidate.id === id);
                            openL2Coach({
                                surface: { kind: "term", termId: id as Id<"terms"> },
                                contextLabel: term?.term ?? "Term",
                                placeholder: "Ask about this term…",
                                prompts: [
                                    { label: "Explain the nuance", message: "Explain the nuance of this term.", quickAction: "term_nuance" },
                                    { label: "Help me remember it", message: "Give me a useful way to remember this term.", quickAction: "term_memory" },
                                    { label: "Use it naturally", message: "Show me how to use this term naturally.", quickAction: "term_use" },
                                ],
                                message: "Help me use this term naturally.",
                                quickAction: "term_use",
                            });
                        } : undefined}
                    />
                )}

                {!isLoading && (terms.length > ITEMS_PER_PAGE || paginationStatus !== "Exhausted") && (
                    <Pagination>
                        <PaginationContent>
	                            <PaginationItem>
	                                <PaginationPreviousButton
	                                    onClick={() => {
                                            playSound("navigation.backward");
                                            setCurrentPage(page => Math.max(1, page - 1));
                                        }}
	                                    disabled={currentPage === 1}
	                                />
	                            </PaginationItem>

                            <div className="flex items-center text-sm font-medium mx-2 min-w-[3rem] justify-center">
                                {currentPage} / {paginationStatus === "Exhausted" ? totalPages : `${totalPages}+`}
                            </div>

	                            <PaginationItem>
	                                <PaginationNextButton
                                    onClick={() => {
                                        playSound("navigation.forward");
                                        if (currentPage < totalPages) {
                                            setCurrentPage(page => page + 1);
                                        } else if (paginationStatus === "CanLoadMore") {
                                            setPendingNextPage(true);
                                            loadMore(20);
                                        }
                                    }}
                                    disabled={!hasNextPage || paginationStatus === "LoadingMore"}
	                                />
	                            </PaginationItem>
                        </PaginationContent>
                    </Pagination>
                )}
            </Tabs>
        </div>
    );
}

function TermListLoading() {
    return (
        <div className="space-y-3" aria-label="Loading terms">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-[76px] w-full rounded-lg" />)}
        </div>
    );
}

function TermListBody({
    terms,
    emptyTitle,
    emptyDescription,
    showStar = false,
    onFavorite,
    onLabels,
    onDelete,
    onTalk,
}: {
    terms: Term[];
    emptyTitle: ReactNode;
    emptyDescription?: ReactNode;
    showStar?: boolean;
    onFavorite: (id: string, favorite: boolean) => void;
    onLabels: (id: string, labels: string[]) => void;
    onDelete: (id: string) => void;
    onTalk?: (id: string) => void;
}) {
    const reduceMotion = useReducedMotion();

    if (terms.length === 0) {
        return (
            <Empty>
                <EmptyHeader>
                    {showStar && (
                        <EmptyIcon>
                            <Star className="h-8 w-8" />
                        </EmptyIcon>
                    )}
                    <EmptyTitle>{emptyTitle}</EmptyTitle>
                    {emptyDescription && (
                        <EmptyDescription>{emptyDescription}</EmptyDescription>
                    )}
                </EmptyHeader>
            </Empty>
        );
    }

    return (
        <div className="relative space-y-2">
            <AnimatePresence initial mode="popLayout">
                {terms.map((term, index) => (
                    <motion.div
                        key={term.id}
                        layout="position"
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        custom={index}
                        variants={{
                            hidden: reduceMotion
                                ? { opacity: 0 }
                                : { transform: "translateY(8px) scale(0.99)", opacity: 0 },
                            visible: (position: number) => ({
                                transform: "translateY(0px) scale(1)",
                                opacity: 1,
                                transition: {
                                    duration: 0.18,
                                    delay: Math.min(position, 5) * 0.03,
                                    ease: [0.22, 1, 0.36, 1],
                                },
                            }),
                            exit: reduceMotion
                                ? { opacity: 0, transition: { duration: 0.1 } }
                                : {
                                    transform: "translateY(-4px) scale(0.98)",
                                    opacity: 0,
                                    transition: { duration: 0.12, ease: [0.22, 1, 0.36, 1] },
                                },
                        }}
                        transition={{ layout: { duration: 0.18, ease: [0.83, 0, 0.17, 1] } }}
                    >
                        <TermCard
                            term={term}
                            onFavorite={onFavorite}
                            onLabels={onLabels}
                            onDelete={onDelete}
                            onTalk={onTalk}
                        />
                    </motion.div>
                ))}
            </AnimatePresence>
        </div>
    );
}
