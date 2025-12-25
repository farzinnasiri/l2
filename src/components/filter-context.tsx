"use client";

import { createContext, useContext, useState, ReactNode } from "react";

type SortField = "createdAt" | "status" | "reviewCount";
type SortDir = "asc" | "desc";

interface FilterState {
    search: string;
    setSearch: (value: string) => void;
    sortBy: SortField;
    setSortBy: (field: SortField) => void;
    sortDir: SortDir;
    setSortDir: (dir: SortDir | ((prev: SortDir) => SortDir)) => void;
    currentPage: number;
    setCurrentPage: (page: number | ((prev: number) => number)) => void;
}

const FilterContext = createContext<FilterState | undefined>(undefined);

export function FilterProvider({ children }: { children: ReactNode }) {
    const [search, setSearch] = useState("");
    const [sortBy, setSortBy] = useState<SortField>("createdAt");
    const [sortDir, setSortDir] = useState<SortDir>("desc");
    const [currentPage, setCurrentPage] = useState(1);

    return (
        <FilterContext.Provider
            value={{
                search,
                setSearch,
                sortBy,
                setSortBy,
                sortDir,
                setSortDir,
                currentPage,
                setCurrentPage,
            }}
        >
            {children}
        </FilterContext.Provider>
    );
}

export function useFilter() {
    const context = useContext(FilterContext);
    if (context === undefined) {
        throw new Error("useFilter must be used within a FilterProvider");
    }
    return context;
}
