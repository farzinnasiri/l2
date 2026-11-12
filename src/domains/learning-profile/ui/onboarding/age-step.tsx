"use client";

import { useMemo } from "react";
import { ChevronDown } from "lucide-react";

interface AgeStepProps {
    name: string;
    value: number;
    onChange: (value: number) => void;
    onNext: () => void;
}

/** L2 is for teens and adults; the list spans the last century. */
const MINIMUM_AGE = 13;
const MAXIMUM_AGE = 100;

export function birthYearBounds(now = new Date()) {
    const year = now.getFullYear();
    return { earliest: year - MAXIMUM_AGE, latest: year - MINIMUM_AGE };
}

/**
 * A labelled native select: it is keyboard and screen-reader operable
 * everywhere and opens the platform's own wheel on phones.
 */
export function AgeStep({ name, value, onChange }: AgeStepProps) {
    const years = useMemo(() => {
        const { earliest, latest } = birthYearBounds();
        return Array.from({ length: latest - earliest + 1 }, (_, index) => latest - index);
    }, []);
    const selected = years.includes(value) ? value : years.find((year) => year === 2000) ?? years[0];

    return (
        <div className="flex flex-col items-center gap-10 w-full max-w-md mx-auto px-4">
            <div className="text-center space-y-2">
                <p className="text-xl text-muted-foreground">Hi {name}, nice to meet you.</p>
                <h2 className="text-3xl font-bold">
                    <label htmlFor="birth-year">When were you born?</label>
                </h2>
                <p className="text-sm text-muted-foreground">L2 uses this to pitch topics and examples to your stage of life.</p>
            </div>

            <div className="relative w-56">
                <select
                    id="birth-year"
                    value={selected}
                    onChange={(event) => onChange(Number(event.target.value))}
                    className="h-16 w-full appearance-none rounded-2xl border border-border bg-card px-6 pr-12 text-center text-3xl font-bold tabular-nums shadow-xs outline-none transition-[border-color,box-shadow] duration-[var(--duration-fast)] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                    {years.map((year) => (
                        <option key={year} value={year}>{year}</option>
                    ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
        </div>
    );
}
