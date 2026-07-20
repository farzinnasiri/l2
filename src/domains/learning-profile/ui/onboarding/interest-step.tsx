"use client";

import { InterestPicker } from "@/domains/learning-profile/ui/interest-picker";
import { MAX_READING_INTERESTS } from "@/domains/learning-profile/interests";

type InterestStepProps = {
    name: string;
    value: string[];
    onChange: (value: string[]) => void;
};

export function InterestStep({ name, value, onChange }: InterestStepProps) {
    return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-4 pb-32">
            <div className="space-y-2 text-center">
                <h2 className="text-3xl font-bold leading-tight">
                    What do you want to read about, {name}?
                </h2>
                <p className="text-muted-foreground">
                    Pick up to {MAX_READING_INTERESTS}. L2 will use these to find your daily readings.
                </p>
            </div>
            <InterestPicker value={value} onChange={onChange} />
        </div>
    );
}
