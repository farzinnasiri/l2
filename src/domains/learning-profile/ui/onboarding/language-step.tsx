"use client";

import { LANGUAGES, LanguageCode } from "@/domains/learning-profile/ui/language-context";
import { ChoiceCard, ChoiceGroup } from "@/domains/learning-profile/ui/onboarding/onboarding-choice";

interface LanguageStepProps {
    name: string;
    value: string;
    onChange: (value: LanguageCode) => void;
}

export function LanguageStep({ name, value, onChange }: LanguageStepProps) {
    const languageList = Object.entries(LANGUAGES) as Array<[LanguageCode, (typeof LANGUAGES)[LanguageCode]]>;

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-2xl mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 id="language-heading" className="text-3xl font-bold">What language do you want to learn, {name}?</h2>
            </div>

            <ChoiceGroup mode="single" labelledBy="language-heading" className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                {languageList.map(([id, lang]) => (
                    <ChoiceCard key={id} mode="single" selected={value === id} onSelect={() => onChange(id)}>
                        <span className="grid size-12 shrink-0 place-items-center rounded-full border border-border bg-background text-3xl" aria-hidden="true">
                            {lang.flag}
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block text-lg font-bold">{lang.label}</span>
                            <span className="block text-sm text-muted-foreground" lang={id}>{lang.nativeLabel}</span>
                        </span>
                    </ChoiceCard>
                ))}
            </ChoiceGroup>
        </div>
    );
}
